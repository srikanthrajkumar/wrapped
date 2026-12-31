// When each Composer lived (FR-033), from the table this project keeps in
// reference/composer-dates.json, by the catalog's own keys. An empty table is fine: the cards that
// need dates are then left out.

import table from '../reference/composer-dates.json';
import type { ComposerDates } from './figures-types';
import { foldName } from '../catalog/fold-name';

/** `as` names another entry for the same person, which holds the dates. */
type Entry = ComposerDates & { as?: string };

export interface ComposerTable {
  composers?: Record<string, Entry>;
  /** Composers the catalog doesn't have, by the names a rasika may type. */
  others?: (ComposerDates & { names: string[] })[];
}

export const COMPOSER_TABLE = table as ComposerTable;

/** The year they were born, or the first they wrote in; undefined with no dates to place them. */
export const firstYear = (dates: ComposerDates | null) => dates?.born ?? dates?.from;

const HOPS = 5;

/** Looks up one person: the key they count under, and their dates if known. */
export function composerLookup({ composers = {}, others = [] }: ComposerTable) {
  const byKey = new Map(Object.entries(composers));
  const byName = new Map(
    others.flatMap(({ names, ...dates }) => names.map((name) => [foldName(name), dates] as const)),
  );
  return (key: string | null, text: string): { key: string; dates: ComposerDates | null } => {
    if (key === null) {
      const name = foldName(text);
      return { key: `typed:${name}`, dates: byName.get(name) ?? null };
    }
    let person = key;
    let entry = byKey.get(person);
    for (let hop = 0; entry?.as !== undefined && hop < HOPS; hop += 1) {
      person = entry.as;
      entry = byKey.get(person);
    }
    return { key: person, dates: entry && entry.as === undefined ? entry : null };
  };
}
