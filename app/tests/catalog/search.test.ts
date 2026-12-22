// Catalog search over the handmade snapshot: a song's title aliases are search terms only
// (contracts/catalog-snapshot.md), so an alias finds the song and the song keeps its title.

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { decodeSnapshot } from '../../src/catalog/load';
import { buildIndex, type SearchResult } from '../../src/catalog/search';

const catalog = decodeSnapshot(
  JSON.parse(readFileSync(join(import.meta.dirname, '../fixtures/catalog-v1.json'), 'utf8')),
);
const index = buildIndex(catalog);

const songIds = (results: SearchResult[]) =>
  results.flatMap((result) => (result.kind === 'song' ? [result.song.kritiId] : []));

/** Every result as one string, whatever its kind. */
const ids = (results: SearchResult[]) =>
  results.map((r) =>
    r.kind === 'song'
      ? r.song.kritiId
      : r.kind === 'raga'
        ? `raga:${r.raga.key}`
        : `composer:${r.composer.key}`,
  );

describe('catalog search', () => {
  it('finds a song by a title alias and shows its own title', () => {
    const results = index.search('murare');
    expect(songIds(results)).toEqual(['c0017']);
    const [found] = results;
    expect(found?.kind === 'song' && found.song.title).toBe('Sarasijanabha');
  });

  it('finds a title alias spelled another way, or typed without its spaces', () => {
    expect(songIds(index.search('cudare celulara'))).toContain('c0008');
    expect(songIds(index.search('kaddanuvariki'))).toContain('c0021');
    expect(songIds(index.search('vathapi ganapathim')).at(0)).toBe('c0002');
  });

  it('still finds songs by title, raga and composer', () => {
    expect(songIds(index.search('nagumomu'))).toContain('c0001');
    expect(songIds(index.search('thyagaraja abheri'))).toContain('c0001');
    const raga = index.search('thodi').find((result) => result.kind === 'raga');
    expect(raga?.kind === 'raga' && raga.raga.key).toBe('Todi');
  });

  it('answers each keystroke as a fresh search would, as the rasika types and corrects', () => {
    const typed = buildIndex(catalog);
    // What a fresh index answers, built once per distinct query: backspacing and the shared
    // "kalyani" tail repeat many.
    const answers = new Map<string, string[]>();
    const fresh = (query: string) => {
      if (!answers.has(query)) answers.set(query, ids(buildIndex(catalog).search(query, 100)));
      return answers.get(query)!;
    };
    // Words crossing the four-to-five letter line, extra words, a single-letter word that
    // switches to unordered matching, and backspacing.
    const sessions = [
      'nagumomu ganaleni',
      'kamavardani',
      'tyagaraja abheri adi',
      'enduku pedala',
      'venkatachalanilayam',
      'a sarasija',
      'sarasija a',
      'talli ninnu nera',
      // A repeated word, and a long query corrected letter by letter.
      'kamakshi kamakshi',
      'meenakshi me mudam dehi',
    ];
    for (const session of sessions) {
      const keystrokes = [...session].map((_, i) => session.slice(0, i + 1));
      keystrokes.push(...keystrokes.slice(0, -1).reverse(), 'kalyani', 'kalyan', 'kaly');
      for (const query of keystrokes) {
        expect(ids(typed.search(query, 100)), query).toEqual(fresh(query));
      }
    }
    // Hundreds of fresh indexes are built, so the default 5 s is too tight on a loaded machine.
    // Measured 2026-11-02 with the answers cached: 2.6 to 10.3 s on a 2-vCPU host at load
    // average 13 to 17.
  }, 30_000);

  it('offers a Composer once each typed word starts a word of their name', () => {
    expect(ids(index.search('tyag'))).toContain('composer:tyaagaraaja');
    expect(ids(index.search('dikshitar'))).toContain('composer:muttusvaami diikshitar');
    expect(ids(index.search('mut dik'))).toContain('composer:muttusvaami diikshitar');
    // Inside a word, or a word that starts none of theirs: not the Composer, though uFuzzy
    // matches it.
    expect(ids(index.search('agaraja'))).not.toContain('composer:tyaagaraaja');
    expect(ids(index.search('muthai th'))).not.toContain('composer:muttusvaami diikshitar');
    // A single letter offers titles and Ragas only, as before.
    expect(index.search('t', 100).some((r) => r.kind === 'composer')).toBe(false);
  });
});

