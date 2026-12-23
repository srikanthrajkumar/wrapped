// Opening Item search (ADR 0015): the index is built in a worker, and when the worker can't start,
// fails, sends something unreadable or never answers, on the page. Logging in the hall must not
// lose search to any of them. The worker here is a stand-in that runs the real worker's code.

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { openSearch, WORKER_WAIT_MS } from '../../src/catalog/open-search';
import { buildIndex, type CatalogIndex } from '../../src/catalog/search';
import { smallBytes, smallCatalog } from './small-catalog';

type Message = (event: { data: unknown }) => void;

/** The worker's own message handler, from the real file, with `self` standing in for its scope. */
let handle: Message;
const answered = vi.fn();
beforeEach(async () => {
  vi.resetModules();
  vi.stubGlobal('self', {
    addEventListener: (_: string, listener: Message) => (handle = listener),
    postMessage: answered,
  });
  await import('../../src/catalog/search-worker');
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  vi.useRealTimers();
  answered.mockReset();
});

const workers: StandInWorker[] = [];
class StandInWorker {
  onmessage: Message | null = null;
  onmessageerror: (() => void) | null = null;
  onerror: ((event: { message: string; preventDefault(): void }) => void) | null = null;
  terminated = false;
  constructor() {
    workers.push(this);
  }
  postMessage(data: ArrayBuffer, transfer: ArrayBuffer[]) {
    // As a real worker: the message is cloned, and what is handed over is gone from here.
    const received = structuredClone(data, { transfer });
    answered.mockImplementation((message: unknown, buffers: ArrayBuffer[]) =>
      this.onmessage?.({ data: structuredClone(message, { transfer: buffers }) }),
    );
    queueMicrotask(() => {
      try {
        handle({ data: received });
      } catch (error) {
        this.onerror?.({ message: String(error), preventDefault: () => undefined });
      }
    });
  }
  terminate() {
    this.terminated = true;
  }
}

const catalog = smallCatalog();
const here = buildIndex(catalog);
const queries = ['nera nammi kanada', 'thillana behag', 'tyagaraja', 'k', 'sri subrahmanyaya zzz'];
const answersAll = (index: CatalogIndex) => {
  for (const query of queries) expect(index.search(query), query).toEqual(here.search(query));
};

describe('opening Item search', () => {
  it('takes the index the worker built, then stops the worker', async () => {
    vi.stubGlobal('Worker', StandInWorker);
    const bytes = smallBytes();
    answersAll(await openSearch(catalog, bytes));
    expect(bytes.byteLength).toBe(0); // handed over, not copied
    expect(workers.at(-1)!.terminated).toBe(true);
    expect(console.error).not.toHaveBeenCalled();
  });

  it('builds on the page when the browser has no workers, or refuses one', async () => {
    vi.stubGlobal('Worker', undefined);
    answersAll(await openSearch(catalog, smallBytes()));
    vi.stubGlobal(
      'Worker',
      class {
        constructor() {
          throw new DOMException('refused', 'SecurityError');
        }
      },
    );
    answersAll(await openSearch(catalog, smallBytes()));
    expect(console.error).toHaveBeenCalledTimes(2);
  });

  it('builds on the page when the worker fails, or its file is not there', async () => {
    vi.stubGlobal('Worker', StandInWorker);
    const broken = new TextEncoder().encode('{"format": 1').buffer as ArrayBuffer;
    answersAll(await openSearch(catalog, broken));
    expect(workers.at(-1)!.terminated).toBe(true);
    // A script that doesn't load: an error with no message.
    class Missing extends StandInWorker {
      override postMessage() {
        queueMicrotask(() => this.onerror?.({ message: '', preventDefault: () => undefined }));
      }
    }
    vi.stubGlobal('Worker', Missing);
    answersAll(await openSearch(catalog, smallBytes()));
  });

  it('builds on the page when the answer cannot be read', async () => {
    class Unreadable extends StandInWorker {
      override postMessage() {
        queueMicrotask(() => this.onmessageerror?.());
      }
    }
    vi.stubGlobal('Worker', Unreadable);
    answersAll(await openSearch(catalog, smallBytes()));
  });

  it('builds on the page when the worker never answers', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    class Silent extends StandInWorker {
      override postMessage() {}
    }
    vi.stubGlobal('Worker', Silent);
    const opening = openSearch(catalog, smallBytes());
    await vi.advanceTimersByTimeAsync(WORKER_WAIT_MS);
    await vi.runAllTimersAsync();
    answersAll(await opening);
    expect(workers.at(-1)!.terminated).toBe(true);
  });

  it('builds on the page when the snapshot bytes are gone', async () => {
    answersAll(await openSearch(catalog, null));
  });
});
