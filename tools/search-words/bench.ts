// Compares today's Item search (main, with T126's Raga filter) and the words prototype on the
// live snapshot: the examples of docs/design/search-words.md, the golden set, and the time of
// every keystroke as each query is typed letter by letter.
//   npx tsx tools/search-words/bench.ts [--examples] [--golden] [--timing] [--loose=off|ck|partial]

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fold } from '../../app/src/catalog/fold';
import type { Song } from '../../app/src/catalog/load';
import { buildIndex as buildMain } from '../../app/src/catalog/search';
import { loadCatalog } from './load';
import {
  buildWordIndex,
  DEFAULT_OPTIONS,
  looseKey,
  type Options,
  type SearchResult,
} from './words';

const args = new Set(process.argv.slice(2));
const all = ![...args].some((a) => ['--examples', '--golden', '--timing'].includes(a));
const option = (name: string) => [...args].find((a) => a.startsWith(`--${name}=`))?.split('=')[1];

const catalog = loadCatalog();
const variant = option('loose');
const options: Options =
  variant === 'off'
    ? { ...DEFAULT_OPTIONS, loose: false, cIsK: false }
    : variant === 'ck'
      ? { ...DEFAULT_OPTIONS, cIsK: true }
      : variant === 'partial'
        ? { ...DEFAULT_OPTIONS, partial: true }
        : DEFAULT_OPTIONS;

const time = <T>(f: () => T): [T, number] => {
  const t = performance.now();
  const r = f();
  return [r, performance.now() - t];
};

const [main, mainBuild] = time(() => buildMain(catalog));
const [words, wordsBuild] = time(() => buildWordIndex(catalog, options));
console.log(
  `catalog ${catalog.version}: ${catalog.songs.length} songs, ${catalog.ragas.length} ragas, ${catalog.composers.length} composers`,
);
console.log(
  `build ms: main ${mainBuild.toFixed(0)}, words ${wordsBuild.toFixed(0)}`,
  JSON.stringify(words.stats),
);
const heap = process.memoryUsage();
console.log(`heap used after both: ${(heap.heapUsed / 1e6).toFixed(0)} MB`);

type Index = { search(q: string, limit?: number): SearchResult[] };
const engines: [string, Index][] = [
  ['main', main as Index],
  ['words', words],
];

const label = (r: SearchResult) =>
  r.kind === 'song'
    ? `${r.song.title} · ${r.song.raga?.display ?? 'ragamalika'} · ${r.song.composer?.display ?? '?'}`
    : r.kind === 'raga'
      ? `Raga ${r.raga.display}`
      : `Composer ${r.composer.display}`;

// ---------------------------------------------------------------------------------------------
// Examples

type Want = (r: SearchResult) => boolean;
const song =
  (title: RegExp, raga?: string, composer?: RegExp): Want =>
  (r) =>
    r.kind === 'song' &&
    title.test(r.song.title) &&
    (!raga || r.song.raga?.display === raga) &&
    (!composer || composer.test(r.song.composer?.display ?? ''));
const raga =
  (display: string): Want =>
  (r) =>
    r.kind === 'raga' && r.raga.display === display;
const composer =
  (display: RegExp): Want =>
  (r) =>
    r.kind === 'composer' && display.test(r.composer.display);

