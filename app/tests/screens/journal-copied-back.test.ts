// Required test (constitution II, IV; ADR 0007): a value copied back from before a relaunch,
// for a record still live, is saved again by Try again, never only offered for Export. One whose
// record is not live stays on the season-wide line, offered for Export, as before. Run against a
// real store, with the app's own live check and re-apply (main.tsx).

import { describe, expect, it } from 'vitest';
import { catalogValue, unknownValue } from '../../src/model';
import { reapplyWrite } from '../../src/screens/reapply';
import { NOT_SAVED_PREFIX, SaveFeedback } from '../../src/screens/save-feedback';
import { createEvent } from '../../src/store/events';
import { addRtp, removeItem, setRagas } from '../../src/store/items';
import { holdsValue, recordLive, storedHolds } from '../../src/store/journal-check';
import { addAppearance, createArtist } from '../../src/store/people';
import type { WrappedDB } from '../../src/store/db';
import { freshDb } from '../helpers';

const kalyani = catalogValue('Kalyani', 'Kalyani');

/** The journal as main.tsx wires it. */
function journal(db: WrappedDB, storage = memoryStorage()) {
  const feedback = new SaveFeedback({
    storage,
    confirm: (entry) => holdsValue(entry, db),
    matches: storedHolds,
    live: (entry) => recordLive(entry, db),
    reapply: (entry) => reapplyWrite(entry, { db }),
  });
  return { feedback, storage };
}

/** An entry as an earlier visit left it in storage, before the page was ended. */
function leave(
  storage: ReturnType<typeof memoryStorage>,
  entry: { table: string; id: string; field: string; value: unknown; enteredAt: string },
  state: 'typed' | 'saving' | 'failed' | 'unconfirmed' = 'saving',
) {
  storage.setItem(
    `${NOT_SAVED_PREFIX}${entry.table}:${entry.id}:${entry.field}`,
    JSON.stringify({ ...entry, state, kind: 'value' }),
  );
}

async function rtp() {
  const db = freshDb();
  const event = await createEvent({ kind: 'concert' }, { db });
  const item = await addRtp(event.id, { db });
  return { db, event, item };
}

