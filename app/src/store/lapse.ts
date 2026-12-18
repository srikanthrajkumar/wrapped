// The lapse (ADR 0010, amended 2026-12-18; docs/design/did-you-go.md). A Shortlisted Event
// (stored `planned`) whose time passed with nothing logged has lapsed: three hours after its
// start, when it stops being Now, or at the end of its day when it has no start time. It is
// shown nowhere but the hub's question, "Did you attend?", which asks about it on its own:
// ticked, it becomes Attended; let go ("Neither", "I didn't attend"), Missed. One that holds an
// Item reads as Heard and is never asked about; a cancelled one is not asked about either.
//
// The app never changes a status by itself (Codex's review of the data change, 2026-11-11), and
// never infers one from times (the Maintainer, 2026-12-18): "If we are at one kutcheri at
// 1:00pm, and we go to another one that started at the same time, I therefore don't think we
// should automatically infer based on time." Every write here is the rasika's own answer about
// that one concert. A phone that only opens the hub queues nothing, so a phone that is not the
// writer, one whose clock has jumped, or one still waiting on a pull never invents an edit. A
// Missed Event is kept, in Export and sync, and shown and counted nowhere.

import type { Event } from '../model';
import { db as defaultDb, type WrappedDB } from './db';
import { eventStart, windowEnd } from './logging-note';
import { getLive, save, type WriteOptions } from './mutate';
import {
  dropReceipt,
  peekReceipt,
  writeReceipt,
  type Answered,
  type DeletionReceipt,
} from './receipts';
import { HAS_ITEMS, RuleError } from './rules';

/** Concerts starting within this long of each other are one slot (SF-D33): shown side by side. */
export const SLOT_MS = 30 * 60 * 1000;

/**
 * A Shortlisted concert lapses this long after its start, the moment it stops being Now
 * (decision 2, 2026-12-18). Its logging window still runs to four hours (`windowEnd`).
 */
export const LAPSE_AFTER_MS = 3 * 60 * 60 * 1000;

type Timed = Pick<Event, 'date' | 'startTime'>;

/** When a Shortlisted Event lapses: three hours after its start, or the end of an untimed day. */
export function lapsesAt(event: Timed): Date {
  const start = eventStart(event);
  return start ? new Date(start.getTime() + LAPSE_AFTER_MS) : windowEnd(event);
}

/** Whether a Shortlisted Event's time has passed with nothing logged. */
export function hasLapsed(event: Pick<Event, 'status'> & Timed, now: Date): boolean {
  return event.status === 'planned' && now.getTime() > lapsesAt(event).getTime();
}

/**
 * Two concerts in one slot: the same day, both timed, starting within 30 minutes of each other.
 * It only puts them side by side; it never says anything about one from the other.
 */
export function sameSlot(a: Timed, b: Timed): boolean {
  const [start, other] = [eventStart(a), eventStart(b)];
  return (
    a.date === b.date &&
    !!start &&
    !!other &&
    Math.abs(start.getTime() - other.getTime()) <= SLOT_MS
  );
}

/**
 * What becomes of a lapsed Event, from its own facts alone: `attended` if it holds an Item,
 * however it came to (never Missed); `not-asked` if it was cancelled, which is never written
 * Missed for it (decision 6); else `ask`.
 */
export function lapseVerdict(facts: {
  items: number;
  cancelled: boolean;
}): 'attended' | 'not-asked' | 'ask' {
  if (facts.items > 0) return 'attended';
  if (facts.cancelled) return 'not-asked';
  return 'ask';
}

const heard = (event: Event): Event => ({
  ...event,
  status: 'attended',
  touched: true,
  scheduleChanged: false,
});

const before = (event: Event): Answered['changed'][number]['before'] => ({
  status: event.status,
  touched: event.touched,
  scheduleChanged: event.scheduleChanged,
});

const liveItemCount = (db: WrappedDB, eventId: string) =>
  db.items
    .where('eventId')
    .equals(eventId)
    .filter((item) => item.deletedAt === null)
    .count();

/**
 * The rasika says they were at a lapsed concert: it is Heard, Items optional. Their word wins
 * over a Missed set meanwhile, on this phone or another; an Event already Attended is left as
 * it is.
 */
export async function wasThere(id: string, { db = defaultDb }: WriteOptions = {}): Promise<Event> {
  return db.transaction('rw', [db.events, db.outbox], async () => {
    const event = await getLive('events', id, { db });
    return event.status === 'attended' ? event : save('events', heard(event), { db });
  });
}

/**
 * The rasika lets one lapsed concert go: it becomes Missed, unless it gained an Item meanwhile,
 * when it is Heard. One no longer Shortlisted is left as it is.
 */
export async function letGo(id: string, { db = defaultDb }: WriteOptions = {}): Promise<Event> {
  return db.transaction('rw', [db.events, db.items, db.outbox], async () => {
    const event = await getLive('events', id, { db });
    if (event.status !== 'planned') return event;
    const next: Event =
      (await liveItemCount(db, id)) > 0 ? heard(event) : { ...event, status: 'missed' };
    return save('events', next, { db });
  });
}

