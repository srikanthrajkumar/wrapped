// The spellings Item search compares (ADR 0015; docs/design/search-words.md §1). Every word of the
// catalog and of the query is kept in three, from strict to loose:
//   - as typed: accents and case aside, the letters themselves, which tell Kanada from Kannada;
//   - usual: the app's fold (fold.ts), th as t, ee as i, doubled letters as one;
//   - loose: the usual one with long and short e/i and o/u as one, and a few pairs more.
// And one slip: a letter wrong, missing, extra, or two swapped.

import { fold } from './fold';

/** As typed: accents stripped, lower case, letters and digits only, words a space apart. */
export function typedKey(text: string): string {
  return text
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

/** Loose, from one word in its usual spelling. */
export function looseKey(usual: string): string {
  const loose = usual
    .replace(/ph/g, 'p')
    .replace(/jh/g, 'j')
    .replace(/x/g, 'ks')
    // Harvard-Kyoto writes ch as c ("cakkani", "Pooci"). Never c as k: "chala" is not "kala".
    .replace(/ch/g, 'c')
    // Long and short vowels, written either way: Nera, Neera; Koteeswara, Kooteeswara.
    .replace(/e/g, 'i')
    .replace(/o/g, 'u')
    // Gowla, Goula, Gaula: after o is u, so gowla has come to guvla and goula to guula.
    .replace(/u[vu]/g, 'au')
    // Thiyagaraja, Tyagaraja.
    .replace(/iy/g, 'y')
    .replace(/([a-z])\1+/g, '$1');
  // Mohanam, Mohana; Gowlai, Gaula: a final m or the Tamil final i after a, from five letters.
  return loose.length >= 5 && /a[mi]$/.test(loose) ? loose.slice(0, -1) : loose;
}

/** A word's three spellings, strictest first. */
export function spellings(word: string): [typed: string, usual: string, loose: string] {
  const usual = fold(word);
  return [typedKey(word).replaceAll(' ', ''), usual, looseKey(usual)];
}

/** One slip is allowed in words of this many letters or more. */
export const SLIP_FROM = 5;

const encoder = new TextEncoder();
/** A word's letters as the index holds them, a byte each: a fold leaves only plain ones. */
export const lettersOf = (word: string): Uint8Array => encoder.encode(word);

/** Whether `typed` from its `t`-th letter on is what stands at `letters[at, to)`, or starts it. */
export function goesOnWith(
  typed: Uint8Array,
  t: number,
  letters: Uint8Array,
  at: number,
  to: number,
): boolean {
  if (t < typed.length && at + typed.length - t > to) return false;
  for (; t < typed.length; t += 1, at += 1) if (typed[t] !== letters[at]) return false;
  return true;
}

/**
 * Whether the word at `letters[from, to)` starts with `typed` but for one slip, past the first
 * letter. A word that simply starts with it is not a slip, and gives false.
 */
export function startsWithOneSlip(
  typed: Uint8Array,
  letters: Uint8Array,
  from = 0,
  to = letters.length,
): boolean {
  if (typed[0] !== letters[from]) return false;
  let t = 1;
  let at = from + 1;
  while (t < typed.length && at < to && typed[t] === letters[at]) {
    t += 1;
    at += 1;
  }
  if (t === typed.length) return false;
  return (
    goesOnWith(typed, t + 1, letters, at + 1, to) || // one letter wrong
    goesOnWith(typed, t + 1, letters, at, to) || // one letter too many
    goesOnWith(typed, t, letters, at + 1, to) || // one letter missing
    (at + 1 < to && // two letters swapped
      typed[t] === letters[at + 1] &&
      typed[t + 1] === letters[at] &&
      goesOnWith(typed, t + 2, letters, at + 2, to))
  );
}
