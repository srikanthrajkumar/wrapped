// Required test (T091; constitution IV, catalog updates): what Recap counts from a log. The log
// goes through the store's own writes, and the catalog upgrade is the app's own.

import { describe, expect, it } from 'vitest';
import { upgradeCatalog } from '../../src/catalog/upgrade';
import {
  catalogValue,
  notApplicableValue,
  unknownValue,
  unresolvedValue,
  type DetailValue,
} from '../../src/model';
import type { ComposerTable } from '../../src/recap/composer-dates';
import { countFigures } from '../../src/recap/figures';
import type { Figures } from '../../src/recap/figures-types';
import { readLog } from '../../src/recap/log';
import type { WrappedDB } from '../../src/store/db';
import { createEvent, deleteEvent } from '../../src/store/events';
import { addItem, removeItem, setDetail, setRagas } from '../../src/store/items';
import { addAppearance, createArtist, createSabha } from '../../src/store/people';
import { fixtureCatalog, freshDb, marked, type RawCatalog } from '../helpers';

const v1 = fixtureCatalog('catalog-v1.json');
const v2 = fixtureCatalog('catalog-v2.json');

const TABLE: ComposerTable = {
  composers: {
    tyaagaraaja: { born: 1767, died: 1847 },
    'sample alias': { as: 'tyaagaraaja' },
  },
};

const raga = (name: string) => catalogValue(name, name);

async function concert(db: WrappedDB, date = '2026-12-14', startTime: string | null = null) {
  return createEvent({ kind: 'concert', date, startTime }, { db });
}

async function song(
  db: WrappedDB,
  eventId: string,
  ragas: DetailValue[],
  details: { composer?: DetailValue; subject?: DetailValue; title?: string } = {},
) {
  const item = await addItem(eventId, { title: details.title ?? 'Sample song' }, { db });
  await setRagas(item.id, ragas, { db });
  if (details.composer) await setDetail(item.id, 'composer', details.composer, { db });
  if (details.subject) await setDetail(item.id, 'subject', details.subject, { db });
  return item;
}

async function figures(db: WrappedDB, catalog = v2, table = TABLE): Promise<Figures> {
  return countFigures(await readLog(db), catalog, table)!;
}

const counts = (rows: { name: string; n: number }[]) => rows.map(({ name, n }) => [name, n]);

