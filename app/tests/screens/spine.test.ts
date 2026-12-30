// The Season spine's rules (docs/designs/season-spine.md; ADR 0010): one concert per row
// whatever its stage, what is under way, Starting soon's four rows, the hero that never picks
// for the rasika, the Shortlist's slots, the Diary, and whom the lapse card asks about.

import { describe, expect, it } from 'vitest';
import type { Event, ScheduleEntry } from '../../src/model';
import {
  concerts,
  diary,
  recapHeard,
  recapShows,
  listed,
  owned,
  hubHero,
  isOver,
  askNow,
  lapsedToAsk,
  questionSlots,
  shortlist,
  shortlistDays,
  slotName,
  stageOf,
  minutesTo,
  startedAWhileAgo,
  startingSoon,
  underWay,
} from '../../src/screens/spine';
import type { LoggingNote } from '../../src/store/logging-note';
import type { EventSummary, ScheduleListing } from '../../src/store/queries';

const DAY = '2026-12-20';
const at = (time: string, date = DAY) => new Date(`${date}T${time}:00`);

const own = (id: string, fields: Partial<Event> = {}, more: Partial<EventSummary> = {}) =>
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
      scheduleEntryId: null,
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
    ...more,
  }) as EventSummary;

const listing = (
  id: string,
  startTime: string | null,
  fields: Partial<ScheduleEntry> = {},
  event: EventSummary | null = null,
): ScheduleListing => ({
  entry: {
    id,
    version: 1,
    date: DAY,
    startTime,
    sabha: `Sabha ${id}`,
    kind: 'concert',
    billed: [{ name: id, role: 'vocal', group: null, support: false }],
    title: null,
    cancelled: false,
    ...fields,
  },
  plannedId: event?.event.id ?? null,
  status: event?.event.status ?? null,
});

const notes = (logged: Record<string, string> = {}) =>
  new Map<string, LoggingNote>(
    Object.entries(logged).map(([eventId, lastLoggedAt]) => [eventId, { eventId, lastLoggedAt }]),
  );
const keys = (rows: { key: string }[]) => rows.map((row) => row.key);

describe('one concert per row', () => {
  // The rule itself, case by case, is leadNames' (fit-names.test.ts): this holds that a listing
  // and the rasika's own Event both go through it.
  it('names 4 or more presenters by the first 2, then "+N", Listed or the rasika’s', () => {
    const billed = ['P1', 'P2', 'P3', 'P4', 'P5', 'P6'].map((name) => ({
      name,
      role: 'presenter' as const,
      group: null,
      support: false,
    }));
    const panel = listed(listing('panel', '08:10', { kind: 'lecdem', title: 'T', billed }));
    expect(panel).toMatchObject({ lead: 'P1, P2', more: 4, sabha: 'Sabha panel' });
    const mine = own(
      'e1',
      { kind: 'lecdem' },
      { knownBy: 'P1, P2, P3, P4, P5 & P6', known: ['P1', 'P2', 'P3', 'P4', 'P5', 'P6'] },
    );
    expect(owned(mine)).toMatchObject({ lead: 'P1, P2', more: 4 });
  });

  it('shows a listing the rasika Shortlisted or heard once, as theirs', () => {
    const mine = own('e1', { scheduleEntryId: 'a' });
    const heard = own('e2', { scheduleEntryId: 'b', status: 'attended', startTime: '18:00' });
    const byHand = own('e3', { source: 'spot', status: 'attended', startTime: '09:00' });
    const all = concerts(
      [mine, heard, byHand],
      [listing('a', '16:00', {}, mine), listing('b', '18:00', {}, heard), listing('c', '17:00')],
      at('08:00'),
    );
    expect(all.map((c) => [c.key, stageOf(c)])).toEqual([
      ['e3', 'heard'],
      ['a', 'shortlisted'],
      ['c', 'listed'],
      ['b', 'heard'],
    ]);
    expect(keys(shortlist(all))).toEqual(['a']);
  });

  it('shows a Missed or lapsed Event’s concert as a plain listing again (ADR 0010)', () => {
    const missed = own('e1', { scheduleEntryId: 'a', status: 'missed' });
    const lapsed = own('e2', { scheduleEntryId: 'b', startTime: '09:00' });
    const all = concerts(
      [missed, lapsed],
      [listing('a', '16:00', {}, missed), listing('b', '09:00', {}, lapsed)],
      at('13:01'),
    );
    expect(all.map(stageOf)).toEqual(['listed', 'listed']);
  });
});

