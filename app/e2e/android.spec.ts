// carnatic.live on an Android phone (docs/testing/android-checklist.md has what only a real
// phone can show). Run by the `android` project, as a Pixel 7 in Chromium with Android's user
// agent: Chrome's install prompt, the inset Chrome gives for the navigation bar, the keyboard
// resizing the page, and the back gesture, which closes what is open before it leaves a page.

import { devices, expect, test, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { finishFirstLaunch, openSettings, readTable, tab } from './helpers';

async function newConcert(page: Page) {
  await page.goto('/');
  await finishFirstLaunch(page);
  await page.getByRole('button', { name: 'Log a Concert' }).click();
  await expect(page.getByRole('link', { name: 'Add Item' })).toBeVisible();
}

/** Chrome offers to install: `prompt` notes that it was opened, `outcome` is the answer. */
function offerInstall(page: Page, outcome: 'accepted' | 'dismissed' = 'dismissed') {
  return page.evaluate((outcome) => {
    const event = Object.assign(new Event('beforeinstallprompt', { cancelable: true }), {
      prompt: () => {
        (window as unknown as { prompted: number }).prompted =
          ((window as unknown as { prompted?: number }).prompted ?? 0) + 1;
        return Promise.resolve();
      },
      userChoice: Promise.resolve({ outcome }),
    });
    window.dispatchEvent(event);
  }, outcome);
}

const install = (page: Page) => page.getByRole('button', { name: /^Install\b/ });

test.describe('the install strip', () => {
  test('waits for Chrome’s offer, opens its prompt once, and goes once installed', async ({
    page,
  }) => {
    await page.goto('/');
    await finishFirstLaunch(page);
    // Before Chrome offers, there is nothing to tap, and never Safari's steps.
    await expect(page.locator('[data-install-strip]')).toHaveCount(0);
    await offerInstall(page, 'accepted');
    await expect(install(page)).toBeVisible();
    await expect(page.getByText('Add to Home Screen:')).toHaveCount(0);
    await install(page).click();
    expect(await page.evaluate(() => (window as unknown as { prompted?: number }).prompted)).toBe(
      1,
    );
    // A prompt opens once: the strip waits for Chrome's next offer.
    await expect(page.locator('[data-install-strip]')).toHaveCount(0);
    await offerInstall(page);
    await expect(install(page)).toBeVisible();
    // Installed from Chrome's own menu: the strip goes.
    await page.evaluate(() => window.dispatchEvent(new Event('appinstalled')));
    await expect(page.locator('[data-install-strip]')).toHaveCount(0);
  });

  test('an installed Android app shows nothing, whatever Chrome offers', async ({ page }) => {
    await page.addInitScript(() => {
      const original = window.matchMedia.bind(window);
      window.matchMedia = (query: string) =>
        query.includes('display-mode: standalone')
          ? ({ ...original(query), matches: true, media: query } as MediaQueryList)
          : original(query);
    });
    await page.goto('/');
    await finishFirstLaunch(page);
    await offerInstall(page);
    await expect(page.locator('[data-install-strip]')).toHaveCount(0);
  });

  test.describe('inside another app’s browser', () => {
    test.use({
      userAgent:
        devices['Pixel 7'].userAgent.replace('Pixel 7)', 'Pixel 7; wv)') + ' Instagram 309',
    });

    test('says to open the page in Chrome, with nothing to install', async ({ page }) => {
      await page.goto('/');
      await finishFirstLaunch(page);
      const strip = page.locator('[data-install-strip]');
      await expect(strip).toHaveText(
        'This page is open inside another app. Open it in Chrome to sign in and keep your season.',
      );
      await offerInstall(page);
      await expect(install(page)).toHaveCount(0);
      // The same strip on each tab.
      for (const name of ['Shortlist', 'Diary', 'Settings']) {
        await tab(page, name).click();
        await expect(strip).toBeVisible();
      }
    });
  });
});

test('"Send feedback" names an Android phone in Chrome', async ({ page }) => {
  await page.goto('/');
  await finishFirstLaunch(page);
  await openSettings(page);
  const href = new URL(
    (await page.getByRole('link', { name: /^Send feedback/ }).getAttribute('href'))!,
  );
  const { version } = JSON.parse(readFileSync('package.json', 'utf8')) as { version: string };
  expect(href.searchParams.get('body')).toBe(
    `\r\n\r\n\r\n—\r\ncarnatic.live ${version}\r\nAndroid phone · Chrome · browser tab`,
  );
});

// Chrome on Android 15 draws the page under the navigation bar (edge to edge) and gives its
// height as the bottom inset: the gesture handle's, or three buttons 48dp tall. An Android tab
// keeps all of it under the tabs, where an iPhone's tab keeps half (bottom-bar.spec.ts).
test('the tabs keep the whole navigation bar under them, in a browser tab', async ({ page }) => {
  await page.goto('/');
  await finishFirstLaunch(page);
  const foot = () =>
    page.evaluate(() => {
      const footer = document.querySelector('footer')!;
      const tabs = footer.querySelector<HTMLElement>('nav[aria-label="Main"]')!;
      const words = Math.max(
        ...[...tabs.querySelectorAll('a')].map((link) => {
          const range = document.createRange();
          range.selectNodeContents(link);
          return range.getBoundingClientRect().bottom;
        }),
      );
      return {
        lift: Math.round(window.innerHeight - footer.getBoundingClientRect().bottom),
        room: parseFloat(getComputedStyle(tabs).paddingBottom),
        wordsClear: window.innerHeight - words >= parseFloat(getComputedStyle(tabs).paddingBottom),
      };
    });
  const cdp = await page.context().newCDPSession(page);
  const inset = (bottom: number) =>
    cdp.send('Emulation.setSafeAreaInsetsOverride' as never, { insets: { bottom } } as never);
  for (const bar of [48, 24, 0]) {
    await inset(bar);
    await expect.poll(foot, { message: `a ${bar}px bar` }).toEqual({
      lift: 0,
      room: bar,
      wordsClear: true,
    });
  }
});

// Android Chrome resizes the page for the keyboard (interactive-widget=resizes-content), where
// an iPhone keeps the page and shrinks only what shows (search.spec.ts stands that in).
test('the keyboard shrinks the page: the Item editor’s search stays above it', async ({ page }) => {
  await newConcert(page);
  await page.getByRole('link', { name: 'Add Item' }).click();
  const box = page.getByRole('searchbox').first();
  await expect(box).toBeFocused();
  const { width, height } = page.viewportSize()!;
  const drawn = () =>
    page.evaluate(() => {
      const field = document.activeElement!.getBoundingClientRect();
      const footer = document.querySelector('footer')!;
      return {
        fieldShown: field.top >= 0 && field.bottom <= window.innerHeight,
        footerAtFoot: Math.round(window.innerHeight - footer.getBoundingClientRect().bottom),
        lifted: footer.style.bottom,
        sideways: document.documentElement.scrollWidth > window.innerWidth,
      };
    });
  const SHOWN = { fieldShown: true, footerAtFoot: 0, lifted: '0px', sideways: false };
  await expect.poll(drawn).toEqual(SHOWN);
  // The keyboard rises, taller and taller: the page is what's left above it.
  for (const keyboard of [280, 340, 420]) {
    await page.setViewportSize({ width, height: height - keyboard });
    await expect.poll(drawn, { message: `a ${keyboard}px keyboard` }).toEqual(SHOWN);
  }
  await box.fill('a');
  await expect.poll(drawn).toEqual(SHOWN);
  await page.setViewportSize({ width, height });
  await expect.poll(drawn).toEqual(SHOWN);
});

test.describe('the back gesture', () => {
  // Chrome's back gesture is a close request to the newest CloseWatcher, if any. Each one the
  // page makes is kept here, so the test can make that request as the gesture does.
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
      const Watcher = (window as unknown as { CloseWatcher: new () => EventTarget }).CloseWatcher;
      const made: { watcher: { requestClose(): void }; destroyed: boolean }[] = [];
      (window as unknown as { watchers: typeof made }).watchers = made;
      (window as unknown as { CloseWatcher: unknown }).CloseWatcher = class extends Watcher {
        constructor() {
          super();
          const entry = { watcher: this as unknown as { requestClose(): void }, destroyed: false };
          made.push(entry);
          const destroy = (this as unknown as { destroy(): void }).destroy.bind(this);
          (this as unknown as { destroy(): void }).destroy = () => {
            entry.destroyed = true;
            destroy();
          };
        }
      };
    });
  });

  /** Back, as the gesture makes it: the newest live watcher's close request, else history. */
  const back = (page: Page) =>
    page.evaluate(() => {
      const made = (
        window as unknown as {
          watchers: { watcher: { requestClose(): void }; destroyed: boolean }[];
        }
      ).watchers;
      const live = made.filter((entry) => !entry.destroyed).at(-1);
      if (live) live.watcher.requestClose();
      else history.back();
    });

  test('closes a sheet before it leaves the page, then leaves it', async ({ page }) => {
    await newConcert(page);
    await page.getByRole('link', { name: 'Add Item' }).click();
    await page.getByRole('button', { name: '? Don’t know' }).click();
    await expect(page).toHaveURL(/\/item\/(?!new)/);
    const editor = page.url();
    await page.getByRole('button', { name: /^Form/ }).click();
    const sheet = page.getByRole('dialog');
    await expect(sheet).toBeVisible();

    await back(page);
    await expect(sheet).toBeHidden();
    expect(page.url()).toBe(editor);

    // Closed by its own button, its watcher goes too: the next back leaves the editor.
    await page.getByRole('button', { name: /^Form/ }).click();
    await expect(sheet).toBeVisible();
    await sheet.getByRole('button', { name: 'Close' }).click();
    await expect(sheet).toBeHidden();
    await back(page);
    await expect(page.getByRole('link', { name: 'Add Item' })).toBeVisible();
  });

  test('Done and the back chevron go back, so back never returns to the page left', async ({
    page,
  }) => {
    await newConcert(page);
    const event = page.url();
    await page.getByRole('link', { name: 'Add Item' }).click();
    await page.getByRole('button', { name: '? Don’t know' }).click();
    await expect(page).toHaveURL(/\/item\/(?!new)/);
    const entries = await page.evaluate(() => history.length);

    // Done goes back to the Concert: no new entry, and back from there doesn't reopen the Item.
    await page.getByRole('link', { name: 'Done' }).click();
    await expect(page).toHaveURL(event);
    expect(await page.evaluate(() => history.length)).toBe(entries);

    // The Concert's chevron goes back to the hub it was opened from.
    await page.locator('main').getByRole('link', { name: 'Season' }).click();
    await expect(page).toHaveURL(/\/$/);
    expect(await page.evaluate(() => history.length)).toBe(entries);
    await expect(page.getByRole('button', { name: 'Log a Concert' })).toBeVisible();
  });

  // Nothing lost (constitution IV): back mid-typing leaves the editor at once, and the note is
  // written as its field goes, without waiting for the autosave's pause.
  test('leaving the Item editor by back mid-note keeps the note', async ({ page }) => {
    await newConcert(page);
    await page.getByRole('link', { name: 'Add Item' }).click();
    await page.getByRole('button', { name: '? Don’t know' }).click();
    await page.getByRole('switch', { name: 'Layavinyasam' }).click();
    const note = page.getByRole('textbox', { name: 'Note' });
    // Time stands still, so the autosave's pause never ends: only the field going saves it.
    await page.clock.install();
    await page.clock.pauseAt(Date.now() + 1000);
    await note.fill('misram throughout');
    await back(page);
    await expect(note).toHaveCount(0);
    await expect
      .poll(async () => {
        const [item] = await readTable<{ layaVinyasam: { note: string | null } | null }>(
          page,
          'items',
        );
        return item?.layaVinyasam?.note;
      })
      .toBe('misram throughout');
    // Time goes on: the Concert the editor was opened from.
    await page.clock.resume();
    await expect(page.getByRole('link', { name: 'Add Item' })).toBeVisible();
  });
});

// Android's text zoom (Chrome's page zoom, or the phone's font size) narrows the page: at 150%
// a Pixel 7's 412px is 275px. Nothing scrolls sideways, and the tabs' words stay in their tabs.
test.describe('with text zoomed to 150%', () => {
  test.use({ viewport: { width: 275, height: 560 } });

  test('no screen scrolls sideways, and the tabs’ words fit', async ({ page }) => {
    await newConcert(page);
    const fits = () =>
      page.evaluate(() => ({
        sideways: document.documentElement.scrollWidth > window.innerWidth,
        tabsFit: [...document.querySelectorAll('nav[aria-label="Main"] a')].every(
          (link) => link.scrollWidth <= link.clientWidth + 0.5,
        ),
      }));
    const FITS = { sideways: false, tabsFit: true };
    await expect.poll(fits, { message: 'a Concert' }).toEqual(FITS);
    for (const name of ['Season', 'Shortlist', 'Diary', 'Settings']) {
      await tab(page, name).click();
      await expect.poll(fits, { message: name }).toEqual(FITS);
    }
    await tab(page, 'Season').click();
    await offerInstall(page);
    await expect(install(page)).toBeVisible();
    await expect.poll(fits, { message: 'with the install strip' }).toEqual(FITS);
  });
});
