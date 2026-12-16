import { expect, type BrowserContext, type Locator, type Page } from '@playwright/test';
import type { ScheduleEntry } from '../src/model';

/**
 * Go through first launch as it stands before sign-in exists (design D10): Welcome, then
 * "Getting ready to log offline" until the service worker has cached the first phase, then
 * Start, which opens the empty home.
 */
/**
 * Log a Concert as the rasika does now (the Maintainer, 2026-12-03): the hub's + opens What's on,
 * and the calendar mark beside its search starts a blank Concert and opens it.
 */
export async function logConcert(page: Page, tap: 'click' | 'dblclick' = 'click'): Promise<void> {
  await page.getByRole('link', { name: 'Log a Concert' }).click();
  await page.getByRole('button', { name: 'Log a Concert' })[tap]();
}

export async function finishFirstLaunch(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Continue with Google' }).click();
  await page.getByRole('button', { name: 'Start' }).click({ timeout: 30_000 });
  await expect(page.getByRole('heading', { name: 'Season', exact: true })).toBeVisible();
}

/** Read one `meta` row straight from IndexedDB, as the app stored it. */
export function readMeta(page: Page, key: string) {
  return page.evaluate(
    (key) =>
      new Promise<unknown>((resolve, reject) => {
        const open = indexedDB.open('carnatic-wrapped');
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const db = open.result;
          if (!db.objectStoreNames.contains('meta')) {
            db.close();
            resolve(undefined);
            return;
          }
          const get = db.transaction('meta').objectStore('meta').get(key);
          get.onsuccess = () => {
            db.close();
            resolve((get.result as { value: unknown } | undefined)?.value);
          };
          get.onerror = () => reject(get.error);
        };
      }),
    key,
  );
}

/**
 * Make IndexedDB writes fail on demand, as a full disk would: from the next page load, every
 * put and add throws while `setFailingWrites(page, true)` is in force, and never finishes while
 * `setHangingWrites(page, true)` is (a write still running when the page is killed).
 */
export async function failWritesOnDemand(page: Page | BrowserContext): Promise<void> {
  await page.addInitScript(() => {
    const flag = window as unknown as { failWrites?: boolean; hangWrites?: boolean };
    for (const name of ['put', 'add'] as const) {
      const original = IDBObjectStore.prototype[name] as (...args: unknown[]) => IDBRequest;
      IDBObjectStore.prototype[name] = function (this: IDBObjectStore, ...args: unknown[]) {
        if (flag.failWrites) throw new DOMException('The disk is full', 'QuotaExceededError');
        // A request that never succeeds or fails: the write's transaction never settles.
        if (flag.hangWrites) return {} as IDBRequest;
        return original.apply(this, args);
      };
    }
  });
}

export async function setFailingWrites(page: Page, failing: boolean): Promise<void> {
  await page.evaluate((failing) => {
    (window as unknown as { failWrites: boolean }).failWrites = failing;
  }, failing);
}

export async function setHangingWrites(page: Page, hanging: boolean): Promise<void> {
  await page.evaluate((hanging) => {
    (window as unknown as { hangWrites: boolean }).hangWrites = hanging;
  }, hanging);
}

/**
 * Open a fold with a tap on its title, and wait until it has grown open, as a rasika sees it
 * before tapping a row in it. While it grows, the rows below its edge are clipped. Playwright
 * would reach such a row by scrolling inside the fold, which no finger can do. The tap's focus
 * then finishes the opening, the row moves from under the pointer and the tap is lost.
 */
export async function openFold(page: Page, title: string): Promise<void> {
  const trigger = page.getByRole('button', { name: title, exact: true });
  await trigger.click();
  await expect(trigger).toHaveAttribute('aria-expanded', 'true');
  await page
    .getByRole('region', { name: title })
    .evaluate((fold) =>
      Promise.all(fold.getAnimations().map((opening) => opening.finished.catch(() => undefined))),
    );
}

/** Every row of one table, straight from IndexedDB. */
export function readTable<T = Record<string, unknown>>(page: Page, table: string): Promise<T[]> {
  return page.evaluate(
    (table) =>
      new Promise<T[]>((resolve, reject) => {
        const open = indexedDB.open('carnatic-wrapped');
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const db = open.result;
          const all = db.transaction(table).objectStore(table).getAll();
          all.onsuccess = () => {
            db.close();
            resolve(all.result as T[]);
          };
          all.onerror = () => reject(all.error);
        };
      }),
    table,
  );
}

