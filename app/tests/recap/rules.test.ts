// The small rules the cards follow (the Maintainer, 25 Dec 2026): dates, words for counts, never
// cutting a group in two, and a Raga's colour staying put.

import { describe, expect, it } from 'vitest';
import { COMMON_RAGAS, ragaColour } from '../../src/recap/raga-colours';
import { howMany, wordFor } from '../../src/recap/kinds';
import { listeningAge } from '../../src/recap/listening-age';
import { rangeText, suggestedRange } from '../../src/recap/range';
import { many, moreHeard, moreWithSongs, times, wholeGroups } from '../../src/recap/words';

const rows = (...ns: number[]) => ns.map((n, i) => ({ name: `Row ${i}`, n }));

describe('dates', () => {
  it('reads a range by what its ends share', () => {
    const text = (from: string, to: string) => rangeText({ from, to });
    expect(text('2026-12-08', '2026-12-16')).toBe('8–16 Dec 2026');
    expect(text('2026-11-28', '2026-12-16')).toBe('28 Nov – 16 Dec 2026');
    expect(text('2026-11-28', '2027-01-08')).toBe('28 Nov – 8 Jan 2027');
    expect(text('2026-12-08', '2026-12-08')).toBe('8 Dec 2026');
    expect(text('2025-12-08', '2027-01-08')).toBe('8 Dec 2025 – 8 Jan 2027');
  });

  it('suggests the latest season, over the new year', () => {
    expect(suggestedRange([])).toBeNull();
    expect(
      suggestedRange(['2027-01-08', '2025-12-20', '2026-11-28', '2026-12-20', '2026-01-04']),
    ).toEqual({ from: '2026-11-28', to: '2027-01-08' });
    // A season starts on 1 July.
    expect(suggestedRange(['2026-06-30', '2026-07-01'])).toEqual({
      from: '2026-07-01',
      to: '2026-07-01',
    });
    expect(suggestedRange(['2026-07-01', '2027-06-30'])).toEqual({
      from: '2026-07-01',
      to: '2027-06-30',
    });
  });
});

describe('words for counts', () => {
  it('reads right for one, two and more', () => {
    expect([1, 2, 3].map(times)).toEqual(['once', 'twice', '3 times']);
    expect([many(1, 'concert'), many(2, 'concert')]).toEqual(['1 concert', '2 concerts']);
    expect(moreHeard(rows(5, 5, 4))).toBe('and 2 more, 5 times each');
    expect(moreHeard(rows(5, 4))).toBe('and 1 more, 5 times');
    expect(moreHeard(rows(2, 2, 1))).toBe('and 2 more, twice each');
    expect(moreWithSongs(rows(4, 1))).toBe('and 1 more with 4');
    expect(moreWithSongs(rows(1, 1))).toBe('and 2 more with 1 each');
  });

  it('never lists part of a group, unless the first alone is too long', () => {
    expect(wholeGroups(rows(5, 4, 3), 8)).toBe(3);
    expect(wholeGroups(rows(5, 4, 3, 3, 3), 4)).toBe(2);
    expect(wholeGroups(rows(5, 4, 3, 2), 3)).toBe(3);
    expect(wholeGroups(rows(1, 1, 1, 1), 3)).toBe(3);
  });
});

describe('listening age', () => {
  const heard = (n: number, born: number, died?: number) => ({ n, dates: { born, died } });

  it('needs ten pieces, by three Composers with dates', () => {
    const three = [heard(4, 1767, 1847), heard(3, 1776, 1835), heard(2, 1762, 1827)];
    expect(listeningAge(three, 2026)).toBeNull();
    expect(listeningAge([heard(6, 1767, 1847), heard(6, 1776, 1835)], 2026)).toBeNull();
    expect(
      listeningAge([heard(9, 1767, 1847), heard(9, 1776, 1835), { n: 9, dates: null }], 2026),
    ).toBeNull();
    expect(listeningAge([...three, heard(1, 1776, 1835)], 2026)).toEqual({
      main: { year: 1804, age: 222 },
      second: null,
    });
  });

  it('gives a second where another time was heard enough', () => {
    const old = [heard(9, 1767, 1847), heard(6, 1776, 1835), heard(4, 1762, 1827)];
    const age = listeningAge([...old, heard(5, 1890, 1973), heard(3, 1917, 1989)], 2026)!;
    expect(age.second!.age).toBeLessThan(age.main.age - 50);
    expect(listeningAge([...old, heard(5, 1890, 1973)], 2026)!.second).toBeNull();
  });
});

describe('what a season is called', () => {
  it('goes by its own kind where there is one, and by "event" where there are more', () => {
    const said = (concert: number, dance: number, harikatha: number) => {
      const heard = { concert, dance, harikatha };
      return many(howMany(heard), wordFor(heard));
    };
    expect(said(14, 0, 0)).toBe('14 concerts');
    expect(said(1, 0, 0)).toBe('1 concert');
    expect(said(0, 5, 0)).toBe('5 dances');
    expect(said(14, 2, 1)).toBe('17 events');
  });
});

