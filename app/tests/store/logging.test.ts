// The logging actions of User Story 1 (T036 to T039): Events, Artists and Sabhas, Appearances,
// and Items with their Details, against the v1 handmade snapshot.

import { describe, expect, it, vi } from 'vitest';
import { fold } from '../../src/catalog/fold';
import {
  catalogValue,
  notApplicableValue,
  unknownValue,
  unresolvedValue,
  type SharedEntry,
} from '../../src/model';
import { createEvent, deleteEvent, editEvent, setStatus, today } from '../../src/store/events';
import {
  addItem,
  addItemFrom,
  discardItemDraft,
  readItemDraft,
  removeItem,
  repickItem,
  saveItemDraft,
  setDetail,
  setImprovised,
  setLayaVinyasam,
  setRagas,
} from '../../src/store/items';
import {
  addAppearance,
  createArtist,
  createSabha,
  editAppearance,
  findArtists,
  findSabhas,
  heldEntry,
} from '../../src/store/people';
import { listAppearances, listItems } from '../../src/store/queries';
import { RuleError, TOO_MANY_PRESENTERS } from '../../src/store/rules';
import { fixtureCatalog, freshDb, reopen } from '../helpers';

const v1 = fixtureCatalog('catalog-v1.json');
const song = (id: string) => v1.songByKritiId.get(id)!;

describe('Events', () => {
  it('starts a spot Concert today, Attended and touched', async () => {
    const db = freshDb();
    const event = await createEvent({ kind: 'concert' }, { db });
    expect(event).toMatchObject({
      date: today(),
      status: 'attended',
      source: 'spot',
      touched: true,
      title: null,
    });
    expect(await db.outbox.count()).toBe(1);
  });

  it('reads today from the phone clock, not UTC', () => {
    // 1 a.m. on 15 December in the phone's own time zone.
    expect(today(new Date(2026, 11, 15, 1, 0))).toBe('2026-12-15');
  });

  it('needs a title for a Lecdem and none for a Concert', async () => {
    const db = freshDb();
    await expect(createEvent({ kind: 'lecdem' }, { db })).rejects.toThrow(RuleError);
    await expect(createEvent({ kind: 'concert', title: 'x' }, { db })).rejects.toThrow(RuleError);
    const lecdem = await createEvent({ kind: 'lecdem', title: ' Ragas of Dikshitar ' }, { db });
    expect(lecdem.title).toBe('Ragas of Dikshitar');
    expect(await db.outbox.count()).toBe(1);
  });

  it('marks a planned Event touched on edit, and moves only along the allowed transitions', async () => {
    const db = freshDb();
    const planned = await createEvent({ kind: 'concert', source: 'plan' }, { db });
    expect(planned).toMatchObject({ status: 'planned', touched: false });

    const edited = await editEvent(planned.id, { startTime: '18:30' }, { db });
    expect(edited).toMatchObject({ status: 'planned', touched: true, startTime: '18:30' });

    await expect(setStatus(planned.id, 'planned', { db })).rejects.toThrow(RuleError);
    expect((await setStatus(planned.id, 'missed', { db })).status).toBe('missed');
    await expect(setStatus(planned.id, 'attended', { db })).rejects.toThrow(RuleError);
    expect((await setStatus(planned.id, 'planned', { db })).status).toBe('planned');
    expect((await setStatus(planned.id, 'attended', { db })).status).toBe('attended');
    expect((await setStatus(planned.id, 'planned', { db })).status).toBe('planned');
  });

  it('starting to log a Schedule Event marks it touched', async () => {
    const db = freshDb();
    const event = await createEvent({ kind: 'concert', source: 'schedule' }, { db });
    expect(event.touched).toBe(false);
    expect(await setStatus(event.id, 'attended', { db })).toMatchObject({ touched: true });
  });

  it('deletes an Event with its Appearances and Items, as tombstones', async () => {
    const db = freshDb();
    const event = await createEvent({ kind: 'concert' }, { db });
    const artist = await createArtist('T M Krishna', { db });
    await addAppearance(event.id, artist.id, { role: 'vocal' }, { db });
    await addItem(event.id, { title: 'Varnam' }, { db });

    await deleteEvent(event.id, { db });

    expect(await listItems(event.id, db)).toEqual([]);
    expect(await listAppearances(event.id, db)).toEqual([]);
    const removed = (await db.outbox.toArray()).filter((entry) => entry.op === 'remove');
    expect(removed.map((entry) => entry.table).sort()).toEqual(['appearances', 'events', 'items']);
    await expect(addItem(event.id, {}, { db })).rejects.toThrow(RuleError);
  });
});

