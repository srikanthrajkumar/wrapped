// Item search by loose words (ADR 0015; docs/design/search-words.md), over a small handmade catalog,
// so it runs in CI. The design's examples over the real one are in search-examples.test.ts.

import { describe, expect, it } from 'vitest';
import { buildIndex, type SearchFilter, type SearchResult } from '../../src/catalog/search';
import { smallCatalog } from './small-catalog';

const catalog = smallCatalog();
const index = buildIndex(catalog);

const name = (result: SearchResult) =>
  result.kind === 'song'
    ? result.song.title
    : result.kind === 'raga'
      ? `Raga ${result.raga.display}`
      : `Composer ${result.composer.display}`;
const names = (query: string, filter?: SearchFilter, on = index) =>
  on.search(query, 20, filter).map(name);
const first = (query: string) => names(query)[0];

describe('words, in any order', () => {
  it.each([
    'nera nammi kanada',
    'neera nammi kanada',
    'kanada nera nammi',
    'poochi nera nammi kanada',
    'nammi poochi kanada nera',
    'neranammiti',
    'nera-nammi-ti',
  ])('%s finds Neranammiti alone', (query) => expect(names(query)).toEqual(['Neranammiti']));

  it('finds a title joined, split or by its first line', () => {
    expect(first('nidhi chala')).toBe('Nidhichala Sukhama');
    expect(first('ganapatim vatapi')).toBe('Vatapi');
    expect(first('vatapiganapatim')).toBe('Vatapi');
  });

  it('counts a one-letter word, and a repeated one', () => {
    expect(first('o rama')).toBe('O Rama Ni');
    expect(first('rama rama')).toBe('Rama Rama');
  });

  it('puts the Raga and Composer named before a title that holds the words', () => {
    expect(first('tyagaraja kanada')).toBe('Sukhi Evaro');
    expect(first('kanada tyagaraja')).toBe('Sukhi Evaro');
  });
});

describe('the exact spelling first', () => {
  it('Kanada is not Kannada, nor Kannada Kanada', () => {
    expect(names('kanada').indexOf('Raga Kanada')).toBe(0);
    expect(names('kannada').indexOf('Raga Kannada')).toBe(0);
    // The songs of the Raga named, before those of the other.
    expect(names('kanada').indexOf('Sukhi Evaro')).toBeLessThan(
      names('kanada').indexOf('Ninnada Nela'),
    );
    expect(names('kannada').indexOf('Ninnada Nela')).toBeLessThan(
      names('kannada').indexOf('Sukhi Evaro'),
    );
  });

  it('meets looser spellings, and one slip', () => {
    expect(first('thodi')).toBe('Raga Todi');
    expect(first('mohanam')).toBe('Raga Mohana');
    expect(first('reetigowlai')).toBe('Raga Ritigaula');
    expect(first('kooteeswara')).toBe('Composer Koteeswara Iyer');
    expect(first('thiyagaraja')).toBe('Composer Tyagaraja');
    // And a Composer's whole name joined.
    expect(first('kooteeswaraiyer')).toBe('Composer Koteeswara Iyer');
    expect(first('kaddanuvarki')).toBe('Kaddanuvariki');
  });

  it('never reads c as k', () => {
    expect(names('nera nammi canada', undefined)).not.toContain('Raga Kanada');
    expect(names('nidhi chala')).not.toContain('Kala Nidhi');
  });

  it('finds a piece inside a name only from five letters', () => {
    // "kAnaDAAdi" holds "adi".
    expect(names('adi')).not.toContain('Raga Kanada');
    expect(names('kalyani')).toContain('Raga Kalyani');
    expect(names('lyani')).toContain('Raga Kalyani');
  });
});

