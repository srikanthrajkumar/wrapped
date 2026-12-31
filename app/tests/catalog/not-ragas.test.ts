// Entries the catalog marks `kind: "none"` ("Unknown", "K,Chapu") are never offered (the Maintainer,
// 2026-12-30), while their songs, and the Items already logged with them, lose nothing.

import { describe, expect, it } from 'vitest';
import { detailOptions, searchDetail } from '../../src/catalog/detail-search';
import { earlySearch } from '../../src/catalog/early-search';
import { heardRagas } from '../../src/catalog/heard-ragas';
import { decodeSnapshot } from '../../src/catalog/load';
import { buildMatcher } from '../../src/catalog/match';
import { buildIndex, type CatalogIndex } from '../../src/catalog/search';
import { upgradeCatalog } from '../../src/catalog/upgrade';
import { catalogValue, unresolvedValue } from '../../src/model';
import { createEvent } from '../../src/store/events';
import { addItemFrom, setDetail, setRagas } from '../../src/store/items';
import { freshDb } from '../helpers';
import { smallCatalog, smallSnapshot } from './small-catalog';

const notRagas: [key: string, display: string, ...aliases: string[]][] = [
  ['unknown', 'Unknown'],
  ['k', 'K,Chapu', 'k', 'k,cApu'],
];

/**
 * The small catalog with those two entries before its Ragas, so a skipped one would put every number
 * after it out, and a song in the first: "Kaddanuvariki" is in "Unknown". Marked, or not.
 */
function withNotRagas(marked: boolean) {
  const { ragas, songs } = smallSnapshot;
  const n = notRagas.length;
  return decodeSnapshot({
    ...smallSnapshot,
    ragas: {
      key: [...notRagas.map(([key]) => key), ...ragas.key],
      display: [...notRagas.map(([, display]) => display), ...ragas.display],
      aliases: [...notRagas.map(([, , ...aliases]) => aliases), ...ragas.aliases],
      groupKey: [...notRagas.map(([key]) => key), ...ragas.groupKey],
      mela: [...notRagas.map(() => -1), ...ragas.mela],
      ...(marked && { kind: [...notRagas.map(() => 'none'), ...ragas.key.map(() => 'raga')] }),
    },
    songs: {
      ...songs,
      raga: songs.raga.map((at, s) => (songs.title[s] === 'Kaddanuvariki' ? 0 : at + n)),
    },
  });
}

const catalog = withNotRagas(true);
const unmarked = withNotRagas(false);
const song = catalog.songs.find(({ title }) => title === 'Kaddanuvariki')!;

const found = (index: CatalogIndex, query: string, filter = {}) =>
  index
    .search(query, 50, filter)
    .map((r) =>
      r.kind === 'song'
        ? r.song.title
        : r.kind === 'raga'
          ? `Raga ${r.raga.key}`
          : `Composer ${r.composer.key}`,
    );
const picker = (from: typeof catalog, query: string) =>
  searchDetail(detailOptions(from, 'raga'), query).map(({ key }) => key);

