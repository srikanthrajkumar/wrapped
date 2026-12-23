// Search latency (T048, SC-007, constitution V): with the CPU throttled 4x through the Chrome
// DevTools Protocol, the p95 from keystroke to results stays under 50 ms over the full
// snapshot, offline. It needs the private snapshot in app/public/catalog/, so like the golden
// set it runs locally and before each deploy, and skips in CI (CONTRIBUTING.md).
//
// Each keystroke is one search for what has been typed so far, over the golden set's ~100
// spellings from last season's sheet: first the search call alone, plain and narrowed, then in the
// new Item's box, from the keystroke to its rows laid out. T113 re-measures on the phone.

import { expect, test, type TestInfo } from '@playwright/test';
import { readdirSync, readFileSync } from 'node:fs';
import { harnessScript } from './harness/build';
import type { Harness } from './harness/entry';
import { finishFirstLaunch, logConcert } from './helpers';

const CPU_SLOWDOWN = 4;
const BUDGET_MS = 50;

const catalogDir = new URL('../public/catalog/', import.meta.url);
const snapshot = (() => {
  try {
    return readdirSync(catalogDir).find((name) => /^catalog\.[0-9a-f]{64}\.json$/.test(name));
  } catch {
    return undefined;
  }
})();

const queries = (
  JSON.parse(
    readFileSync(new URL('../../tools/golden-set/golden.json', import.meta.url), 'utf8'),
  ) as { query: string }[]
).map((c) => c.query);

interface Timing {
  typed: string;
  ms: number;
}

function summary(timings: Timing[]) {
  const sorted = timings.map((t) => t.ms).sort((a, b) => a - b);
  const at = (q: number) => sorted[Math.min(sorted.length - 1, Math.floor(q * sorted.length))]!;
  const slowest = [...timings].sort((a, b) => b.ms - a.ms).slice(0, 10);
  return {
    keystrokes: sorted.length,
    p50: Math.round(at(0.5)),
    p95: Math.round(at(0.95) * 10) / 10,
    max: Math.round(sorted.at(-1)!),
    slowest: slowest.map((t) => `${JSON.stringify(t.typed)} ${Math.round(t.ms)} ms`),
  };
}

async function attach(testInfo: TestInfo, name: string, report: object) {
  const body = JSON.stringify(report, null, 2);
  await testInfo.attach(name, { body, contentType: 'application/json' });
  console.log(`${name} at ${CPU_SLOWDOWN}x slowdown:`, body);
}

test.skip(!snapshot, 'needs the catalog snapshot in app/public/catalog/');

test('search p95 from keystroke to results is under 50 ms at 4x CPU slowdown (SC-007)', async ({
  page,
  context,
}, testInfo) => {
  test.setTimeout(240_000);
  await page.goto('/');
  await page.evaluate(() => navigator.serviceWorker.ready);
  await context.setOffline(true);
  await page.addScriptTag({ content: await harnessScript() });

  // The index is built once, at launch, unthrottled; its cost is reported, not judged here.
  const buildMs = await page.evaluate(async (file) => {
    const { verifySnapshot, buildIndex } = (globalThis as unknown as { harness: Harness }).harness;
    const response = await fetch(`/catalog/${file}`);
    const catalog = await verifySnapshot(file, await response.arrayBuffer());
    const started = performance.now();
    const index = buildIndex(catalog);
    (globalThis as unknown as { index: typeof index }).index = index;
    (globalThis as unknown as { catalog: typeof catalog }).catalog = catalog;
    return performance.now() - started;
  }, snapshot!);
  // Let the page settle after the build (the service worker, the garbage it left) before timing.
  await page.evaluate(
    () => new Promise<void>((resolve) => requestIdleCallback(() => resolve(), { timeout: 2_000 })),
  );

  const cdp = await context.newCDPSession(page);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: CPU_SLOWDOWN });
  const timings = await page.evaluate(async (queries) => {
    const { index, catalog } = globalThis as unknown as {
      index: ReturnType<Harness['buildIndex']>;
      catalog: Awaited<ReturnType<Harness['verifySnapshot']>>;
    };
    // Narrowed too (docs/design/item-search-filter.md): the largest Raga, the largest Composer
    // and a Raga with a Composer, a pin changing between one title and the next.
    const raga = (name: string) => catalog.ragas.find((r) => r.display === name)?.key;
    const composer = (name: string) => catalog.composers.find((c) => c.display === name)?.key;
    const filters = [
      undefined,
      { raga: raga('Shankarabharana') },
      { composer: composer('Annamacharya') },
      { raga: raga('Kalyani'), composer: composer('Tyagaraja') },
    ];
    const times: Timing[] = [];
    for (const [n, query] of queries.entries()) {
      const filter = filters[n % filters.length];
      for (let end = 1; end <= query.length; end += 1) {
        const typed = query.slice(0, end);
        const started = performance.now();
        index.search(typed, 12, filter);
        times.push({
          typed: filter ? `${typed} (narrowed)` : typed,
          ms: performance.now() - started,
        });
        // Let the page breathe between keystrokes, as typing does.
        await new Promise((resolve) => setTimeout(resolve, 0));
      }
    }
    return times;
  }, queries);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });

  const report = { ...summary(timings), indexBuildMs: Math.round(buildMs) };
  await attach(testInfo, 'search-latency.json', report);
  expect(report.p95, `p95 over ${report.keystrokes} keystrokes`).toBeLessThan(BUDGET_MS);
});

test('and to the rows laid out in the new Item’s box, under 50 ms (SC-007)', async ({
  page,
  context,
}, testInfo) => {
  test.setTimeout(240_000);
  await page.goto('/');
  await finishFirstLaunch(page);
  await logConcert(page);
  await page.getByRole('link', { name: 'Add Item' }).click();
  const box = page.getByRole('searchbox', { name: 'Search songs, Ragas and Composers' });
  // The whole catalog's index is in: the early search, titles only, doesn't find this.
  await box.fill('kanada nera nammi');
  await expect(page.getByRole('button', { name: /^Neranammiti/ })).toBeVisible({ timeout: 20_000 });
  await context.setOffline(true);

  const cdp = await context.newCDPSession(page);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: CPU_SLOWDOWN });
  const timings = await box.evaluate(async (node, queries) => {
    const input = node as HTMLInputElement;
    const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!;
    const times: Timing[] = [];
    for (const query of queries) {
      for (let end = 0; end <= query.length; end += 1) {
        const typed = query.slice(0, end);
        const started = performance.now();
        set.call(input, typed);
        input.dispatchEvent(new Event('input', { bubbles: true }));
        // React draws a keystroke's rows before the next task; reading a height lays them out.
        await Promise.resolve();
        void document.body.offsetHeight;
        if (end > 0) times.push({ typed, ms: performance.now() - started });
        await new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve, 0)));
      }
    }
    return times;
  }, queries);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });

  const report = summary(timings);
  await attach(testInfo, 'search-rendered-latency.json', report);
  expect(report.p95, `p95 over ${report.keystrokes} keystrokes`).toBeLessThan(BUDGET_MS);
});
