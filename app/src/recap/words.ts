// The words and counts the cards share.

import type { Counted } from './figures-types';

/** "1 concert", "2 concerts". */
export const many = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

/** "once", "twice", then "3 times". */
export const times = (n: number) => (n === 1 ? 'once' : n === 2 ? 'twice' : `${n} times`);

/** "Twice", "3 times": words that start a line. */
export const capital = (text: string) => text[0]!.toUpperCase() + text.slice(1);

/** The group with the next count down: how many are in it, and "each" where it reads right. */
function nextDown(rest: readonly Counted[]) {
  const n = rest[0]!.n;
  return { n, count: rest.filter((row) => row.n === n).length };
}

/** "and 5 more, 5 times each": the next count down, whole, never everything left. */
export function moreHeard(rest: readonly Counted[]): string {
  const { n, count } = nextDown(rest);
  return `and ${count} more, ${times(n)}${count > 1 ? ' each' : ''}`;
}

/** "and 2 more with 4 each". */
export function moreWithSongs(rest: readonly Counted[]): string {
  const { n, count } = nextDown(rest);
  return `and ${count} more with ${n}${count > 1 ? ' each' : ''}`;
}

/**
 * How many rows to list: up to `max`, and never part of a group with the same count, unless the
 * first group alone is too long.
 */
export function wholeGroups(all: readonly Counted[], max: number): number {
  const k = Math.min(max, all.length);
  if (all[k] === undefined || all[k].n !== all[k - 1]!.n) return k;
  const start = all.findIndex((row) => row.n === all[k]!.n);
  return start > 0 ? start : k;
}
