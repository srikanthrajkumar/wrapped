// Which Ragas an Item counts as heard, and what each is called (the Maintainer, 29 Dec 2026: "A,
// whole songs only"). The Concert summary and Recap both count with this, so they can't disagree.
// Which entries are Ragas, and their names, are the catalog's to say (the logger decides).

import type { DetailValue, Item } from '../model';
import { foldName } from '../recap/names';
import { isRtp } from '../store/rules';
import type { Catalog } from './load';

/** The catalog has entries that only say a value is unknown ("Unknown (Traditional)"), and so may
 * what is typed. */
export const saysUnknown = (name: string) => /^(unknown\b|\?*$)/i.test(name.trim());

export const isNamed = ({ state, text }: DetailValue) =>
  state !== 'unknown' && state !== 'na' && !saysUnknown(text);

/**
 * What a Raga logged goes by, Linked ragas alike: its group's key, or `typed:` and its folded name.
 * Null when it names none: Unknown, Not applicable, or "Ragamalika", which says there were several,
 * not which.
 */
export function ragaKey(value: DetailValue, catalog: Catalog | null | undefined): string | null {
  if (!isNamed(value)) return null;
  if (value.key === null) {
    const name = foldName(value.text);
    return name === '' || name === 'ragamalika' ? null : `typed:${name}`;
  }
  const key = catalog?.ragaByKey.get(value.key)?.groupKey ?? value.key;
  return value.key === 'rAgamAlikA' || saysUnknown(key) ? null : key;
}

export interface HeardRaga {
  key: string;
  /**
   * What it was logged as: one name, or both of a Linked pair. Each is spelt as the catalog in use
   * has it, whatever it said when logged, or as typed. `id` tells a pair's two names apart.
   */
  names: { id: string; name: string }[];
}

/**
 * The Ragas an Item counts for. An Item in one Raga counts it, and an RTP counts each of its own.
 * Any other Item that lists several (a ragamalika, a viruttam) counts none of them, an Unknown one
 * among them included. Two Linked ragas are one. The Manodharma parts' Ragas never count.
 */
export function heardRagas(
  item: Pick<Item, 'form' | 'ragas'>,
  catalog: Catalog | null | undefined,
): HeardRaga[] {
  const listed = new Map<string, HeardRaga | null>();
  for (const value of item.ragas) {
    if (value.state === 'na') continue;
    const key = ragaKey(value, catalog);
    const entry = value.key === null ? undefined : catalog?.ragaByKey.get(value.key);
    // Two Ragas in one name, or something that is no Raga, where the catalog says so.
    const isRaga = key !== null && (entry?.kind ?? 'raga') === 'raga';
    const before = listed.get(key ?? 'unnamed');
    if (!isRaga) {
      if (!before) listed.set(key ?? 'unnamed', null);
      continue;
    }
    const name = entry?.display ?? value.text.trim();
    const id = value.key ?? name;
    if (!before) listed.set(key, { key, names: [{ id, name }] });
    else if (before.names.every((one) => one.id !== id)) before.names.push({ id, name });
  }
  if (listed.size > 1 && !isRtp(item)) return [];
  return [...listed.values()].filter((raga) => raga !== null);
}