/** An answer as saved: the Events as they are now, and the receipt its Undo bar offers. */
export interface Answer {
  events: Event[];
  /** Null when the answer changed nothing, so there is nothing to undo. */
  receipt: DeletionReceipt | null;
}

/**
 * The tick on "Did you attend?": this one concert is Heard (`wasThere`), and nothing else is
 * touched, another at the same time included. Its receipt, written in the same transaction,
 * lets the bar put it back. `label` is who the bar names.
 */
export async function answerAttended(
  id: string,
  label: string,
  { db = defaultDb }: WriteOptions = {},
): Promise<{ event: Event; receipt: DeletionReceipt | null }> {
  return db.transaction('rw', [db.events, db.outbox, db.meta], async () => {
    const event = await getLive('events', id, { db });
    if (event.status === 'attended') return { event, receipt: null };
    const saved = await save('events', heard(event), { db });
    const receipt = await writeReceipt(db, {
      kind: 'answer',
      eventId: id,
      position: null,
      records: [{ table: 'events', id, deletedAt: null }],
      answer: {
        status: 'attended',
        label,
        changed: [{ id, before: before(event), after: saved.updatedAt }],
      },
    });
    return { event: saved, receipt };
  });
}

/**
 * "Neither", "None of these" or "I didn't attend": each concert still on the card is let go
 * (`letGo`), and only those. One that gained an Item meanwhile is Heard instead, and one no
 * longer Shortlisted is left as it is; the receipt names only those it made Missed.
 */
export async function answerMissed(
  ids: readonly string[],
  label: string,
  { db = defaultDb }: WriteOptions = {},
): Promise<Answer> {
  return db.transaction('rw', [db.events, db.items, db.outbox, db.meta], async () => {
    const events: Event[] = [];
    const changed: Answered['changed'] = [];
    for (const id of ids) {
      const event = await getLive('events', id, { db });
      const next = await letGo(id, { db });
      events.push(next);
      if (event.status === 'planned' && next.status === 'missed') {
        changed.push({ id, before: before(event), after: next.updatedAt });
      }
    }
    if (changed.length === 0) return { events, receipt: null };
    const receipt = await writeReceipt(db, {
      kind: 'answer',
      eventId: changed[0]!.id,
      position: null,
      records: changed.map((one) => ({ table: 'events' as const, id: one.id, deletedAt: null })),
      answer: { status: 'missed', label, changed },
    });
    return { events, receipt };
  });
}

/**
 * Undo an answer from its receipt, in one transaction: each concert it changed that is still
 * exactly as the answer left it (its `updatedAt` unchanged) goes back to Shortlisted, with its
 * own fields as they were. One changed since in any way (answered again, edited, deleted, or
 * pulled from another phone) is left alone, and the rest are still put back. A tick is undone
 * only while the concert holds no Item: else it refuses (HAS_ITEMS), changes nothing, and the
 * receipt is kept. Returns the Events put back; a used receipt puts back none.
 */
export async function undoAnswer(
  receiptId: string,
  { db = defaultDb }: WriteOptions = {},
): Promise<Event[]> {
  return db.transaction('rw', [db.events, db.items, db.outbox, db.meta], async () => {
    // Checked concert by concert below, not as a whole: one deleted since never keeps the rest
    // from coming back (Codex's review, 2026-12-18).
    const receipt = await peekReceipt(db, receiptId);
    const answer = receipt?.kind === 'answer' ? receipt.answer : undefined;
    if (!answer) return [];
    await dropReceipt(receiptId, db);
    const back: Event[] = [];
    for (const { id, before: was, after } of answer.changed) {
      const event = await db.events.get(id);
      const asLeft =
        event &&
        event.deletedAt === null &&
        event.status === answer.status &&
        event.updatedAt === after;
      if (!asLeft) continue;
      // A log is never hidden: thrown inside the transaction, the receipt is kept.
      if ((await liveItemCount(db, id)) > 0) throw new RuleError([HAS_ITEMS]);
      back.push(await save('events', { ...event, ...was }, { db }));
    }
    return back;
  });
}

/**
 * Settle the lapsed Events as the rasika answers: one holding an Item becomes Attended, an
 * ordinary status save with its outbox entry (a build before ADR 0010 could leave it
 * Shortlisted). Nothing else is written: a cancelled one, or one in the slot of a concert heard,
 * stays Shortlisted (2026-12-18). Returns the ids to ask about. Run again, it writes nothing more.
 */
export async function settleLapsed({
  db = defaultDb,
  now = new Date(),
}: WriteOptions & { now?: Date } = {}): Promise<string[]> {
  return db.transaction('rw', [db.events, db.items, db.schedule, db.outbox], async () => {
    const events = (await db.events.toArray()).filter((event) => event.deletedAt === null);
    const ask: string[] = [];
    for (const event of events.filter((one) => hasLapsed(one, now))) {
      const entry = event.scheduleEntryId ? await db.schedule.get(event.scheduleEntryId) : null;
      const verdict = lapseVerdict({
        items: await liveItemCount(db, event.id),
        cancelled: event.cancelled || entry?.cancelled === true,
      });
      if (verdict === 'attended') await save('events', heard(event), { db });
      else if (verdict === 'ask') ask.push(event.id);
    }
    return ask;
  });
}
