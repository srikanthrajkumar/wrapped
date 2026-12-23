// Forms found by their word (docs/design/search-words.md §1): "thillana behag" and the like,
// today against the word index, and under T126's Raga filter.
import { loadCatalog } from './load';
import { buildIndex as buildMain } from '../../app/src/catalog/search';
import { buildWordIndex, FORM_WORDS } from './words';
const c = loadCatalog();
const main = buildMain(c),
  words = buildWordIndex(c);
type R = { kind: string; song?: { kritiId: string; form: string | null; title: string } };
const raga = (name: string) => c.ragas.find((r) => r.display === name)!;
const composer = (re: RegExp) => c.composers.find((k) => re.test(k.display))!;
const want = (form: string, f: (s: (typeof c.songs)[number]) => boolean) =>
  new Set(c.songs.filter((s) => s.form === form && f(s)).map((s) => s.kritiId));
const cases: [string, Set<string>, object?][] = [
  ['thillana behag', want('tillana', (s) => s.raga?.display === 'Behag')],
  ['tillana behag', want('tillana', (s) => s.raga?.display === 'Behag')],
  ['behag thillana', want('tillana', (s) => s.raga?.display === 'Behag')],
  ['thillana lalgudi', want('tillana', (s) => /laalgu/i.test(s.composer?.display ?? ''))],
  ['lalgudi thillana', want('tillana', (s) => /laalgu/i.test(s.composer?.display ?? ''))],
  ['varnam bhairavi', want('varnam', (s) => s.raga?.display === 'Bhairavi')],
  ['javali khamas', want('javali', (s) => s.raga?.display === 'Khamas')],
  ['padam kshetrayya', want('padam', (s) => /kshetr/i.test(s.composer?.display ?? ''))],
  ['geetham malahari', want('geetam', (s) => s.raga?.display === 'Malahari')],
  ['swarajathi bhairavi', want('svarajati', (s) => s.raga?.display === 'Bhairavi')],
];
const LIMIT = 50;
for (const [q, target] of cases) {
  const cols = [main, words].map((x) => {
    const r = x.search(q, LIMIT) as R[];
    const hits = r.filter((e) => e.kind === 'song' && target.has(e.song!.kritiId)).length;
    // The first rows: how many of the first `target.size` are the targets.
    const top = r
      .slice(0, target.size)
      .filter((e) => e.kind === 'song' && target.has(e.song!.kritiId)).length;
    return `${hits} found, ${top} in the first ${target.size}`;
  });
  console.log(`| ${q} | ${target.size} | ${cols.join(' | ')} |`);
}
console.log(
  'viriboni first?',
  (words.search('varnam bhairavi', 5) as R[]).map((r) => r.song?.title).join(' / '),
);
console.log(
  'thillana lalgudi top 5:',
  (words.search('thillana lalgudi', 5) as R[]).map((r) => r.song?.title).join(' / '),
);
// Under T126: Behag pinned, "thil" typed.
const behag = raga('Behag');
for (const q of ['t', 'th', 'thi', 'thil', 'thillana']) {
  const r = words.search(q, 50, { raga: behag.key }) as R[];
  const songs = r.filter((e) => e.kind === 'song');
  const till = songs.filter((e) => e.song!.form === 'tillana').length;
  console.log(
    `Behag pinned, "${q}": ${songs.length} songs, ${till} thillanas, other rows ${r.length - songs.length}; first: ${songs
      .slice(0, 3)
      .map((e) => e.song!.title)
      .join(' / ')}`,
  );
}
const lal = composer(/laalgu/i);
console.log(
  'Lalgudi pinned + "thil":',
  (words.search('thil', 50, { composer: lal.key }) as R[]).filter((e) => e.kind === 'song').length,
);
console.log('FORM_WORDS', [...FORM_WORDS].join(', '));
