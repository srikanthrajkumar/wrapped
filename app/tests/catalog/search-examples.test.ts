// The design's examples (docs/design/search-words.md §4, §6, §8) over the real catalog. It needs
// the private snapshot in app/public/catalog/, so it runs locally and before each deploy, and skips
// in CI (ADR 0008); search-words.test.ts covers the rules there.

import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import { CATALOG_FILE, decodeSnapshot, type Catalog } from '../../src/catalog/load';
import { buildIndex, type CatalogIndex, type SearchResult } from '../../src/catalog/search';

const dir = join(import.meta.dirname, '../../public/catalog');
const file = (() => {
  try {
    return readdirSync(dir).find((name) => CATALOG_FILE.test(name));
  } catch {
    return undefined;
  }
})();

const name = (r: SearchResult) =>
  r.kind === 'song'
    ? `${r.song.title} · ${r.song.raga?.display}`
    : r.kind === 'raga'
      ? `Raga ${r.raga.display}`
      : `Composer ${r.composer.display}`;

describe.skipIf(!file)('the design’s examples, over the catalog', () => {
  let catalog: Catalog;
  let index: CatalogIndex;
  beforeAll(() => {
    catalog = decodeSnapshot(JSON.parse(readFileSync(join(dir, file!), 'utf8')));
    index = buildIndex(catalog);
  }, 30_000);

  it.each([
    ['nera nammi kanada', 'Neranammiti · Kanada'],
    ['neera nammi kanada', 'Neranammiti · Kanada'],
    ['kanada nera nammi', 'Neranammiti · Kanada'],
    ['poochi nera nammi kanada', 'Neranammiti · Kanada'],
    ['neranammiti', 'Neranammiti · Kanada'],
    ['nidhi chala sukhama', 'Nidhichala Sukhama · Kalyani'],
    ['ganapatim vatapi', 'Vatapi · Hamsadhvani'],
    ['brochevaru evarura', 'Brochevarevarura · Khamas'],
    ['mahanubhavulu endaro', 'Endaro Mahanubhavu · Shri'],
    ['nera ninnu talli', 'Talli Ninnu Nera · Kalyani'],
    ['o rama', 'O Rama Ni · Yamunakalyani'],
    ['meenakshi memudam', 'Minakshi Memudam Dehi · Gamakakriya'],
    ['kooteeswara', 'Composer Koteeswara Iyer'],
    ['thiyagaraja', 'Composer Tyagaraja'],
    ['kamavardani', 'Raga Kamavardhani'],
    ['tyagaraja kanada', 'Sukhi Evaro · Kanada'],
    ['dikshitar hamsadhvani vatapi', 'Vatapi · Hamsadhvani'],
    ['shyama shastri kalyani talli', 'Talli Ninnu Nera · Kalyani'],
    ['kalyani nidhi chala', 'Nidhichala Sukhama · Kalyani'],
    ['kannada', 'Raga Kannada'],
    ['kanada', 'Raga Kanada'],
    ['mohanam', 'Raga Mohana'],
    ['thodi', 'Raga Todi'],
    ['reetigowlai', 'Raga Ritigaula'],
    ['mayamalavagowlai', 'Raga Mayamalavagaula'],
  ])('%s: %s first', (query, expected) => {
    expect(name(index.search(query)[0]!)).toBe(expected);
  });

  it('nera nammi canada: nothing, as c is not read as k', () => {
    expect(index.search('nera nammi canada').filter((r) => !('near' in r))).toEqual([]);
  });

  it.each([
    ['thillana behag', 'tillana', 'raga', /^Behag$/, 11],
    ['behag thillana', 'tillana', 'raga', /^Behag$/, 11],
    ['thillana lalgudi', 'tillana', 'composer', /^laalgu/i, 34],
    ['javali khamas', 'javali', 'raga', /^Khamas$/, 32],
    ['geetham malahari', 'geetam', 'raga', /^Malahari$/, 7],
    ['swarajathi bhairavi', 'svarajati', 'raga', /^Bhairavi$/, 4],
  ] as const)('%s: every one of them, before any other', (query, form, by, named, count) => {
    const found = index.search(query, count);
    expect(found).toHaveLength(count);
    for (const r of found) {
      expect(r.kind === 'song' && r.song.form).toBe(form);
      expect(r.kind === 'song' && r.song[by]?.display).toMatch(named);
    }
  });

  it('sri subrahmanyaya namaste: near matches, the closest first', () => {
    const near = index.search('sri subrahmanyaya namaste');
    expect(near.slice(0, 2).map(name)).toEqual([
      'Subrahmanyaya Namaste · Shanmukhapriya',
      'Shri Subrahmanyaya · Kambhoji',
    ]);
    expect(near.every((r) => r.kind === 'song' && r.near)).toBe(true);
  });

  it('narrows to Behag’s thillanas', () => {
    const behag = catalog.ragas.find((raga) => raga.display === 'Behag')!.key;
    const found = index.search('thillana', 11, { raga: behag });
    expect(found.every((r) => r.kind === 'song' && r.song.form === 'tillana')).toBe(true);
  });
});