describe('under way', () => {
  const [row] = concerts([], [listing('a', '16:00')], at('08:00'));
  it('reads from the start until 3 hours after it, when a Shortlisted one is asked about', () => {
    expect(underWay(row!, notes(), at('15:59'))).toBe(false);
    expect(underWay(row!, notes(), at('16:00'))).toBe(true);
    expect(underWay(row!, notes(), at('18:59'))).toBe(true);
    expect(underWay(row!, notes(), at('19:00'))).toBe(false);
    expect(isOver(row!, notes(), at('18:59'))).toBe(false);
    expect(isOver(row!, notes(), at('19:00'))).toBe(true);
  });

  it('holds the rasika’s own for as long as they are still logging it', () => {
    const mine = own('e1', { scheduleEntryId: 'a', status: 'attended' });
    const [logged] = concerts([mine], [listing('a', '16:00', {}, mine)], at('19:00'));
    const hold = notes({ e1: at('18:50').toISOString() });
    expect(underWay(logged!, hold, at('19:20'))).toBe(true);
    expect(isOver(logged!, hold, at('19:20'))).toBe(false);
    // An hour with nothing logged, and it is over like any other.
    expect(isOver(logged!, hold, at('19:51'))).toBe(true);
  });

  it('never reads a cancelled concert as under way', () => {
    const [off] = concerts([], [listing('a', '16:00', { cancelled: true })], at('08:00'));
    expect(underWay(off!, notes(), at('16:30'))).toBe(false);
  });
});

describe('the hub’s first section', () => {
  // 3:40 pm: three under way, five in the 4:00 slot, one at 4:30 and one at 6:00.
  const sowmya = own('sowmya', { scheduleEntryId: 'f4' });
  const murthy = own('murthy', { scheduleEntryId: 'i6', startTime: '18:00' });
  const all = concerts(
    [sowmya, murthy],
    [
      listing('a1', '13:30'),
      listing('b3', '15:00'),
      listing('c3', '15:30'),
      listing('d4', '16:00'),
      listing('e4', '16:00'),
      listing('f4', '16:00', {}, sowmya),
      listing('g4', '16:00'),
      listing('h4', '16:30'),
      listing('i6', '18:00', {}, murthy),
      listing('z', '09:00', { date: '2026-12-21' }),
    ],
    at('15:40'),
  );

  it('puts the rasika’s Shortlisted ones first, then the next slot, then others under way', () => {
    const soon = startingSoon(all, notes(), at('15:40'));
    expect(keys(soon.rows)).toEqual(['f4', 'd4', 'e4', 'g4']);
    // The 4:30 one is in the 4:00 slot; the three under way wait behind it, latest first.
    expect(soon.day).toBe('2026-12-20');
    // The header's count is all of today not yet over: the three under way and the six ahead.
    expect(soon.count).toBe(9);
  });

  it('shows the next slot however far off, never nothing while today has one', () => {
    const soon = startingSoon(all, notes(), at('17:10'));
    // Only the 6:00 slot is ahead. The rasika's own come first, the one under way and the one
    // ahead; then the others under way, the latest to start first.
    expect(keys(soon.rows)).toEqual(['f4', 'i6', 'h4', 'g4']);
    // The 1:30 one is over; seven are under way and one is ahead.
    expect(soon.count).toBe(8);
  });

  it('leaves out a Shortlisted concert outside the set, a cancelled one, and the hero’s own', () => {
    expect(keys(startingSoon(all, notes(), at('15:40')).rows)).not.toContain('i6');
    const off = concerts([], [listing('x', '16:00', { cancelled: true })], at('15:40'));
    expect(startingSoon(off, notes(), at('15:40')).rows).toEqual([]);
    expect(keys(startingSoon(all, notes(), at('15:40'), ['sowmya']).rows)).not.toContain('f4');
  });

  it('becomes the next day’s once nothing is left today: its first four, in start order', () => {
    const soon = startingSoon(all, notes(), at('21:00'));
    expect(soon.day).toBe('2026-12-21');
    expect(keys(soon.rows)).toEqual(['z']);
    expect(soon.count).toBe(1);

    // A Shortlisted one stays where its time puts it, and a cancelled one is left out.
    const pick = own('pick', { scheduleEntryId: 'm3', date: '2026-12-22', startTime: '09:30' });
    const later = concerts(
      [pick],
      [
        listing('m1', '09:00', { date: '2026-12-22' }),
        listing('m2', '09:00', { date: '2026-12-22', cancelled: true }),
        listing('m3', '09:30', { date: '2026-12-22' }, pick),
        listing('m4', '10:00', { date: '2026-12-22' }),
        listing('m5', '11:00', { date: '2026-12-22' }),
        listing('m6', '16:00', { date: '2026-12-22' }),
        listing('n1', '09:00', { date: '2026-12-23' }),
      ],
      at('21:00'),
    );
    const next = startingSoon(later, notes(), at('21:00'));
    expect(next.day).toBe('2026-12-22');
    expect(keys(next.rows)).toEqual(['m1', 'm3', 'm4', 'm5']);
    expect(next.count).toBe(5);
  });

  it('has no day once nothing is listed ahead', () => {
    const gone = concerts([], [listing('a', '09:00')], at('21:00'));
    expect(startingSoon(gone, notes(), at('21:00'))).toEqual({ day: null, rows: [], count: 0 });
    expect(startingSoon([], notes(), at('21:00'))).toEqual({ day: null, rows: [], count: 0 });
  });
});