export const EXAMPLES: [string, string, Want][] = [
  ['Maintainer', 'nera nammi kanada', song(/^Neranammiti$/, 'Kanada')],
  ['Maintainer', 'neera nammi kanada', song(/^Neranammiti$/, 'Kanada')],
  ['Maintainer', 'nera nammi canada', song(/^Neranammiti$/, 'Kanada')],
  ['Maintainer', 'kanada nera nammi', song(/^Neranammiti$/, 'Kanada')],
  ['Maintainer', 'poochi nera nammi kanada', song(/^Neranammiti$/, 'Kanada')],
  ['Maintainer', 'nera nammi kanada poochi', song(/^Neranammiti$/, 'Kanada')],
  ['joined', 'neranammiti', song(/^Neranammiti$/, 'Kanada')],
  ['joined', 'nidhichala sukhama', song(/^Nidhichala Sukhama/, 'Kalyani')],
  ['split', 'nidhi chala sukhama', song(/^Nidhichala Sukhama/, 'Kalyani')],
  ['split', 'vatapi ganapatim', song(/^Vatapi$/, 'Hamsadhvani')],
  ['split, sandhi', 'brochevaru evarura', song(/^Brochevarevarura/, 'Khamas')],
  ['order', 'ganapatim vatapi', song(/^Vatapi$/, 'Hamsadhvani')],
  ['order', 'mahanubhavulu endaro', song(/^Endaro Mahanubhavu/, 'Shri')],
  ['order', 'nera ninnu talli', song(/^Talli Ninnu Nera/, 'Kalyani')],
  ['spelling', 'sri subrahmanyaya namaste', song(/^Shri Subrahmanyaya/, 'Kambhoji')],
  ['spelling', 'meenakshi memudam', song(/^Minakshi Memudam/)],
  ['spelling', 'saravana bhava pasupatipriya', song(/^Sharavanabhava$/, 'Pashupatipriya')],
  ['spelling', 'kooteeswara', composer(/^Koteeswara/)],
  ['spelling', 'thiyagaraja', composer(/^Tyagaraja$/)],
  ['spelling', 'kamavardani', raga('Kamavardhani')],
  ['composer + raga', 'tyagaraja kanada', song(/./, 'Kanada', /^Tyagaraja$/)],
  ['composer + raga', 'thyagaraja kanada', song(/./, 'Kanada', /^Tyagaraja$/)],
  ['composer + raga', 'dikshitar hamsadhvani vatapi', song(/^Vatapi$/, 'Hamsadhvani')],
  ['composer + raga', 'shyama shastri kalyani talli', song(/^Talli Ninnu Nera/, 'Kalyani')],
  ['raga + title', 'kalyani nidhi chala', song(/^Nidhichala Sukhama/, 'Kalyani')],
  ['raga only', 'kanada', raga('Kanada')],
  ['raga only', 'kannada', raga('Kannada')],
  ['raga only', 'mohanam', raga('Mohana')],
  ['raga only', 'shankarabharanam', raga('Shankarabharana')],
  ['raga only', 'thodi', raga('Todi')],
  ['raga only', 'reetigowlai', raga('Ritigaula')],
  ['raga only', 'mayamalavagowlai', raga('Mayamalavagaula')],
  ['one letter', 'o rama', song(/^O Rama Ni/)],
  ['composer only', 'dikshitar', composer(/^Muthuswami Dikshitar$/)],
];

function rankOf(results: SearchResult[], want: Want): number {
  const i = results.findIndex(want);
  return i === -1 ? 0 : i + 1;
}

if (all || args.has('--examples')) {
  console.log('\n## Examples: rank of the intended entry (0 = not in the 20), and the count');
  const rows: string[] = [];
  for (const [kind, query, want] of EXAMPLES) {
    const cells = engines.map(([, index]) => {
      const r = index.search(query, 20);
      return `${rankOf(r, want) || '—'} (${r.length}${r.length === 20 ? '+' : ''})`;
    });
    const best = words.search(query, 3).map(label);
    rows.push(`| ${kind} | ${query} | ${cells.join(' | ')} | ${best.join(' / ')} |`);
  }
  console.log('| Kind | Typed | main | words | words top 3 |');
  console.log('| --- | --- | --- | --- | --- |');
  for (const row of rows) console.log(row);

  // Kanada and Kannada with a title word.
  for (const q of ['tyagaraja kanada', 'kanada tyagaraja', 'kannada', 'kanada']) {
    console.log(`\n${q}:`);
    for (const [name, index] of engines) {
      console.log(`  ${name}: ${index.search(q, 5).map(label).join(' | ')}`);
    }
  }
}

// ---------------------------------------------------------------------------------------------
// The golden set, its intended entries resolved from each case's hint

interface GoldenCase {
  query: string;
  hint: string;
}
const golden = JSON.parse(
  readFileSync(join(import.meta.dirname, '../golden-set/golden.json'), 'utf8'),
) as GoldenCase[];