describe('Artists, Sabhas and Appearances', () => {
  const shared = (id: string, name: string, aliases: string[] = []): SharedEntry => ({
    id,
    name,
    aliases,
    listVersion: 1,
  });

  it('finds own and shared names by their fold and Aliases, closest first', async () => {
    const db = freshDb();
    await db.sharedArtists.bulkPut([
      shared('s-sanjay', 'Sanjay Subrahmanyan', ['Sanjay Subramanian']),
      shared('s-akkarai', 'Akkarai Subhalakshmi'),
    ]);
    const own = await createArtist('Subhashree Thanikachalam', { db });
    expect(own.nameKey).toBe(fold('Subhashree Thanikachalam'));

    const found = await findArtists('subha', { db });
    expect(found.map((match) => match.name)).toEqual([
      'Subhashree Thanikachalam',
      'Akkarai Subhalakshmi',
    ]);
    expect((await findArtists('Subramanian', { db })).map((m) => m.id)).toEqual(['s-sanjay']);
    expect(await findArtists('', { db })).toEqual([]);
  });

  // The Maintainer's iPhone, 2026-11-09: Add Artist found nothing for "TM Krishna", billed all
  // Season, so the rasika could only make a new Artist by hand.
  it("offers the Season's billed names and Sabhas that no list holds yet, once each", async () => {
    const db = freshDb();
    const listed = (id: string, sabha: string, ...names: string[]) => ({
      id,
      version: 1,
      date: '2026-12-15',
      startTime: '16:00',
      sabha,
      kind: 'concert' as const,
      title: null,
      billed: names.map((name) => ({ name, role: null, group: null })),
      cancelled: false,
    });
    await db.sharedArtists.put(shared('s-sanjay', 'Sanjay Subrahmanyan'));
    await db.schedule.bulkPut([
      listed('a', 'Music Academy', 'TM Krishna', 'Sanjay Subrahmanyan', 'Akkarai Subbulakshmi'),
      listed('b', 'Narada Gana Sabha', 'TM Krishna', 's-sanjay'),
    ]);
    await createArtist('Akkarai Subbulakshmi', { db });

    const found = await findArtists('krish', { db });
    expect(found).toEqual([
      { id: expect.any(String), name: 'TM Krishna', aliases: [], shared: false, scheduled: true },
    ]);
    // A name a list holds, by its name or as a shared id, is offered as that entry only.
    expect((await findArtists('sanjay', { db })).map((m) => [m.id, m.scheduled])).toEqual([
      ['s-sanjay', undefined],
    ]);
    expect((await findArtists('akkarai', { db })).filter((m) => m.scheduled)).toEqual([]);
    expect((await findSabhas('narada', { db })).map((m) => m.name)).toEqual(['Narada Gana Sabha']);
    // Once made, it is the entry the picker gets, not a twin.
    // Told apart by the Role they are billed in most; after the names a list holds, at the same
    // closeness (the council, 2026-11-09).
    await db.schedule.bulkPut([
      {
        ...listed('c', 'Music Academy', 'Krishna Kumar'),
        billed: [{ name: 'Krishna Kumar', role: 'violin', group: null }],
      },
      {
        ...listed('d', 'Music Academy'),
        billed: [{ name: 'Krishna Kumar', role: 'violin', group: null }],
      },
      {
        ...listed('e', 'Music Academy'),
        billed: [{ name: 'Krishna Kumar', role: 'vocal', group: null }],
      },
    ]);
    const kk = await createArtist('Krishnan', { db });
    expect((await findArtists('krish', { db })).map((m) => [m.name, m.billedAs])).toEqual([
      ['Krishnan', undefined],
      ['Krishna Kumar', 'violin'],
      ['TM Krishna', undefined],
    ]);
    await db.artists.delete(kk.id);
    await db.schedule.bulkDelete(['c', 'd', 'e']);
    expect(await heldEntry('artist', 'tm krishna', db)).toBeNull();
    const made = await createArtist('TM Krishna', { db });
    expect(await heldEntry('artist', 'TM Krishna', db)).toEqual({
      id: made.id,
      name: 'TM Krishna',
    });
    expect((await findArtists('krish', { db })).map((m) => [m.id, m.scheduled])).toEqual([
      [made.id, undefined],
    ]);
  });

  it('offers an own entry the Maintainer promoted once, as the shared one', async () => {
    const db = freshDb();
    await db.sharedSabhas.put(shared('s-academy', 'Music Academy', ['Madras Music Academy']));
    const own = await createSabha('The Music Academy', { db });
    await db.links.put({ id: 'l1', ownTable: 'sabha', ownId: own.id, sharedId: 's-academy' });

    const found = await findSabhas('academy', { db });
    expect(found).toEqual([
      { id: 's-academy', name: 'Music Academy', aliases: ['Madras Music Academy'], shared: true },
    ]);
  });

  it('gives a previously logged Artist a new Appearance, not a new Artist', async () => {
    const db = freshDb();
    const first = await createEvent({ kind: 'concert', date: '2026-12-10' }, { db });
    const second = await createEvent({ kind: 'concert', date: '2026-12-11' }, { db });
    const artist = await createArtist('Ranjani', { db });
    await addAppearance(first.id, artist.id, { role: 'vocal' }, { db });

    const [match] = await findArtists('ranj', { db });
    await addAppearance(second.id, match!.id, { role: 'vocal', colourPrimary: 'red' }, { db });

    expect(await db.artists.count()).toBe(1);
    const [appearance] = await listAppearances(second.id, db);
    expect(appearance).toMatchObject({ artistId: artist.id, colourPrimary: 'red', position: 1 });
    expect(appearance?.artist?.name).toBe('Ranjani');
  });

  it('keeps billing order, Roles and Colours, and checks the Colours', async () => {
    const db = freshDb();
    const event = await createEvent({ kind: 'concert' }, { db });
    const names = ['Vocalist', 'Violinist', 'Mridangist'];
    const artists = await Promise.all(names.map((name) => createArtist(name, { db })));
    await addAppearance(event.id, artists[0]!.id, { role: 'vocal' }, { db });
    const violin = await addAppearance(event.id, artists[1]!.id, {}, { db });
    await addAppearance(event.id, artists[2]!.id, { role: 'mridangam' }, { db });

    // Colours can be set later, at any time.
    await editAppearance(
      violin.id,
      { role: 'violin', colourPrimary: 'blue', colourSecondary: 'white' },
      { db },
    );
    await expect(
      editAppearance(violin.id, { colourPrimary: 'unknown', colourSecondary: 'white' }, { db }),
    ).rejects.toThrow(RuleError);

    const listed = await listAppearances(event.id, db);
    expect(listed.map((a) => [a.position, a.role, a.colourPrimary, a.colourSecondary])).toEqual([
      [1, 'vocal', null, null],
      [2, 'violin', 'blue', 'white'],
      [3, 'mridangam', null, null],
    ]);
  });

  it('allows at most six presenters at a Lecdem', async () => {
    const db = freshDb();
    const lecdem = await createEvent({ kind: 'lecdem', title: 'Pallavi singing' }, { db });
    for (const name of ['A', 'B', 'C', 'D', 'E', 'F']) {
      const artist = await createArtist(name, { db });
      await addAppearance(lecdem.id, artist.id, { role: 'presenter' }, { db });
    }
    const seventh = await createArtist('G', { db });
    const before = await db.outbox.count();
    await expect(
      addAppearance(lecdem.id, seventh.id, { role: 'presenter' }, { db }),
    ).rejects.toThrow(TOO_MANY_PRESENTERS);
    expect(await db.outbox.count()).toBe(before);
    // Given the Role later, a 7th is refused too.
    const violin = await addAppearance(lecdem.id, seventh.id, { role: 'violin' }, { db });
    await expect(editAppearance(violin.id, { role: 'presenter' }, { db })).rejects.toThrow(
      TOO_MANY_PRESENTERS,
    );
    expect((await db.appearances.get(violin.id))?.role).toBe('violin');
  });
});