describe('a value copied back from before a relaunch, for a live record (required)', () => {
  it('Try again re-applies it through its store action, and it leaves once stored', async () => {
    const { db, item } = await rtp();
    const storage = memoryStorage();
    const enteredAt = new Date(Date.now() - 60_000).toISOString();
    leave(storage, { table: 'items', id: item.id, field: 'ragas', value: [kalyani], enteredAt });
    const target = { table: 'items', id: item.id, field: 'ragas' } as const;

    const { feedback } = journal(db, storage);
    expect(feedback.canRetry(target)).toBe(false);
    await feedback.reconcile();
    expect(feedback.unshown()).toEqual([target]);
    expect(feedback.canRetry(target)).toBe(true);
    // Re-applied after a reload too, so it holds back no update.
    expect(feedback.hasRetryableFailures()).toBe(false);

    await feedback.retryAll([target]);
    expect((await db.items.get(item.id))?.ragas).toMatchObject([{ key: 'Kalyani' }]);
    expect(feedback.notSaved()).toEqual([]);
    expect(storage.copies()).toEqual([]);
  });

  it('a newer value saved for the same field since is never written over by Try again', async () => {
    const { db, item } = await rtp();
    const storage = memoryStorage();
    const enteredAt = new Date(Date.now() - 60_000).toISOString();
    leave(storage, { table: 'items', id: item.id, field: 'ragas', value: [kalyani], enteredAt });
    const target = { table: 'items', id: item.id, field: 'ragas' } as const;

    const { feedback } = journal(db, storage);
    await feedback.reconcile();
    expect(feedback.canRetry(target)).toBe(true);
    const todi = catalogValue('Todi', 'Todi');
    // Try again starts, and the rasika picks Todi while it is still running.
    const retry = feedback.retryAll([target]);
    await feedback.track(target, [todi], () => setRagas(item.id, [todi], { db }));
    await retry;
    expect((await db.items.get(item.id))?.ragas).toMatchObject([{ key: 'Todi' }]);
    expect(feedback.notSaved()).toEqual([]);
  });

  it('a re-apply the rules refuse stays offered for Export, as entered', async () => {
    const { db, item } = await rtp();
    const storage = memoryStorage();
    const enteredAt = new Date(Date.now() - 60_000).toISOString();
    // An RTP must keep one Raga: no Ragas at all can't be saved.
    leave(storage, { table: 'items', id: item.id, field: 'ragas', value: [], enteredAt });
    const target = { table: 'items', id: item.id, field: 'ragas' } as const;

    const { feedback } = journal(db, storage);
    await feedback.reconcile();
    await feedback.retryAll([target]);
    expect(feedback.get(target)).toMatchObject({ status: 'failed', value: [] });
    expect(feedback.canRetry(target)).toBe(false);
    await feedback.reconcile();
    expect(feedback.canRetry(target)).toBe(false);
    expect(feedback.notSaved()).toMatchObject([{ id: item.id, field: 'ragas', value: [] }]);
    expect((await db.items.get(item.id))?.ragas).toEqual([unknownValue()]);
  });

  it('a copy for a field with no store action of its own stays offered for Export only', async () => {
    const db = freshDb();
    const event = await createEvent({ kind: 'concert' }, { db });
    const artist = await createArtist('TM Krishna', { db });
    const appearance = await addAppearance(event.id, artist.id, {}, { db });
    const storage = memoryStorage();
    leave(storage, {
      table: 'events',
      id: event.id,
      field: 'status',
      value: 'missed',
      enteredAt: new Date(Date.now() - 60_000).toISOString(),
    });
    leave(storage, {
      table: 'appearances',
      id: appearance.id,
      field: 'role',
      value: 'violin',
      enteredAt: new Date(Date.now() - 60_000).toISOString(),
    });

    const { feedback } = journal(db, storage);
    await feedback.reconcile();
    expect(feedback.canRetry({ table: 'events', id: event.id, field: 'status' })).toBe(false);
    const role = { table: 'appearances', id: appearance.id, field: 'role' } as const;
    expect(feedback.canRetry(role)).toBe(true);
    await feedback.retryAll([role]);
    expect((await db.appearances.get(appearance.id))?.role).toBe('violin');
    expect(feedback.notSaved().map((entry) => entry.field)).toEqual(['status']);
  });

  it('a copy for an Item deleted since stays on the line, offered for Export only', async () => {
    const { db, item } = await rtp();
    const storage = memoryStorage();
    leave(storage, {
      table: 'items',
      id: item.id,
      field: 'ragas',
      value: [kalyani],
      enteredAt: new Date(Date.now() - 60_000).toISOString(),
    });
    await removeItem(item.id, { db });
    const target = { table: 'items', id: item.id, field: 'ragas' } as const;

    const { feedback } = journal(db, storage);
    await feedback.reconcile();
    expect(feedback.unshown()).toEqual([target]);
    expect(feedback.canRetry(target)).toBe(false);
    expect(feedback.notSaved()).toMatchObject([{ id: item.id, field: 'ragas', value: [kalyani] }]);
    expect(storage.copies()).toHaveLength(1);
  });
});

/** localStorage, per key. */
function memoryStorage() {
  const values = new Map<string, string>();
  return {
    get length() {
      return values.size;
    },
    key: (index: number) => [...values.keys()][index] ?? null,
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => void values.set(key, value),
    removeItem: (key: string) => void values.delete(key),
    copies: () =>
      [...values.entries()]
        .filter(([key]) => key.startsWith(NOT_SAVED_PREFIX))
        .map(([, value]) => JSON.parse(value) as Record<string, unknown>),
  };
}