describe('Ragas', () => {
  it('counts Linked ragas together once the catalog links them', async () => {
    const db = freshDb();
    const event = await concert(db);
    await upgradeCatalog(v1, { db });
    for (const name of ['Pantuvarali', 'Kamavardhini', 'Kamavardhini', 'Todi', 'Todi']) {
      await song(db, event.id, [raga(name)]);
    }
    expect(counts((await figures(db, v1)).ragas)).toEqual([
      ['Kamavardhini', 2],
      ['Todi', 2],
      ['Pantuvarali', 1],
    ]);

    await upgradeCatalog(v2, { db });

    // One count, under the name logged most often, with the other kept beside it.
    const { ragas } = await figures(db, v2);
    expect(counts(ragas)).toEqual([
      ['Kamavardhini', 3],
      ['Todi', 2],
    ]);
    expect(ragas.map(({ others }) => others)).toEqual([['Pantuvarali'], []]);
  });

  it('keeps the other name of a Linked pair only when both were logged', async () => {
    const pair = async (...logged: (DetailValue | DetailValue[])[]) => {
      const db = freshDb();
      const event = await concert(db);
      for (const one of logged) await song(db, event.id, [one].flat());
      return (await figures(db)).ragas.map(({ name, others, n }) => [name, others, n]);
    };
    const [one, two] = [raga('Pantuvarali'), raga('Kamavardhini')];
    expect(await pair(one, one)).toEqual([['Pantuvarali', [], 2]]);
    expect(await pair(one, two, two)).toEqual([['Kamavardhini', ['Pantuvarali'], 3]]);
    // Logged as often: the first logged leads.
    expect(await pair(two, one)).toEqual([['Kamavardhini', ['Pantuvarali'], 2]]);
    // Both on one song.
    expect(await pair([one, two])).toEqual([['Pantuvarali', ['Kamavardhini'], 1]]);
    // Two spellings typed are one name.
    expect(await pair(unresolvedValue('Sample Rāga'), unresolvedValue('sample raga'))).toEqual([
      ['Sample Rāga', [], 2],
    ]);
  });

  it('counts a song in several Ragas for none of them, but all the rest of it', async () => {
    const db = freshDb();
    const event = await concert(db);
    const ragas = ['Todi', 'Kalyani', 'Todi', 'Pantuvarali', 'Kamavardhini'].map(raga);
    const composer = catalogValue('tyaagaraaja', 'Tyagaraja');
    await song(db, event.id, ragas, { composer, subject: raga('Rama') });

    const counted = await figures(db);

    expect(counted.ragas).toEqual([]);
    expect(counted.items).toBe(1);
    expect(counts(counted.composers)).toEqual([['Tyagaraja', 1]]);
    expect(counts(counted.topics)).toEqual([['Rama', 1]]);
    // Logged, and in the cloth, each once.
    expect(counted.known.raga).toEqual({ songs: 1, of: 1 });
    expect(counted.season).toEqual([[['todi', 'kalyani', 'pantuvarali']]]);
  });

  it('shows the name in the catalog now, not the one saved, and a typed name as typed', async () => {
    const db = freshDb();
    const event = await concert(db);
    await song(db, event.id, [catalogValue('Todi', 'An older spelling')]);
    await song(db, event.id, [unresolvedValue('My own spelling')]);
    const renamed = fixtureCatalog('catalog-v2.json', ({ ragas }) => {
      ragas.display[ragas.key.indexOf('Todi')] = 'Hanumatodi';
    });
    const names = (catalog: typeof v2 | null) =>
      readLog(db).then((log) => countFigures(log, catalog, TABLE)!.ragas.map(({ name }) => name));

    expect(await names(renamed)).toEqual(['Hanumatodi', 'My own spelling']);
    // With no catalog loaded, what was saved.
    expect(await names(null)).toEqual(['An older spelling', 'My own spelling']);
  });

  it('skips Unknown and Not applicable, and counts a Guess, an Override and a typed value', async () => {
    const db = freshDb();
    const event = await concert(db);
    await song(db, event.id, [unknownValue()]);
    await song(db, event.id, [unresolvedValue('Unknown')]);
    await song(db, event.id, []);
    await song(db, event.id, [{ ...raga('Todi'), guess: true }]);
    await song(db, event.id, [{ ...raga('Todi'), state: 'override' }]);
    await song(db, event.id, [unresolvedValue('Sample Rāga')]);
    await song(db, event.id, [unresolvedValue('sample raga')]);
    await song(db, event.id, [unresolvedValue('மோகனம்')]);
    await song(db, event.id, [unresolvedValue('கல்யாணி')]);

    const { ragas, items } = await figures(db);

    // Typed twice with other accents and case is one Raga; two in Tamil stay two.
    expect(counts(ragas)).toEqual([
      ['Sample Rāga', 2],
      ['Todi', 2],
      ['கல்யாணி', 1],
      ['மோகனம்', 1],
    ]);
    expect(items).toBe(9);
  });

  it('counts the ragamalikas a rare Raga is part of', async () => {
    const db = freshDb();
    const event = await concert(db);
    await song(db, event.id, [raga('Kalyani')], { title: 'Sample title' });
    const inCatalog = v2.songs.filter(
      (one) =>
        one.raga?.groupKey === 'kalyani' ||
        one.ragamalika.some((member) => member.groupKey === 'kalyani'),
    ).length;

    const { rare, catalogSongs } = await figures(db, fixtureCatalog('catalog-v2.json', marked()));

    expect(v2.songs.some((one) => one.ragamalika.some((r) => r.key === 'Kalyani'))).toBe(true);
    expect(rare).toEqual([
      { key: 'kalyani', name: 'Kalyani', songs: inCatalog, heard: ['Sample title'] },
    ]);
    expect(catalogSongs).toBe(v2.songs.length);
  });

  it('calls a Raga rare up to 25 songs in the catalog, and not at 26', async () => {
    const db = freshDb();
    await song(db, (await concert(db)).id, [raga('Kalyani')]);
    const book = fixtureCatalog('catalog-v2.json', marked());
    const others = book.songs.filter(
      (one) => ![one.raga, ...one.ragamalika].some((of) => of?.groupKey === 'kalyani'),
    );
    const one = book.songs.find((one) => one.raga?.groupKey === 'kalyani')!;
    const rare = async (songs: number) => {
      const catalog = { ...book, songs: [...others, ...Array<typeof one>(songs).fill(one)] };
      return (await figures(db, catalog)).rare.map(({ songs }) => songs);
    };
    expect(await rare(25)).toEqual([25]);
    expect(await rare(26)).toEqual([]);
  });

  it('has a rarest Raga only from a catalog that marks the doubtful names, and never one of them', async () => {
    const db = freshDb();
    const event = await concert(db);
    for (const name of ['Kalyani', 'Todi', 'Saveri', 'Bhairavi', 'Pantuvarali']) {
      await song(db, event.id, [raga(name)]);
    }
    const rare = async (change?: Parameters<typeof fixtureCatalog>[1]) =>
      (await figures(db, fixtureCatalog('catalog-v2.json', change))).rare.map(({ name }) => name);

    const all = ['Bhairavi', 'Kalyani', 'Pantuvarali', 'Saveri', 'Todi'];
    expect((await rare(marked())).sort()).toEqual(all);
    // Neither column, or one of the two.
    expect(await rare()).toEqual([]);
    const only = (column: 'kind' | 'unsure') => (raw: RawCatalog) => {
      marked()(raw);
      delete raw.ragas[column === 'kind' ? 'unsure' : 'kind'];
    };
    expect(await rare(only('kind'))).toEqual([]);
    expect(await rare(only('unsure'))).toEqual([]);
    // Two in one name, no Raga, one waiting for a ruling, and one Linked to one that is.
    const doubtful = marked({ Todi: 'joined', Saveri: 'none' }, ['Bhairavi', 'Kamavardhini']);
    expect(await rare(doubtful)).toEqual(['Kalyani']);
  });
});