describe('an entry the catalog says is no Raga', () => {
  it('is not in the Raga picker, by its name or another spelling', () => {
    expect(picker(catalog, 'unknown')).toEqual([]);
    expect(picker(catalog, 'k,cApu')).toEqual([]);
    expect(picker(catalog, 'k')).toEqual(picker(smallCatalog(), 'k'));
    expect(detailOptions(catalog, 'raga')).toEqual(detailOptions(smallCatalog(), 'raga'));
  });

  it.each([
    ['the early search', earlySearch],
    ['the whole search', buildIndex],
  ])('is not in %s, and every other entry is found as if it were not there', (_, open) => {
    const index = open(catalog);
    // The same catalog without the entries, the song in no Raga.
    const { songs } = smallSnapshot;
    const without = open(
      decodeSnapshot({
        ...smallSnapshot,
        songs: {
          ...songs,
          raga: songs.raga.map((at, s) => (songs.title[s] === 'Kaddanuvariki' ? -1 : at)),
        },
      }),
    );
    expect(found(index, 'unknown')).toEqual([]);
    expect(found(index, 'chapu')).toEqual([]);
    const queries = [
      ...'abcdefghijklmnopqrstuvwxyz',
      'k k',
      'ka',
      'kan',
      'kanada',
      'kalyani tyaga',
    ];
    queries.push('nidhi', 'behag tillana', 'srinivasa', 'nera nammi kanada', 'unknown kaddanu');
    for (const query of queries) {
      for (const filter of [{}, { raga: 'Kanada' }, { composer: 'Tyagaraja' }]) {
        expect(found(index, query, filter), query).toEqual(found(without, query, filter));
      }
    }
  });

  it('is not matched by name or another spelling', () => {
    const matcher = buildMatcher(catalog);
    for (const text of ['Unknown', 'K,Chapu', 'k', 'k,cApu']) {
      expect(matcher.key('raga', text)).toBeNull();
      expect(matcher.detail('raga', text)).toEqual(unresolvedValue(text));
    }
    expect(matcher.key('raga', 'Todi')).toBe('Todi');
    expect(matcher.songs('Kaddanuvariki')).toEqual([song]);
  });

  it('is offered as before by a catalog that does not say', () => {
    expect(picker(unmarked, 'unknown')).toEqual(['unknown']);
    expect(picker(unmarked, 'k')[0]).toBe('k');
    expect(found(earlySearch(unmarked), 'unk')).toEqual(['Raga unknown']);
    expect(found(buildIndex(unmarked), 'unknown')).toEqual(['Raga unknown', 'Kaddanuvariki']);
    expect(buildMatcher(unmarked).key('raga', 'k,cApu')).toBe('k');
    expect(unmarked.songs.find(({ title }) => title === song.title)?.raga?.key).toBe('unknown');
  });
});

describe('what was, or is, logged with one', () => {
  const concert = async () => {
    const db = freshDb();
    return { db, event: await createEvent({ kind: 'concert', date: '2026-12-14' }, { db }) };
  };

  it('logs its song with no Raga', async () => {
    expect(found(earlySearch(catalog), 'kaddanu')).toEqual(['Kaddanuvariki']);
    expect(found(buildIndex(catalog), 'kaddanu tyagaraja')).toEqual(['Kaddanuvariki']);
    const { db, event } = await concert();
    const item = await addItemFrom(event.id, { kind: 'song', song }, { db });
    expect(item).toMatchObject({ title: 'Kaddanuvariki', compositionKey: song.kritiId, ragas: [] });
    expect(item.composer.text).toBe('Tyagaraja');
  });

  it('keeps an Item already logged as it was, through the upgrade and a later edit', async () => {
    const { db, event } = await concert();
    const old = unmarked.songs.find(({ title }) => title === song.title)!;
    const bySong = await addItemFrom(event.id, { kind: 'song', song: old }, { db });
    const k = unmarked.ragaByKey.get('k')!;
    const byRaga = await addItemFrom(event.id, { kind: 'raga', raga: k }, { db });
    const queued = await db.outbox.count();
    await upgradeCatalog({ ...catalog, version: '2027.01.06-1' }, { db });
    expect(await db.items.get(bySong.id)).toEqual(bySong);
    expect(await db.items.get(byRaga.id)).toEqual(byRaga);
    expect(await db.outbox.count()).toBe(queued);

    const edited = await setDetail(bySong.id, 'subject', unresolvedValue('Rama'), { db, catalog });
    expect(edited.ragas).toEqual([catalogValue('unknown', 'Unknown')]);
  });

  it('keeps and counts a Raga typed in by its name', async () => {
    const { db, event } = await concert();
    const { id } = await addItemFrom(event.id, { kind: 'song', song }, { db });
    const item = await setRagas(id, [unresolvedValue('k')], { db, catalog });
    expect(item.ragas).toEqual([unresolvedValue('k')]);
    expect(heardRagas(item, catalog).map(({ names }) => names[0]!.name)).toEqual(['k']);
  });
});
