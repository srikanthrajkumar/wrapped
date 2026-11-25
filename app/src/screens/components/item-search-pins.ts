// The pins of Item search (docs/design/item-search-filter.md): a Raga and a Composer, each
// ticked or not, kept for one opening of the search.

import type { Composer, Raga } from '../../catalog/load';
import { MESSAGES } from '../messages';

/** A pinned Raga or Composer, ticked or not. */
export type Pin =
  { kind: 'raga'; raga: Raga; on: boolean } | { kind: 'composer'; composer: Composer; on: boolean };

/** One opening of the search's pins and what goes with them. */
export interface Narrowing {
  /** In the order picked, so a pin never moves when another arrives. */
  pins: Pin[];
  /**
   * A Raga or Composer was picked in this opening: the form chips and "? Don't know" step
   * aside until it closes. Opened from the title with the Item's Raga pinned, they stay.
   */
  picked: boolean;
  /** Said once to screen readers. */
  said: string;
}

export const plainSearch = (): Narrowing => ({ pins: [], picked: false, said: '' });

/** Opened with a Raga just saved, and a Composer picked before it, if any. */
export function narrowedTo(raga: Raga, composer?: Composer | null): Narrowing {
  return {
    pins: [
      ...(composer ? [{ kind: 'composer' as const, composer, on: true }] : []),
      { kind: 'raga' as const, raga, on: true },
    ],
    picked: true,
    said: MESSAGES.itemSearch.ragaSaved(raga.display),
  };
}

/** A Raga-only Item reopened from its title: its Raga pinned, the chips still there. */
export const reopenedWith = (raga: Raga): Narrowing => ({
  pins: [{ kind: 'raga', raga, on: true }],
  picked: false,
  said: '',
});

export const ticked = <K extends Pin['kind']>(narrowing: Narrowing, kind: K) =>
  narrowing.pins.find((pin): pin is Extract<Pin, { kind: K }> => pin.kind === kind && pin.on);

/** The Composer pinned and ticked, if any: it carries over to the Composition sheet. */
export const tickedComposer = (narrowing: Narrowing) => ticked(narrowing, 'composer')?.composer;

/** `pin` in place of the pin of its kind, or added after the others. */
export function withPin(pins: Pin[], pin: Pin): Pin[] {
  const at = pins.findIndex((p) => p.kind === pin.kind);
  return at === -1 ? [...pins, pin] : pins.map((p, i) => (i === at ? pin : p));
}

export const pinName = (pin: Pin) =>
  pin.kind === 'raga' ? pin.raga.display : pin.composer.display;
export const pinKey = (pin: Pin) => (pin.kind === 'raga' ? pin.raga.key : pin.composer.key);