describe('Items', () => {
  async function concertWithItem() {
    const db = freshDb();
    const event = await createEvent({ kind: 'concert' }, { db });
    const item = await addItem(event.id, {}, { db });
    return { db, event, item };
  }

  it('adds Items at the end of the running order, with no Composition', async () => {
    const { db, event, item } = await concertWithItem();
    const second = await addItem(event.id, { title: 'Thani' }, { db });
    expect([item.position, second.position]).toEqual([1, 2]);
    expect(second).toMatchObject({
      compositionKey: null,
      ragas: [],
      tala: unknownValue(),
      nadai: notApplicableValue(),
    });
  });

  it('fills in a picked Composition as catalog values', async () => {
    const { db, item } = await concertWithItem();
    const picked = await repickItem(item.id, { kind: 'song', song: song('c0004') }, { db });
    expect(picked).toMatchObject({
      compositionKey: 'c0004',
      title: 'Kamakshi',
      form: catalogValue('kriti', 'Kriti'),
      ragas: [catalogValue('Bhairavi', 'Bhairavi')],
      tala: catalogValue('misra chapu', 'Misra Chapu'),
      composer: catalogValue('shyaama shaastri', 'Syama Sastri'),
      language: catalogValue('Sanskrit', 'Sanskrit'),
      subject: catalogValue('Kamakshi', 'Kamakshi'),
    });
    // A song the catalog knows less of: no composer, so "?".
    const thillana = await repickItem(item.id, { kind: 'song', song: song('c0015') }, { db });
    expect(thillana.composer).toEqual(unknownValue());
  });

  it('makes a changed Detail an Override, with no confirmation, and back again', async () => {
    const { db, item } = await concertWithItem();
    await repickItem(item.id, { kind: 'song', song: song('c0004') }, { db });
    const options = { db, catalog: v1 };

    // Sung in Todi, not the catalog's Bhairavi (US1 scenario 3).
    const todi = await setRagas(item.id, [catalogValue('Todi', 'Todi')], options);
    expect(todi.ragas).toEqual([{ state: 'override', key: 'Todi', text: 'Todi', guess: false }]);
    const back = await setRagas(item.id, [catalogValue('Bhairavi', 'Bhairavi')], options);
    expect(back.ragas[0]?.state).toBe('catalog');

    const tala = await setDetail(item.id, 'tala', catalogValue('adi', 'Adi'), options);
    expect(tala.tala.state).toBe('override');
    const nadai = await setDetail(item.id, 'nadai', catalogValue('khanda', 'khanda'), options);
    expect(nadai.nadai).toMatchObject({ state: 'override', key: 'khanda' });
  });

  it('keeps "?", Not applicable, a Guess and free text exactly as entered', async () => {
    const { db, item } = await concertWithItem();
    await repickItem(item.id, { kind: 'song', song: song('c0004') }, { db });
    const options = { db, catalog: v1 };

    await setDetail(item.id, 'composer', unknownValue(), options);
    await setDetail(item.id, 'subject', notApplicableValue(), options);
    await setDetail(item.id, 'language', unresolvedValue('Sourashtra'), options);
    await setDetail(
      item.id,
      'tala',
      { ...catalogValue('misra chapu', 'Misra Chapu'), guess: true },
      options,
    );

    const stored = (await db.items.get(item.id))!;
    expect(stored.composer).toEqual(unknownValue());
    expect(stored.subject).toEqual(notApplicableValue());
    expect(stored.language).toEqual(unresolvedValue('Sourashtra'));
    expect(stored.tala).toEqual({
      state: 'catalog',
      key: 'misra chapu',
      text: 'Misra Chapu',
      guess: true,
    });
    await expect(
      setDetail(item.id, 'tala', { ...unknownValue(), guess: true }, options),
    ).rejects.toThrow(RuleError);
  });

  it('keeps several Ragas in order', async () => {
    const { db, item } = await concertWithItem();
    const ragamalika = await repickItem(item.id, { kind: 'song', song: song('c0016') }, { db });
    expect(ragamalika.ragas.map((raga) => raga.key)).toEqual(['Saveri', 'Mohanam', 'Kalyani']);
    const reordered = await setRagas(
      item.id,
      [ragamalika.ragas[2]!, ragamalika.ragas[0]!, unresolvedValue('Behag')],
      { db, catalog: v1 },
    );
    expect(reordered.ragas.map((raga) => [raga.state, raga.text])).toEqual([
      ['override', 'Kalyani'],
      ['override', 'Saveri'],
      ['unresolved', 'Behag'],
    ]);
  });

  it('logs an RTP: no Composition, Ragas in order, tala and Nadai, Composer Not applicable', async () => {
    const { db, event } = await concertWithItem();
    // As the app makes one: RTP picked as the Item's first pick.
    const rtp = await addItemFrom(event.id, { kind: 'form', form: 'rtp' }, { db });
    expect(rtp).toMatchObject({
      compositionKey: null,
      form: { key: 'rtp' },
      ragas: [unknownValue()],
      nadai: unknownValue(),
      composer: notApplicableValue(),
    });
    const options = { db, catalog: v1 };
    await setRagas(
      rtp.id,
      [catalogValue('Todi', 'Todi'), catalogValue('Kalyani', 'Kalyani')],
      options,
    );
    await setDetail(rtp.id, 'tala', catalogValue('adi', 'Adi'), options);
    await setDetail(rtp.id, 'nadai', catalogValue('tisra', 'tisra'), options);
    // Whoever wrote the pallavi counts as a Composer like any other (FR-041).
    const filled = await setDetail(
      rtp.id,
      'composer',
      catalogValue('tyaagaraaja', 'Tyagaraja'),
      options,
    );
    expect(filled.composer.state).toBe('catalog');
    expect(filled.ragas.map((raga) => raga.key)).toEqual(['Todi', 'Kalyani']);

    await expect(setRagas(rtp.id, [], options)).rejects.toThrow(RuleError);
    await expect(
      setDetail(rtp.id, 'nadai', catalogValue('sixfold', 'sixfold'), options),
    ).rejects.toThrow(RuleError);
  });

  it('records a Layavinyasam on the Item it followed, and Manodharma parts in concert order', async () => {
    const { db, item } = await concertWithItem();
    await repickItem(item.id, { kind: 'song', song: song('c0001') }, { db });
    const laya = await setLayaVinyasam(
      item.id,
      { nadais: [catalogValue('khanda', 'khanda')], note: 'with ghatam' },
      { db },
    );
    expect(laya.layaVinyasam).toEqual({
      nadais: [catalogValue('khanda', 'khanda')],
      note: 'with ghatam',
    });

    const heard = await setImprovised(
      item.id,
      [
        { kind: 'kalpana_swaram', ragas: [] },
        { kind: 'alapana', ragas: [] },
        { kind: 'niraval', ragas: [catalogValue('Kalyani', 'Kalyani')] },
      ],
      { db },
    );
    expect(heard.improvised.map((detail) => detail.kind)).toEqual([
      'alapana',
      'niraval',
      'kalpana_swaram',
    ]);
  });
});

