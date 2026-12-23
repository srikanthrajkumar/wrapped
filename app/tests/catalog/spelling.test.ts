// The spellings Item search compares (docs/design/search-words.md §1, §7): for each rule, the pairs
// it brings together and the ones it must keep apart.

import { describe, expect, it } from 'vitest';
import { lettersOf, spellings, startsWithOneSlip } from '../../src/catalog/spelling';

const slips = (typed: string, word: string) => startsWithOneSlip(lettersOf(typed), lettersOf(word));

const [TYPED, USUAL, LOOSE] = [0, 1, 2];
/** The strictest spelling at which two words are the same, or null. */
const meet = (a: string, b: string) => {
  const [one, other] = [spellings(a), spellings(b)];
  const at = one.findIndex((key, i) => key === other[i]);
  return at === -1 ? null : at;
};

describe('the spellings of a word', () => {
  it.each([
    ['kAnaDA', 'Kanada'],
    ['Tōḍi', 'todi'],
  ])('as typed, but for accents and case: %s, %s', (a, b) => expect(meet(a, b)).toBe(TYPED));

  it.each([
    ['Thodi', 'Todi'],
    ['Kanada', 'Kannada'],
    ['Meenakshi', 'Minakshi'],
    ['Poorvi', 'Purvi'],
    ['Shankara', 'Sankara'],
    ['swarajathi', 'svarajati'],
    ['thillana', 'tillana'],
  ])('usual, never as typed: %s, %s', (a, b) => expect(meet(a, b)).toBe(USUAL));

  it.each([
    ['Neera', 'Nera'],
    ['Kooteeswara', 'Koteeswara'],
    ['Govinda', 'Guvinda'],
    ['chakkani', 'cakkani'],
    ['Phalamanjari', 'Palamanjari'],
    ['Gowla', 'Gaula'],
    ['Goula', 'Gaula'],
    ['Ritigowlai', 'Ritigaula'],
    ['Thiyagaraja', 'Tyagaraja'],
    ['Mohanam', 'Mohana'],
    ['Shivam', 'Shiva'],
  ])('loose only: %s, %s', (a, b) => expect(meet(a, b)).toBe(LOOSE));

  it.each([
    ['Canada', 'Kanada'],
    ['chala', 'kala'],
    // Only a final -ai, the Tamil ending, is read as -a.
    ['Vaidehi', 'Vadehi'],
    ['Rama', 'Ramya'],
    ['Todi', 'Tadi'],
  ])('never the same: %s, %s', (a, b) => expect(meet(a, b)).toBeNull());
});

describe('one slip', () => {
  it.each([
    ['wrong', 'nagomomu', 'nagumomu'],
    ['too many', 'naguumomu', 'nagumomu'],
    ['missing', 'nagmomu', 'nagumomu'],
    ['swapped', 'ngaumomu', 'nagumomu'],
    ['at the end of what is typed', 'nagux', 'nagumomu'],
  ])('a letter %s', (_, typed, word) => expect(slips(typed, word)).toBe(true));

  it.each([
    ['two letters wrong', 'nagoxomu', 'nagumomu'],
    ['the first letter wrong', 'magumomu', 'nagumomu'],
    ['a plain start, met without a slip', 'nagum', 'nagumomu'],
    ['a word too short', 'nagumomu', 'nagu'],
  ])('not %s', (_, typed, word) => expect(slips(typed, word)).toBe(false));

  it('never reads into the next word of the index', () => {
    // "nagu" alone, with "momu" right after it: "nagumomu" is not there.
    const letters = lettersOf('nagumomu');
    const slip = (typed: string) => startsWithOneSlip(lettersOf(typed), letters, 0, 4);
    expect(['nagux', 'nagxu', 'nagum'].map(slip)).toEqual([true, true, true]);
    expect(['nagumo', 'nagxmo', 'nagumomu'].map(slip)).toEqual([false, false, false]);
  });
});