// The hub spec's decision 1, B (docs/design/screens/hub.md; the user, 2026-11-21): the hero's
// concerts are left out of the first section, then its own rules run on what is left.
describe('the hub’s first section leaves out the hero’s concerts', () => {
  const NEXT = '2026-12-21';
  const AFTER = '2026-12-22';

  it('moves on from a choice to the next concert of the day', () => {
    const one = own('one', { scheduleEntryId: 'p1' });
    const two = own('two', { scheduleEntryId: 'p2' });
    const all = concerts(
      [one, two],
      [
        listing('p1', '16:00', {}, one),
        listing('p2', '16:00', {}, two),
        listing('dance', '18:30', { kind: 'dance' }),
      ],
      at('15:00'),
    );
    const soon = startingSoon(all, notes(), at('15:00'), ['one', 'two']);
    expect(soon.day).toBe(DAY);
    expect(keys(soon.rows)).toEqual(['dance']);
    // The count is the day's, as What's on holds it: the hero's concerts included.
    expect(soon.count).toBe(3);
  });

  it('keeps the rest of the hero’s slot when the hero is Next today', () => {
    const sowmya = own('sowmya', { scheduleEntryId: 'f4' });
    const all = concerts(
      [sowmya],
      [
        listing('c3', '15:30'),
        listing('d4', '16:00'),
        listing('f4', '16:00', {}, sowmya),
        listing('h4', '16:20'),
        listing('i6', '18:00'),
      ],
      at('15:40'),
    );
    const soon = startingSoon(all, notes(), at('15:40'), ['sowmya']);
    expect(keys(soon.rows)).toEqual(['d4', 'h4', 'c3']);
    expect(soon.count).toBe(5);
  });

  it('becomes the next day’s once only the hero is left today', () => {
    const mine = own('mine', { scheduleEntryId: 'h', startTime: '20:00' });
    const all = concerts(
      [mine],
      [
        listing('a', '09:00'),
        listing('h', '20:00', {}, mine),
        listing('z', '09:00', { date: NEXT }),
      ],
      at('19:00'),
    );
    expect(keys(startingSoon(all, notes(), at('19:00')).rows)).toEqual(['h']);
    const soon = startingSoon(all, notes(), at('19:00'), ['mine']);
    expect(soon.day).toBe(NEXT);
    expect(keys(soon.rows)).toEqual(['z']);
    expect(soon.count).toBe(1);
  });

  it('is not held open today by a concert with no time', () => {
    const mine = own('mine', { scheduleEntryId: 'h', startTime: '20:00' });
    const all = concerts(
      [mine],
      [
        listing('untimed', null),
        listing('h', '20:00', {}, mine),
        listing('z', '09:00', { date: NEXT }),
      ],
      at('19:00'),
    );
    const soon = startingSoon(all, notes(), at('19:00'), ['mine']);
    expect(soon.day).toBe(NEXT);
    expect(keys(soon.rows)).toEqual(['z']);
  });

  it('takes the hero out of another day first, then shows that day’s first four', () => {
    const pick = own('pick', { scheduleEntryId: 'm2', date: NEXT, startTime: '09:30' });
    const all = concerts(
      [pick],
      [
        listing('m1', '09:00', { date: NEXT }),
        listing('m2', '09:30', { date: NEXT }, pick),
        listing('m3', '10:00', { date: NEXT }),
        listing('m4', '11:00', { date: NEXT }),
        listing('m5', '16:00', { date: NEXT }),
        listing('m6', '18:00', { date: NEXT }),
      ],
      at('21:00'),
    );
    const soon = startingSoon(all, notes(), at('21:00'), ['pick']);
    expect(soon.day).toBe(NEXT);
    expect(keys(soon.rows)).toEqual(['m1', 'm3', 'm4', 'm5']);
    expect(soon.count).toBe(6);
  });

  it('goes on to the day after when the hero is the next day’s only concert', () => {
    const pick = own('pick', { scheduleEntryId: 'p', date: NEXT, startTime: '09:00' });
    const all = concerts(
      [pick],
      [listing('p', '09:00', { date: NEXT }, pick), listing('q', '10:00', { date: AFTER })],
      at('21:00'),
    );
    const soon = startingSoon(all, notes(), at('21:00'), ['pick']);
    expect(soon.day).toBe(AFTER);
    expect(keys(soon.rows)).toEqual(['q']);
    expect(soon.count).toBe(1);
  });

  it('has no day with nothing besides the hero ahead', () => {
    const pick = own('pick', { scheduleEntryId: 'p', date: NEXT, startTime: '09:00' });
    const all = concerts([pick], [listing('p', '09:00', { date: NEXT }, pick)], at('21:00'));
    expect(startingSoon(all, notes(), at('21:00'), ['pick'])).toEqual({
      day: null,
      rows: [],
      count: 0,
    });
  });

  it('never shows a cancelled concert of a choice, nor the one left in the hero', () => {
    const one = own('one', { scheduleEntryId: 'p1' });
    const two = own('two', { scheduleEntryId: 'p2' }, { cancelled: true });
    const all = concerts(
      [one, two],
      [
        listing('p1', '16:00', {}, one),
        listing('p2', '16:00', { cancelled: true }, two),
        listing('dance', '18:30', { kind: 'dance' }),
      ],
      at('15:00'),
    );
    // The hero holds the one left; the cancelled one is never a row.
    const soon = startingSoon(all, notes(), at('15:00'), ['one']);
    expect(keys(soon.rows)).toEqual(['dance']);
    expect(soon.count).toBe(2);
  });

  it('leaves out a hero with no time on another day', () => {
    const pick = own('pick', { scheduleEntryId: 'p', date: NEXT, startTime: null });
    const all = concerts(
      [pick],
      [listing('p', null, { date: NEXT }, pick), listing('q', '09:00', { date: NEXT })],
      at('21:00'),
    );
    const soon = startingSoon(all, notes(), at('21:00'), ['pick']);
    expect(soon.day).toBe(NEXT);
    expect(keys(soon.rows)).toEqual(['q']);
  });

  it('keeps the hero out across midnight, as Tomorrow becomes Today', () => {
    const pick = own('pick', { scheduleEntryId: 'p', date: NEXT, startTime: '09:00' });
    const all = concerts(
      [pick],
      [
        listing('p', '09:00', { date: NEXT }, pick),
        listing('q', '09:00', { date: NEXT }),
        listing('r', '11:00', { date: NEXT }),
      ],
      at('23:59'),
    );
    const before = startingSoon(all, notes(), at('23:59'), ['pick']);
    expect(before.day).toBe(NEXT);
    expect(keys(before.rows)).toEqual(['q', 'r']);
    const after = startingSoon(all, notes(), at('00:00', NEXT), ['pick']);
    expect(after.day).toBe(NEXT);
    expect(keys(after.rows)).toEqual(['q']);
  });
});

