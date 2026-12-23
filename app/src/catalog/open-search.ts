// Opens Item search over the whole catalog (ADR 0015): the index is built in a Web Worker, so the
// page never waits for it, and searched on the page, so a keystroke's results come at once and a
// worker that dies later can't take search with it. When the worker can't start, fails or never
// answers, the page builds the index itself, in slices short enough to go on answering taps.

import type { Catalog } from './load';
import { searchOver, type CatalogIndex } from './search';
import { wordIndexSteps, type WordIndex } from './word-index';

/** Long enough for the slowest phone to build it; past this the worker is taken for stuck. */
export const WORKER_WAIT_MS = 30_000;
/** How long the page works on the index before it lets taps and drawing in. */
const SLICE_MS = 8;

const startWorker = () =>
  new Worker(new URL('./search-worker.ts', import.meta.url), { type: 'module' });

function builtInWorker(bytes: ArrayBuffer): Promise<WordIndex> {
  return new Promise<WordIndex>((resolve, reject) => {
    const worker = startWorker();
    const timer = setTimeout(
      () => settle(() => reject(new Error('the search worker did not answer'))),
      WORKER_WAIT_MS,
    );
    const settle = (how: () => void) => {
      clearTimeout(timer);
      worker.terminate();
      how();
    };
    worker.onmessage = (event: MessageEvent<WordIndex>) => settle(() => resolve(event.data));
    worker.onmessageerror = () => settle(() => reject(new Error('the index did not arrive whole')));
    worker.onerror = (event) => {
      event.preventDefault();
      settle(() => reject(new Error(event.message || 'the search worker failed to start')));
    };
    // Handed over, not copied: nothing else needs the bytes.
    worker.postMessage(bytes, [bytes]);
  });
}

async function builtHere(catalog: Catalog): Promise<WordIndex> {
  const steps = wordIndexSteps(catalog);
  for (;;) {
    const until = performance.now() + SLICE_MS;
    do {
      const step = steps.next();
      if (step.done) return step.value;
    } while (performance.now() < until);
    await new Promise((resolve) => setTimeout(resolve, 0));
  }
}

/** Search over the whole catalog; `bytes` are the snapshot `catalog` was read from. */
export async function openSearch(
  catalog: Catalog,
  bytes: ArrayBuffer | null,
): Promise<CatalogIndex> {
  if (bytes) {
    try {
      return searchOver(catalog, await builtInWorker(bytes));
    } catch (error) {
      console.error('search worker failed; building the index on the page', error);
    }
  }
  return searchOver(catalog, await builtHere(catalog));
}