const squash = (s: string) => looseKey(fold(s).replaceAll(' ', ''), DEFAULT_OPTIONS);
function intended(c: GoldenCase): Want | null {
  const raga = /^raga (\S+)/.exec(c.hint);
  if (raga) {
    const target = squash(raga[1]!);
    const found = catalog.ragas.filter((r) =>
      [r.display, ...r.aliases].some((n) => squash(n) === target),
    );
    return found.length ? (r) => r.kind === 'raga' && found.includes(r.raga) : null;
  }
  const [title, ragaName] = c.hint.split(' · ');
  const t = squash(title!.replace(/,.*$/, '').replace(/\(.*\)/, ''));
  const rg = squash(ragaName ?? '');
  const ok = (s: Song) =>
    [s.title, ...s.titleAliases, s.firstLine].some((n) => squash(n) === t) &&
    (!rg ||
      rg === 'ragamalika' ||
      [s.raga, ...s.ragamalika].some(
        (r) => r && [r.display, ...r.aliases].some((n) => squash(n) === rg),
      ));
  let found = catalog.songs.filter(ok);
  // The hint's Raga spelt past the fold: the title alone, if it names one song.
  if (!found.length) {
    const byTitle = catalog.songs.filter((s) =>
      [s.title, ...s.titleAliases, s.firstLine].some((n) => squash(n) === t),
    );
    if (byTitle.length === 1) found = byTitle;
  }
  return found.length ? (r) => r.kind === 'song' && found.includes(r.song) : null;
}

if (all || args.has('--golden')) {
  const cases = golden.map((c) => ({ ...c, want: intended(c) })).filter((c) => c.want);
  console.log(
    `\n## Golden set: ${cases.length} of ${golden.length} cases resolved from their hints`,
  );
  if (args.has('--unresolved'))
    console.log(
      'unresolved:',
      golden
        .filter((c) => !intended(c))
        .map((c) => c.hint)
        .join(' | '),
    );
  for (const [name, index] of engines) {
    let top1 = 0;
    let top3 = 0;
    const misses: string[] = [];
    for (const c of cases) {
      const r = rankOf(index.search(c.query, 20), c.want!);
      if (r === 1) top1 += 1;
      if (r >= 1 && r <= 3) top3 += 1;
      else misses.push(`${c.query} (${r || '—'})`);
    }
    console.log(
      `${name}: top 1 ${top1}, top 3 ${top3} of ${cases.length}. Outside the 3: ${misses.join(', ')}`,
    );
  }
}

// ---------------------------------------------------------------------------------------------
// Keystroke timing

if (all || args.has('--timing')) {
  const queries = [
    ...EXAMPLES.map(([, q]) => q),
    ...golden.map((c) => c.query),
    'a sarasija',
    'ka',
    'sri',
    'ra ga',
    'a b c d',
    'sri rama jaya rama raghu rama',
    'nagumomu ganaleni abheri tyagaraja adi',
  ];
  console.log(`\n## Keystrokes: ${queries.length} queries typed letter by letter`);
  for (const [name, build] of [
    ['main', () => buildMain(catalog) as Index],
    ['words', () => buildWordIndex(catalog, options) as Index],
  ] as [string, () => Index][]) {
    const index = build();
    // Warm up once, as a page would have.
    index.search('kalyani');
    index.search('');
    const times: { typed: string; ms: number }[] = [];
    const byQuery: { query: string; max: number }[] = [];
    for (const query of queries) {
      index.search('');
      let max = 0;
      for (let end = 1; end <= query.length; end += 1) {
        const typed = query.slice(0, end);
        const [, ms] = time(() => index.search(typed, 20));
        times.push({ typed, ms });
        max = Math.max(max, ms);
      }
      byQuery.push({ query, max });
    }
    const sorted = times.map((t) => t.ms).sort((a, b) => a - b);
    const at = (q: number) => sorted[Math.min(sorted.length - 1, Math.floor(q * sorted.length))]!;
    const slowest = [...times].sort((a, b) => b.ms - a.ms).slice(0, 6);
    console.log(
      `${name}: ${sorted.length} keystrokes, p50 ${at(0.5).toFixed(1)} ms, p95 ${at(0.95).toFixed(1)}, max ${sorted.at(-1)!.toFixed(1)}; slowest ${slowest.map((t) => `"${t.typed}" ${t.ms.toFixed(0)}`).join(', ')}`,
    );
    const ex = byQuery.filter(
      (b) => EXAMPLES.some(([, q]) => q === b.query) || b.query.length < 12,
    );
    console.log(
      `  worst keystroke per example: ${ex.map((b) => `${b.query} ${b.max.toFixed(0)}`).join('; ')}`,
    );
  }
}