describe('how close a concert is', () => {
  const [row] = concerts([], [listing('a', '18:00')], at('08:00'));
  it('counts the minutes inside the hour, rounded up, and nothing further off or once begun', () => {
    expect(minutesTo(row!, at('16:59'))).toBeNull();
    expect(minutesTo(row!, at('17:00'))).toBeNull();
    expect(minutesTo(row!, at('17:01'))).toBe(59);
    expect(minutesTo(row!, at('17:40'))).toBe(20);
    expect(minutesTo(row!, new Date(at('17:59').getTime() + 30_000))).toBe(1);
    expect(minutesTo(row!, at('18:00'))).toBeNull();
    expect(minutesTo(row!, at('18:20'))).toBeNull();
    expect(minutesTo({ date: '2026-12-20', startTime: null }, at('17:40'))).toBeNull();
  });
});

// The Maintainer, 2026-11-25: "On now" for the first hour, then "Started at 6:00 pm".
describe('how long a concert under way has been on', () => {
  const [row] = concerts([], [listing('a', '18:00')], at('08:00'));
  it('reads "On now" for its first hour, and "Started at" from then on', () => {
    expect(startedAWhileAgo(row!, at('18:00'))).toBe(false);
    expect(startedAWhileAgo(row!, at('18:59'))).toBe(false);
    expect(startedAWhileAgo(row!, at('19:00'))).toBe(true);
    expect(startedAWhileAgo(row!, at('19:01'))).toBe(true);
    expect(startedAWhileAgo({ date: '2026-12-20', startTime: null }, at('19:01'))).toBe(false);
  });
});

