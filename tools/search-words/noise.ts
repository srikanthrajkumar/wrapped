// What the looser options add: over every keystroke of the golden set and the examples, how
// often the best match differs between options A, B and C, and how many more results show.
import { readFileSync } from 'node:fs';
import { loadCatalog } from './load';
import { buildWordIndex, DEFAULT_OPTIONS, type SearchResult } from './words';
const c = loadCatalog();
const A = buildWordIndex(c, { ...DEFAULT_OPTIONS, loose: false });
const B = buildWordIndex(c);
const C = buildWordIndex(c, { ...DEFAULT_OPTIONS, cIsK: true });
const id = (r?: SearchResult) =>
  !r
    ? ''
    : r.kind === 'song'
      ? r.song.kritiId
      : r.kind === 'raga'
        ? `r:${r.raga.key}`
        : `c:${r.composer.key}`;
const qs = (
  JSON.parse(readFileSync('tools/golden-set/golden.json', 'utf8')) as { query: string }[]
).map((x) => x.query);
let notSuperset = 0;
const missing: string[] = [];
let n = 0,
  ab = 0,
  bc = 0,
  emptyA = 0,
  emptyB = 0,
  emptyC = 0;
const counts = { A: 0, B: 0, C: 0 };
const examplesAB: string[] = [],
  examplesBC: string[] = [];
for (const q of qs)
  for (let i = 2; i <= q.length; i++) {
    const t = q.slice(0, i);
    const a = A.search(t, 20),
      b = B.search(t, 20),
      cc = C.search(t, 20);
    n++;
    // Every entry A finds, B finds (on all results, not just the 20 shown).
    const bAll = new Set(B.search(t, 100000).map(id));
    const lost = A.search(t, 100000).filter((r) => !bAll.has(id(r)));
    if (lost.length) {
      notSuperset++;
      if (missing.length < 8) missing.push(`${t}: ${lost.slice(0, 3).map(id).join(',')}`);
    }
    counts.A += a.length;
    counts.B += b.length;
    counts.C += cc.length;
    if (!a.length) emptyA++;
    if (!b.length) emptyB++;
    if (!cc.length) emptyC++;
    if (id(a[0]) !== id(b[0])) {
      ab++;
      if (examplesAB.length < 8) examplesAB.push(`${t}: ${id(a[0])} → ${id(b[0])}`);
    }
    if (id(b[0]) !== id(cc[0])) {
      bc++;
      if (examplesBC.length < 8) examplesBC.push(`${t}: ${id(b[0])} → ${id(cc[0])}`);
    }
  }
console.log(`${n} keystrokes (golden set, from two letters)`);
console.log(
  `best match differs A→B on ${ab} (${((100 * ab) / n).toFixed(1)}%), B→C on ${bc} (${((100 * bc) / n).toFixed(1)}%)`,
);
console.log(
  `mean results shown (of 20): A ${(counts.A / n).toFixed(1)}, B ${(counts.B / n).toFixed(1)}, C ${(counts.C / n).toFixed(1)}`,
);
console.log(`no result: A ${emptyA}, B ${emptyB}, C ${emptyC}`);
console.log('A→B:', examplesAB.join('; '));
console.log('B→C:', examplesBC.join('; '));
console.log(`A finds something B doesn't on ${notSuperset} keystrokes`, missing.join('; '));
