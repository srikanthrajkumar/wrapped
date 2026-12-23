// Ways a rasika might type a song they know, generated for a fixed random sample of catalog
// songs, and where each engine ranks the song (a song with the same title and Raga counts).
//   npx tsx tools/search-words/synthetic.ts [--sample=300] [--loose=off|ck|partial]

import { fold } from '../../app/src/catalog/fold';
import type { Song } from '../../app/src/catalog/load';
import { buildIndex as buildMain } from '../../app/src/catalog/search';
import { loadCatalog } from './load';
import { buildWordIndex, DEFAULT_OPTIONS, type Options, type SearchResult } from './words';

const arg = (name: string) => process.argv.find((a) => a.startsWith(`--${name}=`))?.split('=')[1];
const catalog = loadCatalog();
const variantOptions = (variant: string): Options =>
  variant === 'off'
    ? { ...DEFAULT_OPTIONS, loose: false, cIsK: false }
    : variant === 'ck'
      ? { ...DEFAULT_OPTIONS, cIsK: true }
      : DEFAULT_OPTIONS;
const variants = (arg('loose') ?? 'off,default,ck').split(',');

// A small seeded generator, so every run draws the same songs.
let seed = 20261222;
const random = () => {
  seed = (seed * 1103515245 + 12345) % 2 ** 31;
  return seed / 2 ** 31;
};

const plain = (s: string) =>
  s
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
const words = (s: string) => plain(s).split(' ').filter(Boolean);

/** Splits a long word after a vowel near its middle: "neranammiti" → "nera nammiti". */
function split(word: string): string | null {
  if (word.length < 8) return null;
  const mid = Math.floor(word.length / 2);
  for (let d = 0; d < 3; d += 1) {
    for (const i of [mid - d, mid + d]) {
      if ('aeiou'.includes(word[i - 1]!) && !'aeiou'.includes(word[i]!)) {
        return `${word.slice(0, i)} ${word.slice(i)}`;
      }
    }
  }
  return null;
}

/** One long vowel written another way: e → ee, i → ee, u → oo, o → oo, a → aa. */
function lengthen(text: string): string | null {
  const m = /[eiuo]/.exec(text.slice(1));
  if (!m) return null;
  const i = m.index + 1;
  const to = { e: 'ee', i: 'ee', u: 'oo', o: 'oo' }[text[i] as 'e' | 'i' | 'u' | 'o'];
  return text.slice(0, i) + to + text.slice(i + 1);
}

const songs = catalog.songs.filter(
  (s) => s.raga && s.composer && words(s.title).length >= 1 && s.composer.display !== 'Unknown',
);
const sample: Song[] = [];
const n = Number(arg('sample') ?? 300);
while (sample.length < n) {
  const s = songs[Math.floor(random() * songs.length)]!;
  if (!sample.includes(s)) sample.push(s);
}

type Way = { way: string; query: string; song: Song };
const ways: Way[] = [];
for (const song of sample) {
  const t = words(song.title);
  const raga = words(song.raga!.display).join(' ');
  const composer = words(song.composer!.display);
  const shortComposer = composer.reduce((a, b) => (b.length > a.length ? b : a));
  const add = (way: string, query: string | null) => query && ways.push({ way, query, song });
  add('title', t.join(' '));
  add('title joined', t.length > 1 ? t.join('') : null);
  const longest = t.reduce((a, b) => (b.length > a.length ? b : a));
  const pieces = split(longest);
  add('title in pieces', pieces ? t.join(' ').replace(longest, pieces) : null);
  add('title word + Raga', `${t[0]} ${raga}`);
  add('Raga + title word', `${raga} ${t[0]}`);
  add('Composer + Raga + title word', `${shortComposer} ${raga} ${t[0]}`);
  add('title, a long vowel', lengthen(t.join(' ')));
  const title = t.join(' ');
  add('title, k written c', /(^| )k(?!h)/.test(title) ? title.replace(/(^| )k(?!h)/, '$1c') : null);
}

const same = (song: Song) => (r: SearchResult) =>
  r.kind === 'song' &&
  (r.song === song ||
    (fold(r.song.title) === fold(song.title) && r.song.raga?.groupKey === song.raga?.groupKey));

const main = buildMain(catalog);
const engines: [string, { search(q: string, limit?: number): SearchResult[] }][] = [
  ['main', main],
  ...variants.map((v): [string, { search(q: string, limit?: number): SearchResult[] }] => [
    v,
    buildWordIndex(catalog, variantOptions(v)),
  ]),
];

const byWay = new Map<
  string,
  Record<string, { top1: number; top3: number; in20: number; n: number }>
>();
for (const w of ways) {
  const row = byWay.get(w.way) ?? {};
  for (const [name, index] of engines) {
    const results = index.search(w.query, 20);
    const rank = results.findIndex(same(w.song)) + 1;
    const cell = (row[name] ??= { top1: 0, top3: 0, in20: 0, n: 0 });
    cell.n += 1;
    if (rank === 1) cell.top1 += 1;
    if (rank >= 1 && rank <= 3) cell.top3 += 1;
    if (rank >= 1) cell.in20 += 1;
  }
  byWay.set(w.way, row);
}

console.log(
  `${sample.length} songs; variants ${variants.join(', ')} (off = A, default = B, ck = C)`,
);
console.log(
  `| Typed | Queries | ${engines.map(([n]) => `${n}: first / top 3 / in 20`).join(' | ')} |`,
);
console.log(`| --- | --- | ${engines.map(() => '---').join(' | ')} |`);
for (const [way, row] of byWay) {
  const pct = (x: number, nn: number) => `${Math.round((100 * x) / nn)}%`;
  const cell = (name: string) => {
    const c = row[name]!;
    return `${pct(c.top1, c.n)} / ${pct(c.top3, c.n)} / ${pct(c.in20, c.n)}`;
  };
  console.log(`| ${way} | ${row.main!.n} | ${engines.map(([n]) => cell(n)).join(' | ')} |`);
}