describe('the hero', () => {
  const hero = (summaries: EventSummary[], time: string, logged = notes()) => {
    const found = hubHero(summaries, logged, at(time));
    if (!found) return null;
    return found.kind === 'pick'
      ? ['pick', ...found.summaries.map((s) => s.event.id)]
      : [found.kind, found.summary.event.id];
  };

  it('is the concert being logged, over anything else', () => {
    const logging = own('logging', { status: 'attended', startTime: '11:45' });
    const next = own('next', { startTime: '16:00' });
    expect(hero([logging, next], '15:00', notes({ logging: at('14:50').toISOString() }))).toEqual([
      'now',
      'logging',
    ]);
  });

  it('else one of theirs under way, then their soonest ahead', () => {
    const on = own('on', { startTime: '15:00' });
    const later = own('later', { startTime: '18:30' });
    expect(hero([on, later], '15:40')).toEqual(['now', 'on']);
    // Under way only for 3 hours: then the next one ahead.
    expect(hero([on, later], '17:59')).toEqual(['now', 'on']);
    expect(hero([on, later], '18:01')).toEqual(['next', 'later']);
  });

  it('reads Shortlisted concerts within 30 minutes of each other as a choice', () => {
    const a = own('a', { startTime: '16:00' });
    const b = own('b', { startTime: '16:30' });
    const c = own('c', { startTime: '18:00' });
    expect(hero([a, b, c], '15:40')).toEqual(['pick', 'a', 'b']);
    // Still a choice once both are under way; 4:00 and 6:00 never clash.
    expect(hero([a, b, c], '16:40')).toEqual(['pick', 'a', 'b']);
    expect(hero([a, c], '15:40')).toEqual(['next', 'a']);
  });

  it('never reads a Heard concert as a choice', () => {
    const heard = own('heard', { status: 'attended', startTime: '16:00' });
    const other = own('other', { startTime: '16:00' });
    expect(hero([heard, other], '16:10')).toEqual(['now', 'heard']);
  });

  it('never shows a cancelled, Missed or lapsed one, and is none with nothing', () => {
    const off = own('off', { startTime: '18:00' }, { cancelled: true });
    const missed = own('missed', { status: 'missed', startTime: '18:00' });
    const lapsed = own('lapsed', { startTime: '09:00' });
    expect(hero([off, missed, lapsed], '15:40')).toBeNull();
    expect(hero([own('sometime', { startTime: null })], '15:40')).toEqual(['next', 'sometime']);
  });

  it('names the slot by its start', () => {
    expect(['09:00', '13:30', '16:00', '18:45'].map(slotName)).toEqual([
      'morning',
      'afternoon',
      'dusk',
      'evening',
    ]);
  });
});

