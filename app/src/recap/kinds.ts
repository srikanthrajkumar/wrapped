// The kinds of Event Recap counts, and what a card calls them (the Maintainer, 26 Dec 2026: "Count
// all three"). Lecdems count nowhere. The Diary's card needs this at once, so it stands apart from
// the rest of Recap, which is in the second download.

import type { EventKind } from '../model';

const COUNTED = ['concert', 'dance', 'harikatha'] as const satisfies readonly EventKind[];
type Counted = (typeof COUNTED)[number];

/** How many of each kind were heard. */
export type Heard = Record<Counted, number>;

const isCounted = (kind: EventKind): kind is Counted =>
  (COUNTED as readonly string[]).includes(kind);

/** Whether Recap counts an Event of this kind, and what is in it. */
export const countsInRecap = (event: { kind: EventKind }) => isCounted(event.kind);

export function heardOf(events: readonly { kind: EventKind }[]): Heard {
  const heard: Heard = { concert: 0, dance: 0, harikatha: 0 };
  for (const { kind } of events) if (isCounted(kind)) heard[kind] += 1;
  return heard;
}

export const howMany = (heard: Heard) => COUNTED.reduce((sum, kind) => sum + heard[kind], 0);

/** What to call them: a season of one kind by its name, "concert"; a mixed one "event". */
export function wordFor(heard: Heard): string {
  const there = COUNTED.filter((kind) => heard[kind] > 0);
  return there.length === 1 ? there[0]! : 'event';
}