describe('creating an Item from its first pick (eng D3, design D12)', () => {
  async function concert() {
    const db = freshDb();
    const event = await createEvent({ kind: 'concert' }, { db });
    return { db, event };
  }

  it('fills a picked song in one transaction, one outbox entry', async () => {
    const { db, event } = await concert();
    const before = await db.outbox.count();
    const item = await addItemFrom(event.id, { kind: 'song', song: song('c0004') }, { db });
    expect(item).toMatchObject({
      position: 1,
      compositionKey: 'c0004',
      title: 'Kamakshi',
      ragas: [catalogValue('Bhairavi', 'Bhairavi')],
      composer: catalogValue('shyaama shaastri', 'Syama Sastri'),
      nadai: notApplicableValue(),
    });
    expect(await db.outbox.count()).toBe(before + 1);
  });

  it('starts an Item with only its Raga', async () => {
    const { db, event } = await concert();
    const raga = v1.ragaByKey.get('Bhairavi')!;
    const item = await addItemFrom(event.id, { kind: 'raga', raga }, { db });
    expect(item).toMatchObject({
      compositionKey: null,
      title: '',
      ragas: [catalogValue('Bhairavi', 'Bhairavi')],
      tala: unknownValue(),
    });
  });

  it('starts the special forms, "? Don\'t know" and typed text', async () => {
    const { db, event } = await concert();
    const rtp = await addItemFrom(event.id, { kind: 'form', form: 'rtp' }, { db });
    expect(rtp).toMatchObject({
      title: 'RTP',
      form: catalogValue('rtp', 'RTP'),
      ragas: [unknownValue()],
      composer: notApplicableValue(),
    });
    const viruttam = await addItemFrom(event.id, { kind: 'form', form: 'viruttam' }, { db });
    expect(viruttam).toMatchObject({
      title: 'Viruttam',
      form: catalogValue('viruttam', 'Viruttam'),
      tala: notApplicableValue(),
    });
    const medley = await addItemFrom(event.id, { kind: 'form', form: 'medley' }, { db });
    expect(medley).toMatchObject({ title: 'Medley', tala: unknownValue() });
    const unknown = await addItemFrom(event.id, { kind: 'unknown' }, { db });
    expect(unknown).toMatchObject({ title: '?', compositionKey: null, ragas: [] });
    const typed = await addItemFrom(event.id, { kind: 'typed', text: ' Bhavayami ' }, { db });
    expect(typed).toMatchObject({ title: 'Bhavayami', compositionKey: null });
    expect((await listItems(event.id, db)).map((item) => item.position)).toEqual([1, 2, 3, 4, 5]);
    await expect(addItemFrom(event.id, { kind: 'typed', text: '  ' }, { db })).rejects.toThrow(
      RuleError,
    );
  });

  it('creates nothing when the write fails', async () => {
    const { db, event } = await concert();
    db.items.hook('creating', () => {
      throw new Error('disk full');
    });
    await expect(
      addItemFrom(event.id, { kind: 'song', song: song('c0001') }, { db }),
    ).rejects.toThrow('disk full');
    expect(await db.items.count()).toBe(0);
    expect(await db.outbox.count()).toBe(1);
  });

  it('keeps typed text across a restart before the pick', async () => {
    const start = await concert();
    const { event } = start;
    let { db } = start;
    await saveItemDraft({ id: 'draft-1', eventId: event.id, text: 'Bhava' }, { db });
    db = reopen(db);
    expect(await readItemDraft(event.id, { db })).toMatchObject({ id: 'draft-1', text: 'Bhava' });
    expect(await listItems(event.id, db)).toEqual([]);
    await discardItemDraft(event.id, { db });
    expect(await readItemDraft(event.id, { db })).toBeNull();
  });

  it('consumes the draft with the pick, and a replay after a restart adds nothing', async () => {
    const start = await concert();
    const { event } = start;
    let { db } = start;
    await saveItemDraft({ id: 'draft-1', eventId: event.id, text: 'Kama' }, { db });
    const item = await addItemFrom(
      event.id,
      { kind: 'song', song: song('c0004') },
      { db, id: 'draft-1' },
    );
    expect(item.id).toBe('draft-1');
    expect(await readItemDraft(event.id, { db })).toBeNull();

    db = reopen(db);
    const again = await addItemFrom(
      event.id,
      { kind: 'song', song: song('c0004') },
      { db, id: 'draft-1' },
    );
    expect(again).toEqual(item);
    expect(await listItems(event.id, db)).toHaveLength(1);
  });

  it('never writes a consumed draft back, so a late page-hide cannot revive it', async () => {
    const { db, event } = await concert();
    await saveItemDraft({ id: 'draft-1', eventId: event.id, text: 'Kama' }, { db });
    await addItemFrom(event.id, { kind: 'song', song: song('c0004') }, { db, id: 'draft-1' });

    // The pagehide handler still holds the old draft and fires after the pick committed.
    await saveItemDraft({ id: 'draft-1', eventId: event.id, text: 'Kama' }, { db });

    expect(await readItemDraft(event.id, { db })).toBeNull();
  });

  it('discards a stored draft whose id an Item already has', async () => {
    const { db, event } = await concert();
    await addItemFrom(event.id, { kind: 'unknown' }, { db, id: 'draft-1' });
    // Written by an older build, before saveItemDraft checked.
    await db.meta.put({
      key: `itemDraft:${event.id}`,
      value: { id: 'draft-1', eventId: event.id, text: 'Kama', at: new Date().toISOString() },
    });

    expect(await readItemDraft(event.id, { db })).toBeNull();
    expect(await db.meta.get(`itemDraft:${event.id}`)).toBeUndefined();
  });

  it('replays a pick only onto a live Item of the same Event, never a tombstone or another', async () => {
    const { db, event } = await concert();
    const other = await createEvent({ kind: 'concert' }, { db });
    const elsewhere = await addItemFrom(other.id, { kind: 'unknown' }, { db, id: 'taken' });
    await expect(
      addItemFrom(event.id, { kind: 'typed', text: 'Bhavayami' }, { db, id: 'taken' }),
    ).rejects.toThrow(RuleError);
    expect(await db.items.get('taken')).toEqual(elsewhere);

    const gone = await addItemFrom(event.id, { kind: 'unknown' }, { db, id: 'gone' });
    await removeItem(gone.id, { db });
    await expect(
      addItemFrom(event.id, { kind: 'typed', text: 'Bhavayami' }, { db, id: 'gone' }),
    ).rejects.toThrow(RuleError);
    expect(await listItems(event.id, db)).toEqual([]);
  });
});