describe('the Shortlist and the Diary', () => {
  it('groups the Shortlist by day, then by slots of 30 minutes', () => {
    const mine = [
      own('a', { scheduleEntryId: 'a', startTime: '16:00' }),
      own('b', { scheduleEntryId: 'b', startTime: '16:30' }),
      own('c', { scheduleEntryId: 'c', startTime: '18:00' }),
      own('d', { scheduleEntryId: 'd', date: '2026-12-21', startTime: '16:00' }),
    ];
    const days = shortlistDays(shortlist(concerts(mine, [], at('08:00'))));
    expect(days.map((day) => [day.date, day.slots.map(keys)])).toEqual([
      [DAY, [['a', 'b'], ['c']]],
      ['2026-12-21', [['d']]],
    ]);
  });

  it('lists the Heard concerts newest first, and only those', () => {
    const heard = (id: string, date: string, startTime: string) =>
      own(id, { status: 'attended', date, startTime });
    expect(
      diary([
        heard('older', '2026-12-18', '16:00'),
        own('shortlisted'),
        heard('evening', '2026-12-19', '18:45'),
        heard('afternoon', '2026-12-19', '13:30'),
        own('missed', { status: 'missed' }),
      ]).map((summary) => summary.event.id),
    ).toEqual(['evening', 'afternoon', 'older']);
  });
});

describe('the Recap card', () => {
  it('shows once one concert is heard, and not before', () => {
    // None logged: nothing, nor for a Shortlisted or Missed one.
    expect(recapShows([])).toBe(false);
    expect(recapShows([own('shortlisted'), own('missed', { status: 'missed' })])).toBe(false);
    // One logged, by being there or by its first Item.
    expect(recapShows([own('shortlisted'), own('heard', { status: 'attended' })])).toBe(true);
    expect(recapShows([own('itemed', {}, { itemCount: 1 })])).toBe(true);
  });

  it('opens Recap at five Concerts, Dances and Harikathas together; a Lecdem never counts', () => {
    const heard = (kind: Event['kind'], n: number, date = DAY) =>
      Array.from({ length: n }, (_, i) =>
        own(`${kind}${date}${i}`, { kind, date, status: 'attended' }),
      );
    const four = [...heard('concert', 3), ...heard('dance', 1), ...heard('lecdem', 9)];
    expect(recapHeard(four)).toBeNull();
    // Last season's aren't this one's.
    expect(recapHeard([...four, ...heard('concert', 4, '2025-12-20')])).toBeNull();
    expect(recapHeard([...four, ...heard('harikatha', 1)])).toEqual({
      concert: 3,
      dance: 1,
      harikatha: 1,
    });
  });
});