describe('what is counted', () => {
  it('leaves out Lecdems, Events not heard, and what was deleted', async () => {
    const db = freshDb();
    const heard = await concert(db);
    await song(db, heard.id, [raga('Todi')]);
    const gone = await song(db, heard.id, [raga('Saveri')]);
    await removeItem(gone.id, { db });
    const lecdem = await createEvent(
      {
        kind: 'lecdem',
        date: '2026-12-15',
        title: 'Sample',
        sabhaId: (await createSabha('Sample Sabha', { db })).id,
      },
      { db },
    );
    await song(db, lecdem.id, [raga('Bhairavi')], {
      composer: catalogValue('tyaagaraaja', 'Tyagaraja'),
      subject: raga('Rama'),
    });
    const presenter = await createArtist('Sample Presenter', { db });
    await addAppearance(lecdem.id, presenter.id, { colourPrimary: 'red' }, { db });
    await createEvent({ kind: 'concert', date: '2026-12-16', source: 'plan' }, { db });

    const counted = await figures(db);

    expect(counted).toMatchObject({
      heard: { concert: 1, dance: 0, harikatha: 0 },
      items: 1,
      range: '14 Dec 2026',
      season: [[['todi']]],
      composers: [],
      topics: [],
      sabhas: [],
      outfitsSeen: 0,
    });
    expect(counts(counted.ragas)).toEqual([['Todi', 1]]);
  });

  it('counts a Shortlisted Event once it holds an Item, and never a deleted one', async () => {
    const db = freshDb();
    const listed = await createEvent(
      { kind: 'concert', date: '2026-12-14', source: 'plan' },
      { db },
    );
    await song(db, listed.id, [raga('Todi')]);
    // Adding a song marks it Attended here; one from another phone may arrive the other way.
    await db.events.update(listed.id, { status: 'planned' });
    const gone = await concert(db, '2026-12-15');
    await song(db, gone.id, [raga('Bhairavi')]);
    await deleteEvent(gone.id, { db });

    const counted = await figures(db);

    expect(counted).toMatchObject({ heard: { concert: 1 }, items: 1, range: '14 Dec 2026' });
    expect(counts(counted.ragas)).toEqual([['Todi', 1]]);
  });

  it('counts an Artist once at an Event however many Roles they had, with the colour logged', async () => {
    const db = freshDb();
    const artist = await createArtist('Sample Artist', { db });
    const both = await concert(db);
    await addAppearance(both.id, artist.id, { role: 'vocal' }, { db });
    await addAppearance(both.id, artist.id, { role: 'violin', colourPrimary: 'red' }, { db });
    // The colour logged with the first Role, and not with the second.
    const other = await createArtist('Another Artist', { db });
    await addAppearance(both.id, other.id, { role: 'vocal', colourPrimary: 'red' }, { db });
    await addAppearance(both.id, other.id, { role: 'violin' }, { db });

    const once = await figures(db);
    // Seen at one Event, so not among those seen most.
    expect(once.artists).toEqual([]);
    expect(once).toMatchObject({ outfitsSeen: 2, outfits: 2, colours: [{ colour: 'red', n: 2 }] });

    await addAppearance((await concert(db, '2026-12-15')).id, artist.id, {}, { db });
    expect(counts((await figures(db)).artists)).toEqual([['Sample Artist', 2]]);
  });

  // The Maintainer, 26 Dec 2026: "Count all three" (T125).
  it('counts a Dance and a Harikatha as a Concert, and a Group by its members', async () => {
    const db = freshDb();
    const sabhaId = (await createSabha('Sample Sabha', { db })).id;
    const [one, two, teller] = [
      await createArtist('Sample Dancer One', { db }),
      await createArtist('Sample Dancer Two', { db }),
      await createArtist('Sample Storyteller', { db }),
    ];
    const group = 'Sample Sisters';
    for (const [kind, date, name] of [
      ['concert', '2026-12-14', 'Todi'],
      ['dance', '2026-12-15', 'Todi'],
      ['harikatha', '2026-12-16', 'Saveri'],
      ['dance', '2026-12-17', 'Bhairavi'],
    ] as const) {
      const title = kind === 'concert' ? undefined : 'Sample';
      const event = await createEvent({ kind, date, title, sabhaId }, { db });
      await song(db, event.id, [raga(name)], {
        composer: catalogValue('tyaagaraaja', 'Tyagaraja'),
        subject: raga('Rama'),
      });
      if (kind === 'dance') {
        await addAppearance(event.id, one.id, { group, colourPrimary: 'red' }, { db });
        await addAppearance(event.id, two.id, { group, colourPrimary: 'blue' }, { db });
      }
      if (kind === 'harikatha') {
        await addAppearance(event.id, teller.id, { colourPrimary: 'red' }, { db });
        await addAppearance(event.id, one.id, {}, { db });
      }
    }

    const counted = await figures(db);

    expect(counted).toMatchObject({
      heard: { concert: 1, dance: 2, harikatha: 1 },
      items: 4,
      range: '14–17 Dec 2026',
      season: [[['todi']], [['todi']], [['saveri']], [['bhairavi']]],
      sabhas: [{ name: 'Sample Sabha', n: 4 }],
      outfits: 5,
      outfitsSeen: 6,
      colours: [
        { colour: 'red', n: 3 },
        { colour: 'blue', n: 2 },
      ],
    });
    expect(counts(counted.ragas)).toEqual([
      ['Todi', 2],
      ['Bhairavi', 1],
      ['Saveri', 1],
    ]);
    expect(counts(counted.composers)).toEqual([['Tyagaraja', 4]]);
    expect(counts(counted.topics)).toEqual([['Rama', 4]]);
    // Never "Sample Sisters".
    expect(counts(counted.artists)).toEqual([
      ['Sample Dancer One', 3],
      ['Sample Dancer Two', 2],
    ]);
  });

  it('puts a day in start-time order, with a concert with no time last', async () => {
    const db = freshDb();
    for (const [name, time] of [
      ['Saveri', null],
      ['Todi', '18:30'],
      ['Bhairavi', '10:00'],
    ] as const) {
      await song(db, (await concert(db, '2026-12-20', time)).id, [raga(name)]);
    }

    expect((await figures(db)).season.flat(2)).toEqual(['bhairavi', 'todi', 'saveri']);
  });
});

