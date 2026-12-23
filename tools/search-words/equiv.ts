// Checks that typing letter by letter (caches, narrowing, the few-entries path) gives exactly
// what a fresh index gives for the same text, as app/tests/catalog/search.test.ts checks today.
import { readFileSync } from 'node:fs';
import { loadCatalog } from './load';
import { buildWordIndex, type SearchResult } from './words';
const c = loadCatalog();
const typed = buildWordIndex(c);
const fresh = buildWordIndex(c);
const id = (r: SearchResult) =>
  r.kind === 'song'
    ? r.song.kritiId
    : r.kind === 'raga'
      ? `r:${r.raga.key}`
      : `c:${r.composer.key}`;
const golden = (
  JSON.parse(readFileSync('tools/golden-set/golden.json', 'utf8')) as { query: string }[]
).map((x) => x.query);
const sessions = [
  'nera nammi kanada poochi',
  'neera nammi canada',
  'tyagaraja kanada sukhi',
  'a sarasija',
  'sarasija a',
  'kamakshi kamakshi',
  'meenakshi me mudam dehi',
  'talli ninnu nera',
  'kalyani nidhi chala',
  'dikshitar hamsadhvani vatapi',
  'brochevaru evarura',
  ...golden.slice(0, 40),
];
let n = 0,
  bad = 0;
for (const s of sessions) {
  const ks = [...s].map((_, i) => s.slice(0, i + 1));
  ks.push(...ks.slice(0, -1).reverse());
  for (const q of ks) {
    const a = typed.search(q, 50).map(id).join(',');
    fresh.reset();
    const b = fresh.search(q, 50).map(id).join(',');
    n++;
    if (a !== b) {
      bad++;
      const A = a.split(','),
        B = b.split(',');
      const i = A.findIndex((x, k) => x !== B[k]);
      if (bad < 8)
        console.log(
          'DIFF',
          JSON.stringify(q),
          'at',
          i,
          'of',
          A.length,
          B.length,
          A.slice(i, i + 3),
          B.slice(i, i + 3),
        );
      if (bad === 1) {
        const show = (x: ReturnType<typeof typed.explain>) =>
          x.slice(i - 1, i + 4).map((r) => `${id(r.result)} ${r.score}`);
        console.log(' typed', show(typed.explain(q, 60)));
        fresh.reset();
        console.log(' fresh', show(fresh.explain(q, 60)));
      }
    }
  }
}
// Histories that warm a later word first, and edits in the middle of a query.
const jumps = [
  'kanada',
  'nera nammi kanada',
  'tyagaraja',
  'todi adi tyagaraja',
  'adi',
  'kanada adi',
  'nera nami kanada',
  'nera nammi kanada',
  'poochi nera nammi kanada',
  'kanada poochi nera nammi',
  'e sarasija',
  'o rama',
  'rama rama',
  'rama rama rama',
  'sri rama jaya rama raghu rama',
  'sri rama',
  'ksheera sagara',
  'ksheerasagara',
  'sivan',
  'papanasam sivan',
];
for (const q of jumps) {
  const a = typed.search(q, 50).map(id).join(',');
  fresh.reset();
  const b = fresh.search(q, 50).map(id).join(',');
  n++;
  if (a !== b) {
    bad++;
    console.log('DIFF (jump)', q);
  }
}
console.log(`${n} keystrokes, ${bad} differ`);
