// What Recap reads of the log: the Events heard, each with its songs, who was on stage and where, merged
// Artists and Sabhas followed to the one that survived. It only reads.

import type { Colour, Event, Item } from '../model';
import { db as defaultDb, type WrappedDB } from '../store/db';
import { entryResolver } from '../store/queries';
import { countsInRecap } from './kinds';

/** An Artist seen at an Event, once however many Roles they had. */
export interface Seen {
  id: string;
  name: string;
  /** The main colour they wore; null when not logged or Unknown. */
  colour: Colour | null;
}

export interface HeardEvent {
  event: Event;
  items: Item[];
  artists: Seen[];
  sabha: { id: string; name: string } | null;
}

/** By day, then start time, one with no time after those with one; then as they were added. */
const inOrder = (a: Event, b: Event) =>
  a.date.localeCompare(b.date) ||
  (a.startTime ?? '99').localeCompare(b.startTime ?? '99') ||
  a.createdAt.localeCompare(b.createdAt) ||
  a.id.localeCompare(b.id);

function grouped<T extends { eventId: string; deletedAt: string | null; position: number }>(
  rows: T[],
): Map<string, T[]> {
  const byEvent = new Map<string, T[]>();
  for (const row of rows) {
    if (row.deletedAt !== null) continue;
    const list = byEvent.get(row.eventId);
    if (list) list.push(row);
    else byEvent.set(row.eventId, [row]);
  }
  for (const list of byEvent.values()) list.sort((a, b) => a.position - b.position);
  return byEvent;
}

/**
 * Every Concert, Dance and Harikatha heard, in the order heard. Heard as the Diary has it
 * (screens/timeline.ts): Attended, or holding an Item whatever its status. Lecdems don't count, nor
 * anything in them. Each member of a Group has their own Appearance, so counts as themselves.
 */
export async function readLog(db: WrappedDB = defaultDb): Promise<HeardEvent[]> {
  const [events, items, appearances, artists, sabhas] = await Promise.all([
    db.events.toArray(),
    db.items.toArray(),
    db.appearances.toArray(),
    entryResolver('artist', db),
    entryResolver('sabha', db),
  ]);
  const itemsOf = grouped(items);
  const stageOf = grouped(appearances);
  return events
    .filter(
      (event) =>
        event.deletedAt === null &&
        countsInRecap(event) &&
        (event.status === 'attended' || itemsOf.has(event.id)),
    )
    .sort(inOrder)
    .map((event) => {
      const seen = new Map<string, Seen>();
      for (const { artistId, colourPrimary } of stageOf.get(event.id) ?? []) {
        const artist = artists(artistId);
        if (!artist) continue;
        const colour = colourPrimary === 'unknown' ? null : colourPrimary;
        const before = seen.get(artist.id);
        if (before) before.colour ??= colour;
        else seen.set(artist.id, { id: artist.id, name: artist.name, colour });
      }
      const sabha = event.sabhaId === null ? undefined : sabhas(event.sabhaId);
      return {
        event,
        items: itemsOf.get(event.id) ?? [],
        artists: [...seen.values()],
        sabha: sabha ? { id: sabha.id, name: sabha.name } : null,
      };
    });
}
