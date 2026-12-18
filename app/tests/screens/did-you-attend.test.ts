// What "Did you attend?" keeps on the phone (docs/design/did-you-go.md, decision 3): when each
// concert's question was first shown, kept while it would still be asked, never dropped by age.

import { beforeEach, describe, expect, it, vi } from 'vitest';

const storage = new Map<string, string>();
vi.stubGlobal('localStorage', {
  get length() {
    return storage.size;
  },
  key: (index: number) => [...storage.keys()][index] ?? null,
  getItem: (key: string) => storage.get(key) ?? null,
  setItem: (key: string, value: string) => void storage.set(key, value),
  removeItem: (key: string) => void storage.delete(key),
});

const { keepShown, noteShown, resetAskedMemory, shownAt } =
  await import('../../src/screens/did-you-attend');

const day = (n: number) => new Date(Date.UTC(2026, 11, n, 9));

beforeEach(() => {
  storage.clear();
  resetAskedMemory();
});

describe('when a question was first shown', () => {
  it('keeps the first time, across a reload', () => {
    noteShown(['a'], day(19));
    noteShown(['a', 'b'], day(20));
    resetAskedMemory();
    expect(shownAt('a')).toBe(day(19).getTime());
    expect(shownAt('b')).toBe(day(20).getTime());
  });

  it('forgets only concerts no longer asked about, however old the rest', () => {
    noteShown(['old', 'answered'], day(1));
    // Months on, a new question: the old one's note stays, so it is not asked again.
    noteShown(['new'], new Date(Date.UTC(2027, 2, 1)));
    keepShown(new Set(['old', 'new']));
    resetAskedMemory();
    expect(shownAt('old')).toBe(day(1).getTime());
    expect(shownAt('answered')).toBeUndefined();
  });
});