describe("changing an Item's pick (repickItem)", () => {
  async function itemFromSong() {
    const db = freshDb();
    const event = await createEvent({ kind: 'concert' }, { db });
    const item = await addItemFrom(event.id, { kind: 'song', song: song('c0004') }, { db });
    await setLayaVinyasam(item.id, { nadais: [], note: 'tisram' }, { db });
    return { db, event, item: (await db.items.get(item.id))! };
  }

  it('turns a song into an RTP in one write, with no Composition', async () => {
    const { db, item } = await itemFromSong();
    const before = await db.outbox.count();
    const rtp = await repickItem(item.id, { kind: 'form', form: 'rtp' }, { db, catalog: v1 });
    expect(rtp).toMatchObject({
      compositionKey: null,
      title: 'RTP',
      form: catalogValue('rtp', 'RTP'),
      composer: notApplicableValue(),
      tala: unknownValue(),
      language: unknownValue(),
    });
    // The song's Raga came from the catalog; the RTP starts with "?" in its place.
    expect(rtp.ragas).toEqual([unknownValue()]);
    expect(rtp.layaVinyasam).toEqual({ nadais: [], note: 'tisram' });
    // One transaction: one outbox entry replaced, nothing half-written.
    expect(await db.outbox.count()).toBe(before);
  });

  it('clears the old song\'s Composition and Details when a Raga, text or "?" is picked', async () => {
    const { db, item } = await itemFromSong();
    const raga = v1.ragaByKey.get('Todi')!;
    const byRaga = await repickItem(item.id, { kind: 'raga', raga }, { db, catalog: v1 });
    expect(byRaga).toMatchObject({
      compositionKey: null,
      title: '',
      ragas: [catalogValue('Todi', 'Todi')],
      composer: unknownValue(),
      tala: unknownValue(),
    });

    const again = await addItemFrom(byRaga.eventId, { kind: 'song', song: song('c0004') }, { db });
    const typed = await repickItem(again.id, { kind: 'typed', text: 'Bhavayami' }, { db });
    expect(typed).toMatchObject({ compositionKey: null, title: 'Bhavayami', ragas: [] });
    const unknown = await repickItem(again.id, { kind: 'unknown' }, { db });
    expect(unknown).toMatchObject({ compositionKey: null, title: '?' });
  });

  it("keeps what the rasika changed from the old song's values", async () => {
    const { db, item } = await itemFromSong();
    await setDetail(item.id, 'tala', unresolvedValue('Khanda Chapu'), { db, catalog: v1 });
    const changed = await repickItem(item.id, { kind: 'unknown' }, { db, catalog: v1 });
    expect(changed.tala).toEqual(unresolvedValue('Khanda Chapu'));
    expect(changed.composer).toEqual(unknownValue());
  });

  it('A9: is one transaction: a write failing after the Item is stored leaves nothing changed', async () => {
    const { db, item } = await itemFromSong();
    const meta = await db.meta.toArray();
    const outbox = await db.outbox.toArray();
    // The last write of the repick, after the Item and the logging note.
    const fail = () => {
      throw new Error('disk full');
    };
    db.outbox.hook('creating', fail);
    db.outbox.hook('updating', fail);
    // A minute later, so a logging note written by the repick would differ from the one stored.
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(Date.now() + 60_000);
    await expect(
      repickItem(item.id, { kind: 'form', form: 'rtp' }, { db, catalog: v1 }),
    ).rejects.toThrow('disk full');
    vi.useRealTimers();
    db.outbox.hook('creating').unsubscribe(fail);
    db.outbox.hook('updating').unsubscribe(fail);

    expect(await db.items.get(item.id)).toEqual(item);
    expect(await db.meta.toArray()).toEqual(meta);
    expect(await db.outbox.toArray()).toEqual(outbox);
  });
});

describe('creates retried with their own id', () => {
  it('a create retried with an id a deleted record holds is refused, never handed back', async () => {
    const db = freshDb();
    const event = await createEvent({ kind: 'concert' }, { db, id: 'c1' });
    await deleteEvent(event.id, { db });
    await expect(createEvent({ kind: 'concert' }, { db, id: 'c1' })).rejects.toThrow(RuleError);

    const artist = await createArtist('Sanjay', { db, id: 'a1' });
    await db.artists.put({ ...artist, deletedAt: new Date().toISOString() });
    await expect(createArtist('Sanjay', { db, id: 'a1' })).rejects.toThrow(RuleError);
    // A live one is still handed back: the retry of a create that did commit.
    expect((await createSabha('Music Academy', { db, id: 's1' })).id).toBe('s1');
    expect((await createSabha('Music Academy', { db, id: 's1' })).id).toBe('s1');
  });
});
