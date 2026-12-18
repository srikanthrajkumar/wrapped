// What "Did you attend?" keeps on this phone alone (docs/design/did-you-go.md): when each
// concert's question was first shown, so it is asked for a day from then (decision 3), and which
// concert the rasika just ticked, so its page opens as the landing ("Heard · in your Diary",
// "Add the first song"). Neither is a status, neither is synced, and losing either loses nothing:
// a question shown again is only asked again, and the landing is only words.

import { browserStorage as storage } from '../browser-storage';

const KEY = 'wrapped.asked.v1';

let memory: Record<string, number> | null = null;

function read(): Record<string, number> {
  if (memory) return memory;
  try {
    const parsed = JSON.parse(storage()?.getItem(KEY) ?? '{}') as unknown;
    memory = {};
    if (parsed && typeof parsed === 'object') {
      for (const [id, at] of Object.entries(parsed)) {
        if (typeof at === 'number' && Number.isFinite(at)) memory[id] = at;
      }
    }
  } catch {
    memory = {};
  }
  return memory;
}

/** When the question about `eventId` was first shown on this phone; undefined if never. */
export function shownAt(eventId: string): number | undefined {
  return read()[eventId];
}

/** Note the questions now shown, keeping the first time each was shown. */
export function noteShown(eventIds: readonly string[], now: Date): void {
  const notes = read();
  let changed = false;
  for (const id of eventIds) {
    if (notes[id] === undefined) {
      notes[id] = now.getTime();
      changed = true;
    }
  }
  if (changed) write(notes);
}

/**
 * Forget the notes of concerts no longer asked about (answered, Heard, deleted): `asked` is
 * every one that still would be. Never by age: a question whose day is over stays over, however
 * old (Codex's review, 2026-12-18). One put back by Undo is asked again for a new day.
 */
export function keepShown(asked: ReadonlySet<string>): void {
  const notes = read();
  const gone = Object.keys(notes).filter((id) => !asked.has(id));
  for (const id of gone) delete notes[id];
  if (gone.length > 0) write(notes);
}

function write(notes: Record<string, number>) {
  try {
    storage()?.setItem(KEY, JSON.stringify(notes));
  } catch {
    // Kept in memory for this page's life: a question is at worst asked again after a reload.
  }
}

/** The concert just ticked, whose page opens as the landing. */
const landed = new Set<string>();

export function markLanded(eventId: string): void {
  landed.add(eventId);
}

export function isLanded(eventId: string): boolean {
  return landed.has(eventId);
}

/** The rasika left the concert's page, or undid the tick: its page is an ordinary one again. */
export function clearLanded(eventId: string): void {
  landed.delete(eventId);
}

/** For tests: forget what this page's memory holds. */
export function resetAskedMemory(): void {
  memory = null;
  landed.clear();
}
