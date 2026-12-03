// What a blank Concert offers (docs/design/log-entry.md): the listings near its own date and
// time. Cases from the
// real 2026-27 feed's shapes: Sat 19 Dec at 4:10 pm, four concerts began at 4:00.

import { describe, expect, it } from 'vitest';
import type { Event, ScheduleEntry } from '../../src/model';
import { isNow, nearListings } from '../../src/screens/near-listings';
import { concerts } from '../../src/screens/spine';
import type { EventSummary, ScheduleListing } from '../../src/store/queries';

const DAY = '2026-12-19';
const at = (time: string, date = DAY) => new Date(`${date}T${time}:00`);

const own = (id: string, entryId: string, fields: Partial<Event> = {}) =>
  ({
    event: {
      id,
      kind: 'concert',
      date: DAY,
      startTime: '16:00',
      sabhaId: null,
      status: 'planned',
      cancelled: false,
      source: 'schedule',
      scheduleEntryId: entryId,
      scheduleVersionSeen: null,
      scheduleChanged: false,
      touched: false,
      title: null,
      note: null,
      createdAt: '',
      updatedAt: '',
      deletedAt: null,
      ...fields,
    },
    sabha: null,
    knownBy: id,
    known: [id],
    stage: [],
    accompanists: [],
    type: null,
    itemCount: 0,
    cancelled: false,
  }) as EventSummary;

const listing = (
  id: string,
  startTime: string | null,
  sabha: string,
  fields: Partial<ScheduleEntry> = {},
  event: EventSummary | null = null,
): ScheduleListing => ({
  entry: {
    id,
    version: 1,
    date: DAY,
    startTime,
    sabha,
    kind: 'concert',
    billed: [{ name: id, role: 'vocal', group: null, support: false }],
    title: null,
    cancelled: false,
    ...fields,
  },
  plannedId: event?.event.id ?? null,
  status: event?.event.status ?? null,
});

// Sat 19 Dec as the feed has it around 4 pm.
const afternoon = [
  listing('Krupaa Lakshmi', '13:30', 'Mylapore Fine Arts'),
  listing('Amritha Murali', '15:00', 'Bharat Kalachar'),
  listing('Anahita', '15:30', 'Kartik Fine Arts'),
  listing('Sriram Parasuram', '16:00', 'Narada Gana Sabha'),
  listing('S. Mahathi', '16:00', 'Brahma Gana Sabha'),
  listing('NJ Nandini', '16:00', 'Music Academy'),
  listing('Bombay Jayashri', '16:00', 'Parthasarathy Swami Sabha'),
  listing('Sanjay Subrahmanyan', '18:00', 'Music Academy'),
  listing('TM Krishna', '18:30', 'Krishna Gana Sabha'),
];

const keys = (rows: { key: string }[]) => rows.map((row) => row.key);
const near = (listings: ScheduleListing[], when: Date, summaries: EventSummary[] = []) =>
  keys(nearListings(concerts(summaries, listings, when), when));

describe('the listings near the Concert’s time', () => {
  // More than four are near at 4:10 (two left out below, two more come in): four at most show.
  it('offers the four 4:00 concerts at 4:10, nearest first, a slot in Sabha order', () => {
    expect(near(afternoon, at('16:10'))).toEqual([
      'S. Mahathi',
      'NJ Nandini',
      'Sriram Parasuram',
      'Bombay Jayashri',
    ]);
  });

  it('offers what starts within the hour 10 minutes before, and what began before it', () => {
    expect(near(afternoon, at('15:50'))).toEqual([
      'S. Mahathi',
      'NJ Nandini',
      'Sriram Parasuram',
      'Bombay Jayashri',
    ]);
    // 5:30: the 6:00 and 6:30 within the hour first, then the 4:00s, 90 min in.
    expect(near(afternoon, at('17:30'))).toEqual([
      'Sanjay Subrahmanyan',
      'TM Krishna',
      'S. Mahathi',
      'NJ Nandini',
    ]);
  });

  it('puts the rasika’s Shortlisted one first, wherever it falls', () => {
    const mine = own('e1', 'Anahita', { startTime: '15:30' });
    const listings = afternoon.map((one) =>
      one.entry.id === 'Anahita' ? listing('Anahita', '15:30', 'Kartik Fine Arts', {}, mine) : one,
    );
    expect(near(listings, at('16:10'), [mine])[0]).toBe('Anahita');
  });

  it('leaves out a listing the rasika has heard, and a cancelled one', () => {
    const heard = own('e2', 'NJ Nandini', { status: 'attended' });
    const listings = afternoon.map((one) =>
      one.entry.id === 'NJ Nandini'
        ? listing('NJ Nandini', '16:00', 'Music Academy', {}, heard)
        : one.entry.id === 'S. Mahathi'
          ? listing('S. Mahathi', '16:00', 'Brahma Gana Sabha', { cancelled: true })
          : one,
    );
    expect(near(listings, at('16:10'), [heard])).toEqual([
      'Sriram Parasuram',
      'Bombay Jayashri',
      'Anahita',
      'Amritha Murali',
    ]);
  });

  it('offers nothing when nothing is near, and never a listing with no time', () => {
    expect(near(afternoon, at('23:30'))).toEqual([]);
    expect(near([listing('No time', null, 'Music Academy')], at('16:10'))).toEqual([]);
  });

  it('reaches across midnight', () => {
    const late = [
      listing('Late', '23:00', 'Music Academy'),
      listing('Early', '00:45', 'Music Academy', { date: '2026-12-20' }),
    ];
    expect(near(late, at('00:30', '2026-12-20'))).toEqual(['Early', 'Late']);
  });
});

describe('the Concert’s time read as now', () => {
  it('is now within five minutes of the clock', () => {
    expect(isNow(at('16:10'), at('16:14'))).toBe(true);
    expect(isNow(at('16:00'), at('16:10'))).toBe(false);
  });
});
