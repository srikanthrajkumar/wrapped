// What a blank Concert offers (docs/design/log-entry.md, decided 2026-11-22): the Schedule's
// listings near the Concert's own date and time, so one tap fills it in. Framework-free, so the
// rules are unit-tested (tests/screens/near-listings.test.ts).

import { eventStart } from '../store/logging-note';
import { stageOf, type Concert } from './spine';

/**
 * A listing is near when it started up to 2½ hours before the Concert's time... (its own
 * number: Now's grew to 3 hours on 2026-12-18, and what a blank Concert offers is unchanged).
 */
export const NEAR_BEFORE_MS = 2.5 * 60 * 60 * 1000;
/** ...or starts within the hour after it. */
export const NEAR_AFTER_MS = 60 * 60 * 1000;
/** At most this many rows: 90% of concerts just begun are among them on peak days. */
export const NEAR_ROWS = 4;
/** The Concert's time reads as "now" within this much of the clock. */
export const NOW_WITHIN_MS = 5 * 60 * 1000;

/**
 * The listings near `at`, at most `most`: none cancelled, none the rasika has heard, none with
 * no time. The rasika's Shortlisted ones first, then the rest nearest to `at` first; listings
 * that start at the same time in Sabha order, as the Schedule lists them.
 */
export function nearListings(
  all: readonly Concert[],
  at: Date,
  most: number = NEAR_ROWS,
): Concert[] {
  const time = at.getTime();
  const near: { concert: Concert; start: number }[] = [];
  for (const concert of all) {
    if (!concert.listing || concert.cancelled || concert.listing.entry.cancelled) continue;
    if (stageOf(concert) === 'heard') continue;
    const start = eventStart(concert)?.getTime();
    if (start === undefined) continue;
    if (start < time - NEAR_BEFORE_MS || start > time + NEAR_AFTER_MS) continue;
    near.push({ concert, start });
  }
  const mine = (concert: Concert) => (stageOf(concert) === 'shortlisted' ? 0 : 1);
  return near
    .sort(
      (a, b) =>
        mine(a.concert) - mine(b.concert) ||
        Math.abs(a.start - time) - Math.abs(b.start - time) ||
        a.start - b.start ||
        a.concert.listing!.entry.sabha.localeCompare(b.concert.listing!.entry.sabha),
    )
    .slice(0, most)
    .map((one) => one.concert);
}

/** Whether `at` is the clock's now, near enough that the offer needs no line under its title. */
export const isNow = (at: Date, now: Date) =>
  Math.abs(at.getTime() - now.getTime()) <= NOW_WITHIN_MS;