describe('Did you attend?', () => {
  it('asks about each lapsed one on its own, never inferring from a heard one, newest day first', () => {
    const heard = own('heard', { status: 'attended', date: '2026-12-19', startTime: '16:00' });
    const sameSlot = own('same-slot', { date: '2026-12-19', startTime: '16:30' });
    const evening = own('evening', { date: '2026-12-19', startTime: '18:45' });
    const older = own('older', { date: '2026-12-18', startTime: '18:00' });
    const off = own('off', { date: '2026-12-19', startTime: '11:00' }, { cancelled: true });
    const withItem = own('with-item', { date: '2026-12-19', startTime: '09:00' }, { itemCount: 1 });
    const ahead = own('ahead', { startTime: '18:00' });
    expect(
      lapsedToAsk([heard, sameSlot, evening, older, off, withItem, ahead], at('09:00')).map(
        (summary) => summary.event.id,
      ),
    ).toEqual(['same-slot', 'evening', 'older']);
  });

  it('puts concerts of one slot side by side, one slot at a time, newest first', () => {
    const a = own('a', { date: '2026-12-19', startTime: '18:15' });
    const b = own('b', { date: '2026-12-19', startTime: '18:30' });
    const later = own('later', { date: '2026-12-19', startTime: '19:15' });
    const untimed = own('untimed', { date: '2026-12-19', startTime: null });
    const older = own('older', { date: '2026-12-18', startTime: '18:00' });
    const slots = questionSlots([older, b, untimed, a, later], at('09:00'));
    expect(slots.map((slot) => slot.concerts.map((one) => one.event.id))).toEqual([
      ['later'],
      ['a', 'b'],
      ['untimed'],
      ['older'],
    ]);
  });

  it('asks about a slot from 3 hours after its last start: each lapsed, none still Now', () => {
    const a = own('a', { date: DAY, startTime: '18:00' });
    const b = own('b', { date: DAY, startTime: '18:30' });
    // 9:10 pm: a has lapsed, b is still Now, so the slot waits.
    expect(questionSlots([a, b], at('21:10'))).toEqual([]);
    expect(
      questionSlots([a, b], at('21:31')).map((slot) => slot.concerts.map((one) => one.event.id)),
    ).toEqual([['a', 'b']]);
    // A heard one in the slot doesn't hold it, nor is it asked about.
    const heard = own('heard', { date: DAY, startTime: '18:30', status: 'attended' });
    expect(
      questionSlots([a, heard], at('21:10')).map((slot) =>
        slot.concerts.map((one) => one.event.id),
      ),
    ).toEqual([['a']]);
  });

  it('asks a question for a day from when it is first shown, then the next one', () => {
    const newer = own('newer', { date: '2026-12-19', startTime: '18:00' });
    const older = own('older', { date: '2026-12-18', startTime: '18:00' });
    const slots = questionSlots([older, newer], at('09:00'));
    const now = at('09:00');
    const hours = (n: number) => now.getTime() - n * 60 * 60 * 1000;
    // Never shown: the newest is asked.
    expect(askNow(slots, () => undefined, now)?.concerts[0]!.event.id).toBe('newer');
    // Shown 23 hours ago: still asked.
    const shown = new Map([['newer', hours(23)]]);
    expect(askNow(slots, (id) => shown.get(id), now)?.concerts[0]!.event.id).toBe('newer');
    // Shown a day ago: it leaves, and the older one is asked.
    shown.set('newer', hours(24));
    expect(askNow(slots, (id) => shown.get(id), now)?.concerts[0]!.event.id).toBe('older');
    // Both shown a day ago: nothing is asked, and nothing was written.
    shown.set('older', hours(25));
    expect(askNow(slots, (id) => shown.get(id), now)).toBeNull();
  });

  // Codex's review, 2026-12-18: a concert never shown is asked for its own day, even in the slot
  // of one whose day is over.
  it('asks each concert for its own day: one new to a slot is asked alone', () => {
    const asked = own('asked', { date: '2026-12-19', startTime: '18:00' });
    const added = own('added', { date: '2026-12-19', startTime: '18:15' });
    const now = at('09:00');
    const slots = questionSlots([asked, added], now);
    const shown = new Map([['asked', now.getTime() - 30 * 60 * 60 * 1000]]);
    expect(askNow(slots, (id) => shown.get(id), now)?.concerts.map((one) => one.event.id)).toEqual([
      'added',
    ]);
  });
});
