// Which dates Recap covers, and when it opens. Kept apart from the rest of Recap, which is in
// the second download: the Diary's card needs this at once.

/** Recap opens once this many Events of the kinds it counts are heard (kinds.ts). */
export const RECAP_OPENS_AT = 5;

/** ISO dates, both ends included. */
export interface Range {
  from: string;
  to: string;
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** The year a date's season starts: a season runs over the new year, so January is the last one's. */
export function seasonYear(date: string): number {
  const [year, month] = date.split('-').map(Number) as [number, number];
  return month >= 7 ? year : year - 1;
}

/** The first and last of `dates`; null with none. */
export function spanOf(dates: readonly string[]): Range | null {
  const sorted = [...dates].sort();
  return sorted.length > 0 ? { from: sorted[0]!, to: sorted.at(-1)! } : null;
}

/** The range Recap opens on: everything heard in the latest season with any (FR-029). */
export function suggestedRange(heard: readonly string[]): Range | null {
  const last = spanOf(heard)?.to;
  if (last === undefined) return null;
  return spanOf(heard.filter((date) => seasonYear(date) === seasonYear(last)));
}

export const within = (date: string, { from, to }: Range) => date >= from && date <= to;

/** "8–16 Dec 2026", "28 Nov – 8 Jan 2027", or one day alone, "8 Dec 2026". */
export function rangeText({ from, to }: Range): string {
  const parts = (date: string) => date.split('-').map(Number) as [number, number, number];
  const [y1, m1, d1] = parts(from);
  const [y2, m2, d2] = parts(to);
  const end = `${d2} ${MONTHS[m2 - 1]} ${y2}`;
  if (from === to) return end;
  if (y1 === y2 && m1 === m2) return `${d1}–${end}`;
  // Over a new year the last year is enough; further apart, each end says its own.
  const start = `${d1} ${MONTHS[m1 - 1]}`;
  return seasonYear(from) === seasonYear(to) ? `${start} – ${end}` : `${start} ${y1} – ${end}`;
}