describe('Composers', () => {
  it('follows a Composer kept under two names to one person with dates', async () => {
    const db = freshDb();
    const event = await concert(db);
    await song(db, event.id, [], { composer: catalogValue('tyaagaraaja', 'Tyagaraja') });
    await song(db, event.id, [], { composer: catalogValue('tyaagaraaja', 'Tyagaraja') });
    await song(db, event.id, [], { composer: catalogValue('sample alias', 'Sample Alias') });
    await song(db, event.id, [], { composer: unresolvedValue('Sample Undated') });
    await song(db, event.id, [], { composer: unknownValue() });
    await song(db, event.id, [], { composer: notApplicableValue() });

    expect((await figures(db)).composers).toEqual([
      { key: 'tyaagaraaja', name: 'Tyagaraja', n: 3, dates: { born: 1767, died: 1847 } },
      { key: 'typed:sampleundated', name: 'Sample Undated', n: 1, dates: null },
    ]);
  });

  it('counts with no table of dates at all', async () => {
    const db = freshDb();
    const event = await concert(db);
    await song(db, event.id, [], { composer: catalogValue('tyaagaraaja', 'Tyagaraja') });

    const { composers, age } = await figures(db, v2, {});

    expect([composers[0]!.dates, age]).toEqual([null, null]);
  });
});

