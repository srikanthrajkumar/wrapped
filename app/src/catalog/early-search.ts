// Item search for the first seconds of a launch, until the index of the catalog's words is built
// (ADR 0015): the titles and Ragas that start with what is typed, in catalog order, which is also
// what one letter lists after. It needs nothing built, and it stays if the index never comes.

import { fold } from './fold';
import type { Catalog } from './load';
import { DEFAULT_LIMIT, type CatalogIndex, type SearchFilter, type SearchResult } from './search';

/** The letters a text may start with to fold to each of these; any other letter is itself. */
const WRITTEN: Record<string, string> = { i: 'ie', u: 'uo', v: 'vw', l: 'lz' };

export function earlySearch(catalog: Catalog): CatalogIndex {
  return {
    search(query, limit = DEFAULT_LIMIT, filter?: SearchFilter) {
      const needle = fold(query);
      if (needle === '') return [];
      const first = WRITTEN[needle[0]!] ?? needle[0]!;
      // Folding every title takes too long for a keystroke: only those whose first letter could
      // do, and any that starts with something other than a plain letter.
      const starts = (text: string) => {
        const letter = text.charAt(0).toLowerCase();
        return (first.includes(letter) || !/[a-z]/.test(letter)) && fold(text).startsWith(needle);
      };
      const { raga, composer } = filter ?? {};
      const found: SearchResult[] = [];
      // Narrowed, only titles, as the whole search does for one letter.
      if (!raga && !composer) {
        for (const one of catalog.ragas) {
          if (found.length >= limit) return found;
          if (one.kind !== 'none' && starts(one.display)) found.push({ kind: 'raga', raga: one });
        }
      }
      const group = raga ? catalog.ragaByKey.get(raga)?.groupKey : undefined;
      for (const song of catalog.songs) {
        if (found.length >= limit) break;
        if (composer && song.composer?.key !== composer) continue;
        if (raga && ![song.raga, ...song.ragamalika].some((one) => one && one.groupKey === group)) {
          continue;
        }
        if (starts(song.title)) found.push({ kind: 'song', song });
      }
      return found;
    },
  };
}
