// Item search's index in the real app (ADR 0015): its worker is on the phone with the rest of the
// app, so search works from the first launch in airplane mode, and a worker that won't start or
// never answers leaves a working search and "Use what I typed". The first test runs in CI, on a
// handmade catalog; the rest need the app's own, which CI's build has none of (ADR 0008).

import { expect, test, type Page } from '@playwright/test';
import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { smallSnapshot } from '../tests/catalog/small-catalog';
import { finishFirstLaunch, logConcert } from './helpers';

const builtCatalog = (() => {
  try {
    const dir = join(import.meta.dirname, '../public/catalog');
    return readdirSync(dir).some((name) => /^catalog\.[0-9a-f]{64}\.json$/.test(name));
  } catch {
    return false;
  }
})();

const box = (page: Page) =>
  page.getByRole('searchbox', { name: 'Search songs, Ragas and Composers' });

async function newItem(page: Page) {
  await logConcert(page);
  await page.getByRole('link', { name: 'Add Item' }).click();
  await expect(box(page)).toBeVisible();
}

test('the search worker is on the phone, and builds an index in airplane mode', async ({
  page,
  context,
}) => {
  await page.goto('/');
  await finishFirstLaunch(page);
  await context.setOffline(true);
  await page.reload();
  const built = await page.evaluate(async (snapshot) => {
    const urls: string[] = [];
    for (const name of await caches.keys()) {
      for (const request of await (await caches.open(name)).keys()) urls.push(request.url);
    }
    const url = urls.find((one) => /\/assets\/search-worker-[^/]+\.js/.test(one));
    if (!url) return 'not precached';
    return new Promise<number | string>((resolve) => {
      const worker = new Worker(url, { type: 'module' });
      worker.onerror = (event) => resolve(`failed: ${event.message}`);
      worker.onmessage = (event: MessageEvent<{ entries: number }>) => resolve(event.data.entries);
      const bytes = new TextEncoder().encode(JSON.stringify(snapshot)).buffer;
      worker.postMessage(bytes, [bytes]);
    });
  }, smallSnapshot);
  const { ragas, composers, songs } = smallSnapshot;
  expect(built).toBe(ragas.key.length + composers.key.length + songs.kritiId.length);
});

test.describe('over the catalog', () => {
  test.skip(!builtCatalog, 'needs the catalog snapshot in app/public/catalog/');

  test('opened in airplane mode, it finds a song by loose words', async ({ page, context }) => {
    const errors: string[] = [];
    page.on('console', (message) => message.type() === 'error' && errors.push(message.text()));
    await page.goto('/');
    await finishFirstLaunch(page);
    await context.setOffline(true);
    const worker = page.waitForEvent('worker');
    await page.reload();
    expect((await worker).url()).toContain('search-worker');
    await newItem(page);
    await box(page).fill('poochi nera nammi kanada');
    await expect(page.getByRole('button', { name: /^Neranammiti/ })).toBeVisible();
    expect(errors.filter((text) => text.includes('search'))).toEqual([]);
  });

  test('with no worker, the page builds the index itself', async ({ page }) => {
    await page.addInitScript(() => {
      window.Worker = class {
        constructor() {
          throw new DOMException('refused', 'SecurityError');
        }
      } as unknown as typeof Worker;
    });
    await page.goto('/');
    await finishFirstLaunch(page);
    await newItem(page);
    await box(page).fill('nera nammi kanada');
    await expect(page.getByRole('button', { name: /^Neranammiti/ })).toBeVisible({
      timeout: 20_000,
    });
  });

  test('while the index is being built, it lists titles and takes what is typed', async ({
    page,
  }) => {
    // A worker that never answers, and that the page has not given up on yet.
    await page.addInitScript(() => {
      window.Worker = class {
        postMessage() {}
        terminate() {}
      } as unknown as typeof Worker;
    });
    await page.goto('/');
    await finishFirstLaunch(page);
    await newItem(page);
    await box(page).fill('neranam');
    await expect(page.getByRole('button', { name: /^Neranammiti/ }).first()).toBeVisible();
    // Not "Nothing matches": it has not looked everywhere yet.
    await box(page).fill('kanada nera nammi');
    await expect(page.getByRole('button', { name: /^Neranammiti/ })).toHaveCount(0);
    await expect(page.getByText(/^Nothing matches/)).toHaveCount(0);
    await page.getByRole('button', { name: 'Use what I typed: “kanada nera nammi”' }).click();
    await expect(
      page.getByRole('button', { name: 'Composition, kanada nera nammi, change' }),
    ).toBeVisible();
  });

  test('near matches are plain rows, and Enter uses what was typed', async ({ page }) => {
    await page.goto('/');
    await finishFirstLaunch(page);
    await newItem(page);
    const rows = page.getByRole('list', { name: 'Results, best match last' }).getByRole('button');
    const ground = () =>
      rows.last().evaluate((row) => getComputedStyle(row).backgroundColor !== 'rgba(0, 0, 0, 0)');

    await box(page).fill('sri subrahmanyaya');
    await expect(rows.last()).toContainText('Subrahmanyaya');
    expect(await ground()).toBe(true);

    await box(page).fill('sri subrahmanyaya namaste');
    await expect(rows.last()).toContainText('Subrahmanyaya Namaste');
    expect(await ground()).toBe(false);
    await box(page).press('Enter');
    await expect(
      page.getByRole('button', { name: 'Composition, sri subrahmanyaya namaste, change' }),
    ).toBeVisible();
  });
});