describe("a Raga's colour", () => {
  // Shared pictures hold these colours, so a change here would break a promise, not a style: after
  // release, never edit this list to make the test pass.
  const LOOKS = [
    'shankarAbharaNa|#B9282D',
    'kalyANi|#1F5599',
    'kAmbhOji|#2C7F54',
    'tODi|#DB6A25',
    'bhairavi|#63408F',
    'mukhAri|#E3B23C',
    'mOhana|#D67A9C',
    'Anandabhairavi|#EFEBE6',
    'madhyamAvati|#75472B',
    'shrI|#1C7F80',
    'dhanyAsi|#97193F',
    'kAmavardhani|#6AA6CC',
    'kEdAragauLa|#86A644',
    'khamAs|#A93E86',
    'nAdanAmakriyA|#2F3F8F',
    'sAvEri|#E78E6C',
    'kApi|#14614A',
    'suraTi|#9A7BC0',
    'kharaharapriyA|#D9503F',
    'bilahari|#357FBA',
    'bauLi|#A8512A',
    'aThANA|#C93A68',
    'Arabhi|#D98F35',
    'nATa|#5FAF98',
    'hindOLa|#742331',
    'behAg|#7D45A8',
    'saurASTra|#A9C3D6',
    'bEgaDa|#5F7F2C',
    'sAmanta|#E2A9B4',
    'lalitA|#23647C',
    'varALi|#DB6A25 #F3ECE0',
    'kAnaDA|#97193F #F3ECE0',
    'Ahiri|#9A7BC0 #F3ECE0',
    'pUrvikalyANi|#742331 #F3ECE0',
    'SaNmukhapriyA|#1F5599 #F3ECE0',
    'mAyAmALavagauLa|#75472B #1B1517',
    'yadukulakAmbhOji|#E78E6C #F3ECE0',
    'shahAnA|#D98F35 #1B1517',
    'sindhubhairavi|#23647C #F3ECE0',
    'hamsadhvani|#D67A9C #1B1517',
    'pADi|#A93E86 #F3ECE0',
    'rAmakriyA|#A8512A #1B1517',
    'vasantA|#5F7F2C #F3ECE0',
    'punnAgavarALi|#63408F #1B1517',
    'naaTTai kurinji|#6AA6CC #F3ECE0',
    'cenjuruTi|#D9503F #1B1517',
    'dEvagAndhAri|#7D45A8 #F3ECE0',
    'gauLa|#2C7F54 #1B1517',
    'simhEndramadhyam|#1C7F80 #F3ECE0',
    'rItigauLa|#14614A #F3ECE0',
    'AbhOgi|#5FAF98 #F3ECE0',
    'nIlAmbari|#B9282D #1B1517',
    'hamsAnandi|#EFEBE6 #1B1517',
    'kIravANi|#2F3F8F #F3ECE0',
    'sArangA|#C93A68 #F3ECE0',
    'cakravAka|#E2A9B4 #1B1517',
    'husEni|#E3B23C #1B1517',
    'shrIranjani|#86A644 #1B1517',
    'bhUpALa|#357FBA #F3ECE0',
    'sAma|#A9C3D6 #1B1517',
    'sAlanganATa|#2C7F54 #F3ECE0',
    'asAvEri|#6AA6CC #1B1517',
    'darbAr|#B9282D #F3ECE0',
    'kEdAra|#86A644 #F3ECE0',
    'unknown|#1F5599 #F3ECE0',
    'kuntalavarALi|#63408F #F3ECE0',
    'yamunAkalyANi|#357FBA #1B1517',
    'ranjani|#5FAF98 #1B1517',
    'harikAmbhOji|#D9503F #F3ECE0',
    'dEshalam|#5F7F2C #1B1517',
    'shuddhasAvEri|#D98F35 #F3ECE0',
    'bAgEshrI|#1C7F80 #1B1517',
  ];
  const look = (key: string) => `${key}|${ragaColour(key).join(' ')}`;

  it('stays what it was, for every listed Raga', () => {
    expect(COMMON_RAGAS.map(look)).toEqual(LOOKS);
  });

  it('stays what it was, worked out for any other', () => {
    expect(look('revati')).toBe('revati|#2F3F8F #F3ECE0');
    expect(look('typed:my raga')).toBe('typed:my raga|#D9503F #F3ECE0');
  });

  it('is shared by no two listed Ragas', () => {
    // `unknown` is on no card, so its look can match another's.
    const shown = COMMON_RAGAS.filter((key) => key !== 'unknown');
    expect(new Set(shown.map((key) => ragaColour(key).join(' '))).size).toBe(71);
  });
});
