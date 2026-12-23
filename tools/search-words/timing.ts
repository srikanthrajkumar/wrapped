// Keystroke timing, fair under a loaded machine: each engine is built three times, every query
// is typed letter by letter on each copy in turn (engines interleaved, so they share the load),
// and each keystroke keeps the least of its three times.
//   npx tsx tools/search-words/timing.ts [--json=out.json]

import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { buildIndex as buildMain } from '../../app/src/catalog/search';
import { loadCatalog } from './load';
import { buildWordIndex, type SearchResult, DEFAULT_OPTIONS } from './words';

type Index = { search(q: string, limit?: number, filter?: object): SearchResult[] };
const catalog = loadCatalog();
const golden = (
  JSON.parse(readFileSync(join(import.meta.dirname, '../golden-set/golden.json'), 'utf8')) as {
    query: string;
  }[]
).map((c) => c.query);

const examples = [
  'nera nammi kanada',
  'neera nammi kanada',
  'nera nammi canada',
  'kanada nera nammi',
  'poochi nera nammi kanada',
  'nera nammi kanada poochi',
  'neranammiti',
  'nidhi chala sukhama',
  'vatapi ganapatim',
  'ganapatim vatapi',
  'brochevaru evarura',
  'mahanubhavulu endaro',
  'nera ninnu talli',
  'sri subrahmanyaya namaste',
  'meenakshi memudam',
  'saravana bhava pasupatipriya',
  'kooteeswara',
  'thiyagaraja',
  'kamavardani',
  'tyagaraja kanada',
  'thyagaraja kanada',
  'dikshitar hamsadhvani vatapi',
  'shyama shastri kalyani talli',
  'kalyani nidhi chala',
  'kanada',
  'kannada',
  'mohanam',
  'shankarabharanam',
  'thodi',
  'dikshitar',
  'reetigowlai',
  'mayamalavagowlai',
  'o rama',
];
const stress = [
  'a sarasija',
  'sarasija a',
  'a b c d',
  'ra ga',
  'sri',
  'sri rama jaya rama raghu rama',
  'nagumomu ganaleni abheri tyagaraja adi',
  'enduku peddala venkatesa',
];
const queries = [...examples, ...golden, ...stress];

const RUNS = 3;
// --options times the three spelling options of §7 against each other instead.
const engines: [string, () => Index][] = process.argv.includes('--options')
  ? [
      ['A', () => buildWordIndex(catalog, { ...DEFAULT_OPTIONS, loose: false }) as Index],
      ['B', () => buildWordIndex(catalog) as Index],
      ['C', () => buildWordIndex(catalog, { ...DEFAULT_OPTIONS, cIsK: true }) as Index],
    ]
  : [
      ['main', () => buildMain(catalog) as Index],
      ['words', () => buildWordIndex(catalog) as Index],
    ];
const builds: Record<string, number[]> = {};
const copies = engines.map(([name, build]) =>
  Array.from({ length: RUNS }, () => {
    const t = performance.now();
    const index = build();
    (builds[name] ??= []).push(performance.now() - t);
    index.search('kalyani');
    index.search('');
    return index;
  }),
);

// best[engine][query][keystroke]
const best = engines.map(() => queries.map((q) => new Array<number>(q.length).fill(Infinity)));
for (let qi = 0; qi < queries.length; qi += 1) {
  const query = queries[qi]!;
  for (let run = 0; run < RUNS; run += 1) {
    engines.forEach((_, ei) => {
      const index = copies[ei]![run]!;
      index.search('');
      for (let end = 1; end <= query.length; end += 1) {
        const t = performance.now();
        index.search(query.slice(0, end), 20);
        const ms = performance.now() - t;
        if (ms < best[ei]![qi]![end - 1]!) best[ei]![qi]![end - 1] = ms;
      }
    });
  }
}

const stat = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b);
  const at = (q: number) => s[Math.min(s.length - 1, Math.floor(q * s.length))]!;
  return { n: s.length, p50: at(0.5), p95: at(0.95), p99: at(0.99), max: s.at(-1)! };
};
const report: Record<string, unknown> = {};
engines.forEach(([name], ei) => {
  const all = best[ei]!.flat();
  const goldenOnly = best[ei]!.slice(examples.length, examples.length + golden.length).flat();
  const oneLetter = best[ei]!.map((ks) => ks[0]!);
  const twoLetters = best[ei]!.filter((ks) => ks.length > 1).map((ks) => ks[1]!);
  const perQueryMax = queries.map((q, qi) => ({ q, max: Math.max(...best[ei]![qi]!) }));
  const slowest = queries
    .flatMap((q, qi) => best[ei]![qi]!.map((ms, k) => ({ typed: q.slice(0, k + 1), ms })))
    .sort((a, b) => b.ms - a.ms)
    .slice(0, 8);
  const r = {
    buildMs: Math.min(...builds[name]!),
    all: stat(all),
    golden: stat(goldenOnly),
    oneLetter: stat(oneLetter),
    secondLetter: stat(twoLetters),
    examplesWorst: perQueryMax.slice(0, examples.length),
    stressWorst: perQueryMax.slice(examples.length + golden.length),
    slowest,
  };
  report[name] = r;
  const f = (s: ReturnType<typeof stat>) =>
    `p50 ${s.p50.toFixed(1)} p95 ${s.p95.toFixed(1)} p99 ${s.p99.toFixed(1)} max ${s.max.toFixed(1)}`;
  console.log(`\n${name}: build ${r.buildMs.toFixed(0)} ms (least of ${RUNS})`);
  console.log(`  all ${r.all.n} keystrokes: ${f(r.all)}`);
  console.log(
    `  golden: ${f(r.golden)}; first letter: ${f(r.oneLetter)}; second letter: ${f(r.secondLetter)}`,
  );
  console.log(`  slowest: ${slowest.map((s) => `"${s.typed}" ${s.ms.toFixed(0)}`).join(', ')}`);
  console.log(
    `  examples, worst keystroke: ${r.examplesWorst.map((x) => `${x.q} ${x.max.toFixed(0)}`).join('; ')}`,
  );
  console.log(
    `  stress, worst keystroke: ${r.stressWorst.map((x) => `${x.q} ${x.max.toFixed(0)}`).join('; ')}`,
  );
});
const out = process.argv.find((a) => a.startsWith('--json='))?.slice(7);
if (out) writeFileSync(out, JSON.stringify(report, null, 2));
