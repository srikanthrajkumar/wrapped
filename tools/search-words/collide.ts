// Ragas (different Linked groups) whose names meet under the usual fold, and under the loose one.
import { loadCatalog } from './load';
import { fold } from '../../app/src/catalog/fold';
import { looseKey, typedKey, DEFAULT_OPTIONS } from './words';
const c = loadCatalog();
const songs = new Map<string, number>();
for (const s of c.songs)
  for (const r of [s.raga, ...s.ragamalika]) if (r) songs.set(r.key, (songs.get(r.key) ?? 0) + 1);
for (const [name, key] of [
  ['typed', (s: string) => typedKey(s).replaceAll(' ', '')],
  ['usual', (s: string) => fold(s).replaceAll(' ', '')],
  ['loose', (s: string) => looseKey(fold(s).replaceAll(' ', ''), DEFAULT_OPTIONS)],
  [
    'loose no c/k',
    (s: string) => looseKey(fold(s).replaceAll(' ', ''), { ...DEFAULT_OPTIONS, cIsK: false }),
  ],
] as const) {
  const by = new Map<string, Set<string>>();
  for (const r of c.ragas)
    for (const n of [r.display, ...r.aliases]) {
      const k = key(n);
      if (!by.has(k)) by.set(k, new Set());
      by.get(k)!.add(r.groupKey);
    }
  const clashes = [...by].filter(([, g]) => g.size > 1);
  const big = clashes.filter(
    ([, g]) => [...g].filter((k) => (songs.get(k) ?? 0) >= 20).length >= 2,
  );
  console.log(
    `${name}: ${clashes.length} spellings shared by ragas of different groups; between two ragas of 20+ songs: ${big.length}`,
  );
  console.log(
    '   ',
    big
      .slice(0, 25)
      .map(([k, g]) => `${k}=${[...g].map((x) => c.ragaByKey.get(x)?.display).join('/')}`)
      .join(', '),
  );
}