describe('Forms by their word', () => {
  it('lists the songs of a Form whose titles lack the word', () => {
    expect(names('thillana behag')).toEqual(['Dhim Tanadhim']);
    expect(names('lalgudi thillana')).toEqual(['Dhim Tanadhim', 'Tom Dru Tani']);
    expect(names('javali khamas')).toEqual(['Apudu Manasu']);
    expect(names('kanada varnam')).toEqual(['Neranammiti']);
  });

  it('is not kriti, which names nearly every song', () => {
    expect(names('kriti')).toEqual([]);
  });
});

describe('near matches', () => {
  it('shows the songs lacking one word, when none has all of three or more', () => {
    const near = index.search('sri subrahmanyaya namaste');
    expect(near.map(name)).toEqual(['Shri Subrahmanyaya']);
    expect(near.every((result) => result.kind === 'song' && result.near)).toBe(true);
    // A single letter is a word too, so a song doesn't come and go as the next word is begun.
    expect(first('sri subrahmanyaya n')).toBe('Shri Subrahmanyaya');
  });

  it('not with two words, nor when a song has them all', () => {
    expect(names('subrahmanyaya namaste')).toEqual([]);
    // Nor by single letters alone, which songs have by the hundred.
    expect(names('zebra k t')).toEqual([]);
    for (const result of index.search('nera nammi kanada'))
      expect(result).not.toHaveProperty('near');
  });

  it('narrows them as any song, and offers none when the words are only outside the filter', () => {
    expect(names('sri subrahmanyaya namaste', { raga: 'Kambhoji' })).toEqual([
      'Shri Subrahmanyaya',
    ]);
    expect(names('sri subrahmanyaya namaste', { raga: 'Kanada' })).toEqual([]);
    expect(names('nera nammi kanada', { raga: 'Kalyani' })).toEqual([]);
  });
});

describe('narrowed by a pinned Raga or Composer', () => {
  it('keeps to its songs, with the Raga and Composer rows', () => {
    // Raga rows are never narrowed: Tilang is one slip from "thillana".
    expect(names('thillana', { raga: 'Behag' })).toEqual(['Dhim Tanadhim', 'Raga Tilang']);
    expect(names('kanada', { composer: 'Tyagaraja' })).toEqual([
      'Raga Kanada',
      'Raga Kannada',
      'Sukhi Evaro',
      'Ninnada Nela',
    ]);
    expect(names('s', { raga: 'Kanada' })).toEqual(['Sukhi Evaro']);
  });
});

describe('typing', () => {
  // Words typed, corrected in the middle, taken back, and a later word looked up before.
  const sessions = [
    'nera nammi kanada poochi',
    'neera nammi canada',
    'tyagaraja kanada sukhi',
    'sri subrahmanyaya namaste',
    'thillana lalgudi',
    'a sarasija',
    'o rama ni',
    'kaddanuvarki',
  ].flatMap((session) => {
    const letters = [...session].map((_, i) => session.slice(0, i + 1));
    return [...letters, ...letters.slice(0, -1).reverse()];
  });
  const jumps = [
    'kanada',
    'nera nammi kanada',
    'todi adi',
    'adi',
    'kanada adi',
    'nera nami kanada',
  ];

  it.each([undefined, { raga: 'Kanada' }, { composer: 'Tyagaraja' }])(
    'gives at each keystroke what a fresh search gives, narrowed to %o',
    (filter) => {
      const typed = buildIndex(catalog);
      for (const query of [...sessions, ...jumps, ...[...jumps].reverse()]) {
        expect(names(query, filter, typed), query).toEqual(
          names(query, filter, buildIndex(catalog)),
        );
      }
    },
    30_000,
  );

  it('takes a pasted verse, and text with no letters it knows', () => {
    const verse = Array.from({ length: 400 }, (_, i) => `padam${i} kanada`).join(' ');
    expect(() => index.search(verse)).not.toThrow();
    // Only the first twelve words count, all of them single letters here.
    expect(names(`${'k '.repeat(12)}rama`)).toEqual(names('k'));
    expect(names('கானடா')).toEqual([]);
    expect(names('?!')).toEqual([]);
    expect(names('1 2 3')).toEqual([]);
  });
});