/** Put Schedule entries straight into the store, as a Schedule download would leave them. */
export async function storeSchedule(page: Page, entries: ScheduleEntry[]): Promise<void> {
  await page.evaluate(
    (entries) =>
      new Promise<void>((resolve, reject) => {
        const request = indexedDB.open('carnatic-wrapped');
        request.onerror = () => reject(request.error);
        request.onsuccess = () => {
          const db = request.result;
          const tx = db.transaction('schedule', 'readwrite');
          for (const one of entries) tx.objectStore('schedule').put(one);
          tx.oncomplete = () => {
            db.close();
            resolve();
          };
          tx.onerror = () => reject(tx.error);
        };
      }),
    entries,
  );
}

/**
 * Keep the app from becoming ready for offline: from the next page load, the page's request to
 * the service worker for the second download is held back until `releaseOfflineReady(page)`.
 */
export async function holdOfflineReady(page: Page | BrowserContext): Promise<void> {
  await page.addInitScript(() => {
    const held: (() => void)[] = [];
    let holding = true;
    const original = ServiceWorker.prototype.postMessage as (...args: unknown[]) => void;
    ServiceWorker.prototype.postMessage = function (this: ServiceWorker, ...args: unknown[]) {
      const message = args[0] as { type?: string } | undefined;
      if (holding && message?.type === 'CACHE_PHASE_2') {
        held.push(() => original.apply(this, args));
        return;
      }
      original.apply(this, args);
    };
    (window as unknown as { releaseOfflineReady: () => void }).releaseOfflineReady = () => {
      holding = false;
      held.splice(0).forEach((send) => send());
    };
  });
}

export async function releaseOfflineReady(page: Page): Promise<void> {
  await page.evaluate(() =>
    (window as unknown as { releaseOfflineReady: () => void }).releaseOfflineReady(),
  );
}

/** From the next page load, the browser answers that it has (or hasn't) promised to keep storage. */
export async function storagePersisted(
  page: Page | BrowserContext,
  persisted: boolean,
): Promise<void> {
  await page.addInitScript((persisted) => {
    StorageManager.prototype.persisted = () => Promise.resolve(persisted);
    StorageManager.prototype.persist = () => Promise.resolve(persisted);
  }, persisted);
}

/** A bottom tab, not a back link to the same place. */
export const tab = (page: Page, name: string) =>
  page
    .getByRole('navigation', { name: 'Main' })
    // By its first word: Settings' tab is "Settings, something to fix" while a row needs fixing.
    .getByRole('link', { name: new RegExp(`^${name}`) });

/**
 * The hub, whatever page Season was left on: its tab once to reach it, and once more, as the
 * tab that is on, to return to its top.
 */
export async function openHub(page: Page): Promise<void> {
  await tab(page, 'Season').click();
  await tab(page, 'Season').click();
  await expect(page.locator('[data-curtain-field]')).toBeVisible();
}

/** Settings, opened as a rasika does: by its tab (the fourth, since 2026-11-13). */
export async function openSettings(page: Page): Promise<void> {
  await tab(page, 'Settings').click();
  await expect(page.getByRole('heading', { name: 'Settings', exact: true })).toBeVisible();
}

/**
 * A stand-in keyboard, from the next page load: the visual viewport reports what the keyboard
 * covers, as on iOS, where the page keeps its height. Returns the keyboard: `keyboard(336,
 * true)` covers the bottom 336px, and says so (a resize event) only when `tell` is set.
 */
export async function standInKeyboard(
  page: Page,
): Promise<(px: number, tell: boolean) => Promise<void>> {
  await page.addInitScript(() => {
    let covered = 0;
    const viewport = window.visualViewport!;
    Object.defineProperty(viewport, 'height', {
      configurable: true,
      get: () => window.innerHeight - covered,
    });
    (window as unknown as { keyboard(px: number, tell: boolean): void }).keyboard = (px, tell) => {
      covered = px;
      if (tell) viewport.dispatchEvent(new Event('resize'));
    };
  });
  return (px, tell) =>
    page.evaluate(
      ([px, tell]) =>
        (window as unknown as { keyboard(px: number, tell: boolean): void }).keyboard(px, tell),
      [px, tell] as const,
    );
}

/**
 * A "Not saved" line's visible label, beside its field ("Not saved") or on the season row, which
 * names what it holds ("Not saved · RTP, Raga", "2 not saved · …"). Matching the label whole,
 * named or not, keeps a count of 0 meaning no such line at all.
 */
export const notSavedLabel = (scope: Page | Locator) =>
  scope.locator('span[aria-hidden]', { hasText: /^(\d+ not|Not) saved( · .+)?$/ });