describe('catalog search, narrowed (docs/design/item-search-filter.md)', () => {
  it('narrows the songs to a Raga, a ragamalika holding it included', () => {
    // A single letter: the titles starting with it, Tamadam En (Todi) and Thillana left out.
    expect(songIds(index.search('t', 100, { raga: 'Kalyani' }))).toEqual(['c0010']);
    expect(songIds(index.search('b', 100, { raga: 'Kalyani' }))).toEqual(['c0016']);
    // Only titles: not the Ragas starting with the letter (Begada, Bhairavi), whose first would
    // be the best match.
    expect(ids(index.search('b', 100, { raga: 'Kalyani' }))).toEqual(['c0016']);
    expect(songIds(index.search('lochana', 100, { raga: 'Kalyani' }))).toEqual(['c0011']);
    expect(songIds(index.search('nagumomu', 100, { raga: 'Kalyani' }))).toEqual([]);
  });

  it('narrows to a Composer, and to both together', () => {
    const tyagaraja = { composer: 'tyaagaraaja' };
    expect(songIds(index.search('na', 100, tyagaraja))).not.toContain('c0006');
    expect(songIds(index.search('aparama', 100, tyagaraja))).toEqual(['c0007']);
    const both = { raga: 'Pantuvarali', composer: 'muttusvaami diikshitar' };
    expect(songIds(index.search('aparama', 100, both))).toEqual([]);
    expect(songIds(index.search('ramanatham', 100, both))).toEqual(['c0006']);
  });

  it('never narrows the Raga and Composer rows', () => {
    const narrowed = { raga: 'Kalyani', composer: 'svaati tirunaal' };
    expect(ids(index.search('todi', 100, narrowed))).toContain('raga:Todi');
    expect(ids(index.search('tyagaraja', 100, narrowed))).toContain('composer:tyaagaraaja');
  });

  it('finds the songs of Linked ragas together', () => {
    const v2 = decodeSnapshot(
      JSON.parse(readFileSync(join(import.meta.dirname, '../fixtures/catalog-v2.json'), 'utf8')),
    );
    const linked = buildIndex(v2);
    expect(songIds(linked.search('chelulara', 100, { raga: 'Pantuvarali' }))).toEqual(['c0008']);
    expect(songIds(linked.search('aparama', 100, { raga: 'Kamavardhini' }))).toEqual(['c0007']);
  });

  it('narrows to nothing with a key the catalog does not know', () => {
    expect(songIds(index.search('nagumomu', 100, { raga: 'Nowhere' }))).toEqual([]);
  });

  it('answers each keystroke as a fresh search would, as pins come and go', () => {
    const typed = buildIndex(catalog);
    const filters = [
      undefined,
      { raga: 'Todi' },
      { composer: 'tyaagaraaja' },
      { raga: 'Pantuvarali', composer: 'tyaagaraaja' },
    ];
    const answers = new Map<string, string[]>();
    const fresh = (query: string, filter: (typeof filters)[number]) => {
      const key = `${query}|${JSON.stringify(filter)}`;
      if (!answers.has(key)) answers.set(key, ids(buildIndex(catalog).search(query, 100, filter)));
      return answers.get(key)!;
    };
    for (const session of ['kaddanuvariki', 'tyagaraja abheri', 'aparama bhakti']) {
      const keystrokes = [...session].map((_, i) => session.slice(0, i + 1));
      keystrokes.forEach((query, i) => {
        // A pin changes every few letters, and the word cache must not carry one over.
        const filter = filters[Math.floor(i / 3) % filters.length];
        expect(ids(typed.search(query, 100, filter)), `${query} ${JSON.stringify(filter)}`).toEqual(
          fresh(query, filter),
        );
        // And the same query, unfiltered, right after.
        expect(ids(typed.search(query, 100)), query).toEqual(fresh(query, undefined));
      });
    }
  }, 30_000);
});
