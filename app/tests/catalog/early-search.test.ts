// The first seconds of a launch (ADR 0015): Item search lists the titles starting with what is
// typed until the index is built, then searches the whole catalog, and keeps the former if the
// index can't be built at all.

import { afterEach, describe, expect, it, vi } from 'vitest';
import { earlySearch } from '../../src/catalog/early-search';
import { buildIndex, type CatalogIndex, type SearchResult } from '../../src/catalog/search';
import { smallCatalog } from './small-catalog';

const catalog = smallCatalog();
const early = earlySearch(catalog);
const titles = (results: SearchResult[]) =>
  results.map((r) => (r.kind === 'song' ? r.song.title : r.kind === 'raga' ? r.raga.key : '?'));

describe('until the index is built', () => {
  it('lists the titles and Ragas starting with what is typed, however spelled', () => {
    expect(titles(early.search('neranam'))).toEqual(['Neranammiti']);
    expect(titles(early.search('Thodi'))).toEqual(['Todi']);
    expect(titles(early.search('sree subra'))).toEqual(['Shri Subrahmanyaya']);
    expect(titles(early.search('nera nammi kanada'))).toEqual([]);
    expect(titles(early.search(' '))).toEqual([]);
  });

  it('is narrowed by a pinned Raga or Composer, to nothing by one it does not know', () => {
    expect(titles(early.search('n', 20, { raga: 'Kanada' }))).toEqual(['Neranammiti']);
    expect(titles(early.search('n', 20, { composer: 'Tyagaraja' }))).toEqual([
      'Ninnada Nela',
      'Nidhichala Sukhama',
    ]);
    expect(titles(early.search('n', 20, { raga: 'Nowhere' }))).toEqual([]);
  });

  it('lists for one letter what the whole search lists', () => {
    const whole = buildIndex(catalog);
    for (const letter of 'abcdefghijklmnopqrstuvwxyz') {
      for (const filter of [undefined, { raga: 'Kanada' }]) {
        expect(early.search(letter, 5, filter), letter).toEqual(whole.search(letter, 5, filter));
      }
    }
  });
});

describe('the catalog for the screens', () => {
  afterEach(() => {
    vi.doUnmock('../../src/catalog/current');
    vi.doUnmock('../../src/catalog/open-search');
    vi.restoreAllMocks();
    vi.resetModules();
  });

  /** The state the screens see, with the catalog open and the index still to come. */
  async function opened(openSearch: () => Promise<CatalogIndex>) {
    vi.resetModules();
    vi.doMock('../../src/catalog/current', () => ({
      openCatalog: async () => catalog,
      takeCatalogBytes: () => null,
    }));
    vi.doMock('../../src/catalog/open-search', () => ({ openSearch }));
    const { subscribeCatalog, catalogState } = await import('../../src/catalog/use-catalog');
    const changes = vi.fn();
    subscribeCatalog(changes);
    const search = (query: string) => {
      const state = catalogState();
      return state.status === 'ready'
        ? { whole: state.whole, found: titles(state.index.search(query)) }
        : null;
    };
    return { changes, search };
  }

  it('searches titles at once, and the whole catalog as soon as its index is built', async () => {
    let built: (index: CatalogIndex) => void = () => undefined;
    const { changes, search } = await opened(() => new Promise((resolve) => (built = resolve)));
    await vi.waitFor(() => expect(changes).toHaveBeenCalledTimes(1));
    expect(search('neranam')).toEqual({ whole: false, found: ['Neranammiti'] });
    expect(search('kanada nera nammi')).toEqual({ whole: false, found: [] });
    built(buildIndex(catalog));
    await vi.waitFor(() => expect(changes).toHaveBeenCalledTimes(2));
    expect(search('kanada nera nammi')).toEqual({ whole: true, found: ['Neranammiti'] });
  });

  it('keeps searching titles when the index cannot be built', async () => {
    const said = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const { search } = await opened(() => Promise.reject(new Error('out of memory')));
    await vi.waitFor(() => expect(said).toHaveBeenCalled());
    expect(search('neranam')).toEqual({ whole: false, found: ['Neranammiti'] });
  });
});