describe('who the songs were about', () => {
  it('counts the names settled as one together, and any other by itself', async () => {
    const db = freshDb();
    const event = await concert(db);
    const composer = catalogValue('tyaagaraaja', 'Tyagaraja');
    await song(db, event.id, [raga('Todi')], { subject: raga('Kamakshi'), composer });
    await song(db, event.id, [raga('Saveri')], { subject: raga('Meenakshi') });
    await song(db, event.id, [], { subject: unresolvedValue('meenakshi') });
    await song(db, event.id, [], { subject: raga('Rama') });
    await song(db, event.id, [], { subject: unknownValue() });

    expect((await figures(db)).topics).toEqual([
      { name: 'Devi', n: 3, songs: [['todi'], ['saveri'], []], top: { name: 'Tyagaraja', n: 1 } },
      { name: 'Rama', n: 1, songs: [[]], top: null },
    ]);
  });
});

describe('Artists, Sabhas and colours', () => {
  it('counts a merged Artist, and one linked to a shared Artist, as one person', async () => {
    const db = freshDb();
    const [one, typo, linked] = [
      await createArtist('Sample Singer', { db }),
      await createArtist('Sampel Singer', { db }),
      await createArtist('Invented Violinist', { db }),
    ];
    await db.artists.update(typo.id, { mergedIntoId: one.id });
    await db.sharedArtists.put({
      id: 'shared-violinist',
      name: 'Invented Violinist',
      aliases: [],
      listVersion: 1,
    });
    await db.links.put({
      id: 'link',
      ownTable: 'artist',
      ownId: linked.id,
      sharedId: 'shared-violinist',
    });
    const first = await concert(db, '2026-12-14');
    await addAppearance(first.id, one.id, { colourPrimary: 'red' }, { db });
    await addAppearance(first.id, linked.id, { colourPrimary: 'unknown' }, { db });
    const second = await concert(db, '2026-12-15');
    await addAppearance(second.id, typo.id, { colourPrimary: 'blue' }, { db });
    await addAppearance(second.id, 'shared-violinist', {}, { db });

    const counted = await figures(db);

    expect(counts(counted.artists)).toEqual([
      ['Invented Violinist', 2],
      ['Sample Singer', 2],
    ]);
    expect(counted.colours).toEqual([
      { colour: 'blue', n: 1 },
      { colour: 'red', n: 1 },
    ]);
    // Four seen, two logged: an Unknown colour is not logged.
    expect([counted.outfitsSeen, counted.outfits]).toEqual([4, 2]);
  });

  it('counts a merged Sabha as one, and leaves out a concert with none', async () => {
    const db = freshDb();
    const [one, typo] = [
      await createSabha('Sample Sabha', { db }),
      await createSabha('Sampel Sabha', { db }),
    ];
    await db.sabhas.update(typo.id, { mergedIntoId: one.id });
    for (const [date, sabhaId] of [
      ['2026-12-14', one.id],
      ['2026-12-15', typo.id],
      ['2026-12-16', null],
    ] as const) {
      const event = await createEvent({ kind: 'concert', date, sabhaId }, { db });
      await song(db, event.id, [raga('Todi')]);
    }

    const { sabhas } = await figures(db);

    expect(sabhas).toEqual([{ name: 'Sample Sabha', n: 2, events: [[['todi']], [['todi']]] }]);
  });
});
