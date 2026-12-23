// The catalog for the screens: opened once after first render (catalog/current.ts), its search
// index built once, in a worker (open-search.ts). Logging never waits for either: until the catalog
// is open the search box still takes typed text (DESIGN.md "Search states"), and until the index is
// built it lists the titles starting with it (early-search.ts).

import { useSyncExternalStore } from 'react';
import { openCatalog, takeCatalogBytes } from './current';
import { earlySearch } from './early-search';
import type { Catalog } from './load';
import { openSearch } from './open-search';
import type { CatalogIndex } from './search';

export type CatalogState =
  | { status: 'loading' }
  | { status: 'missing' }
  /** `whole`: the index is of the whole catalog, not the early search standing in for it. */
  | { status: 'ready'; catalog: Catalog; index: CatalogIndex; whole: boolean };

let state: CatalogState = { status: 'loading' };
const listeners = new Set<() => void>();
let started = false;

function become(next: CatalogState) {
  state = next;
  listeners.forEach((listener) => listener());
}

async function open() {
  const catalog = await openCatalog().catch(() => null);
  if (!catalog) return become({ status: 'missing' });
  become({ status: 'ready', catalog, index: earlySearch(catalog), whole: false });
  try {
    const index = await openSearch(catalog, takeCatalogBytes());
    become({ status: 'ready', catalog, index, whole: true });
  } catch (error) {
    // The early search stays, and so does "Use what I typed".
    console.error('search index not built', error);
  }
}

function start() {
  if (started) return;
  started = true;
  void open();
}

/** Hears of each change; the first to ask opens the catalog. */
export function subscribeCatalog(listener: () => void) {
  start();
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

export const catalogState = (): CatalogState => state;

export function useCatalog(): CatalogState {
  return useSyncExternalStore(subscribeCatalog, catalogState);
}

/** The catalog if it is ready, for store actions that compare with it. */
export function currentCatalog(): Catalog | null {
  return state.status === 'ready' ? state.catalog : null;
}

/** How long a write waits for the catalog to open before going ahead without it. */
export const CATALOG_WAIT_MS = 10_000;

/**
 * The catalog once opened, for a store action that must not run without it when it exists
 * (Undo brings a restored Item to the catalog in use; a repick tells a Guess from the song's
 * value). Opens it if no screen has yet, without building the search index. Past
 * `CATALOG_WAIT_MS` it answers null, as with no catalog, so the write is never stuck.
 */
export async function readyCatalog(timeoutMs = CATALOG_WAIT_MS): Promise<Catalog | null> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const giveUp = new Promise<null>((resolve) => {
    timer = setTimeout(() => resolve(null), timeoutMs);
  });
  try {
    return await Promise.race([openCatalog().catch(() => null), giveUp]);
  } finally {
    clearTimeout(timer);
  }
}
