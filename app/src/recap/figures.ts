// Recap's figures, counted from the log (FR-028, FR-030). Pure, and never stored.
//
// What counts: a Guess, an Override and a value typed count as their value. Unknown ("?") and Not
// applicable are skipped. Linked ragas count together, the name logged most often first. Which Ragas an
// Item counts for is catalog/heard-ragas.ts's to say, as it is for the Concert summary.

import { heardRagas, isNamed, ragaKey, saysUnknown } from '../catalog/heard-ragas';
import type { Catalog } from '../catalog/load';
import type { DetailValue, Item } from '../model';
import type { Song } from './cloth';
import { COMPOSER_TABLE, composerLookup, type ComposerTable } from './composer-dates';
import type { Counted, Figures, Known } from './figures-types';
import { topicOf } from './forms';
import { listeningAge } from './listening-age';
import { heardOf } from './kinds';
import type { HeardEvent } from './log';
import { foldName } from '../catalog/fold-name';
import { rangeText, seasonYear, spanOf } from './range';

/** A Raga with this many songs in the catalog or fewer is rare. */
const RARE_SONGS = 25;

/** Counts by key, keeping how often each name was used, so a row shows the usual one. */
class Tally<T> {
  private readonly rows = new Map<
    string,
    { names: Map<string, { name: string; n: number }>; of: T[] }
  >();

  add(key: string, name: string, one: T) {
    this.addNamed(key, [{ id: name, name }], one);
  }

  /** One that goes by several names at once. */
  addNamed(key: string, names: readonly { id: string; name: string }[], one: T) {
    let row = this.rows.get(key);
    if (!row) this.rows.set(key, (row = { names: new Map(), of: [] }));
    for (const { id, name } of names) {
      const used = row.names.get(id);
      if (used) used.n += 1;
      else row.names.set(id, { name, n: 1 });
    }
    row.of.push(one);
  }

  /** Most first, equal counts by name. */
  list(): { key: string; name: string; others: string[]; n: number; of: T[] }[] {
    return [...this.rows]
      .map(([key, { names, of }]) => {
        // The first used wins an equal count.
        const [first, ...rest] = [...names.values()].sort((a, b) => b.n - a.n);
        return { key, name: first!.name, others: rest.map(({ name }) => name), n: of.length, of };
      })
      .sort((a, b) => b.n - a.n || a.name.localeCompare(b.name));
  }
}

/**
 * Each Raga's songs in the catalog, the ragamalikas it is part of included. Only Ragas the catalog
 * says are Ragas, with no ruling to come on them or on one Linked to them: a doubtful name would look
 * rare. A catalog that doesn't say has none (the Maintainer, 29 Dec 2026: "Yes, let it wait").
 */
function songsByRaga(catalog: Catalog): Map<string, number> {
  const count = new Map<string, number>();
  for (const { raga, ragamalika } of catalog.songs) {
    const groups = new Set(ragamalika.map((one) => one.groupKey));
    if (raga) groups.add(raga.groupKey);
    for (const group of groups) count.set(group, (count.get(group) ?? 0) + 1);
  }
  for (const { groupKey, kind, unsure } of catalog.ragas) {
    if (kind !== 'raga' || unsure !== false) count.delete(groupKey);
  }
  return count;
}
const songCounts = new WeakMap<Catalog, Map<string, number>>();

export function countFigures(
  log: readonly HeardEvent[],
  catalog: Catalog | null,
  table: ComposerTable = COMPOSER_TABLE,
): Figures | null {
  const span = spanOf(log.map(({ event }) => event.date));
  if (!span) return null;
  const person = composerLookup(table);

  const ragas = new Tally<Item>();
  const composers = new Tally<Item>();
  const topics = new Tally<{ song: Song; composer: { key: string; name: string } | null }>();
  const artists = new Tally<null>();
  const sabhas = new Tally<Song[]>();
  const colours = new Tally<null>();
  const datesOf = new Map<string, ReturnType<typeof person>['dates']>();
  let outfitsSeen = 0;
  const known: Figures['known'] = {
    raga: { songs: 0, of: 0 },
    composer: { songs: 0, of: 0 },
    subject: { songs: 0, of: 0 },
  };
  const count = (detail: Known, logged: boolean, values: DetailValue[]) => {
    if (values.some(({ state }) => state === 'na')) return;
    detail.of += 1;
    if (logged) detail.songs += 1;
  };

  const season = log.map((one) => {
    const songs = one.items.map((item): Song => {
      for (const { key, names } of heardRagas(item, catalog)) ragas.addNamed(key, names, item);
      // The cloth has every Raga listed, a ragamalika's too.
      const keys = item.ragas.map((value) => ragaKey(value, catalog));
      const song = [...new Set(keys.filter((key) => key !== null))];
      // Several Ragas count as logged; what the catalog says is no Raga doesn't.
      const isRaga = item.ragas.filter(
        ({ key }) => key === null || catalog?.ragaByKey.get(key)?.kind !== 'none',
      );
      count(
        known.raga,
        isRaga.some((value) => ragaKey(value, catalog) !== null),
        item.ragas,
      );

      let composer: { key: string; name: string } | null = null;
      if (
        isNamed(item.composer) &&
        !(item.composer.key !== null && saysUnknown(item.composer.key))
      ) {
        const name = item.composer.text.trim();
        const { key, dates } = person(item.composer.key, name);
        composer = { key, name };
        composers.add(key, name, item);
        datesOf.set(key, dates);
      }
      count(known.composer, composer !== null, [item.composer]);
      count(known.subject, isNamed(item.subject), [item.subject]);
      if (isNamed(item.subject)) {
        const subject = item.subject.key ?? item.subject.text.trim();
        const topic = topicOf(subject);
        const name = topic === subject ? item.subject.text.trim() : topic;
        topics.add(foldName(topic) || topic, name, { song, composer });
      }
      return song;
    });
    for (const { id, name, colour } of one.artists) {
      artists.add(id, name, null);
      outfitsSeen += 1;
      if (colour) colours.add(colour, colour, null);
    }
    // Two entries for one Sabha, typed twice, are one on the card.
    if (one.sabha) {
      sabhas.add(foldName(one.sabha.name) || one.sabha.id, one.sabha.name, songs);
    }
    return songs;
  });

  const composerList = composers
    .list()
    .map(({ key, name, n }) => ({ key, name, n, dates: datesOf.get(key) ?? null }));
  const ragaList = ragas.list();
  const inCatalog = catalog
    ? (songCounts.get(catalog) ?? songCounts.set(catalog, songsByRaga(catalog)).get(catalog)!)
    : new Map<string, number>();
  const counted = ({ name, n }: Counted): Counted => ({ name, n });

  return {
    heard: heardOf(log.map(({ event }) => event)),
    items: season.reduce((sum, songs) => sum + songs.length, 0),
    known,
    range: rangeText(span),
    lastYear: Number(span.to.slice(0, 4)),
    season,
    ragas: ragaList.map(({ key, name, others, n }) => ({
      key,
      name,
      // Another spelling of a typed name is not another name.
      others: key.startsWith('typed:') ? [] : others,
      n,
    })),
    rare: ragaList
      .map(({ key, name, of }) => ({
        key,
        name,
        songs: inCatalog.get(key) ?? 0,
        heard: [...new Set(of.map((item) => item.title.trim()).filter((title) => title !== ''))],
      }))
      .filter(({ songs }) => songs > 0 && songs <= RARE_SONGS)
      .sort((a, b) => a.songs - b.songs || a.name.localeCompare(b.name)),
    catalogSongs: catalog?.songs.length ?? 0,
    composers: composerList,
    age: listeningAge(composerList, seasonYear(span.to)),
    artists: artists
      .list()
      .filter(({ n }) => n > 1)
      .map(counted),
    sabhas: sabhas.list().map(({ name, n, of }) => ({ name, n, events: of })),
    topics: topics.list().map(({ name, n, of }) => {
      const by = new Tally<null>();
      for (const { composer } of of) if (composer) by.add(composer.key, composer.name, null);
      const top = by.list()[0];
      return { name, n, songs: of.map(({ song }) => song), top: top ? counted(top) : null };
    }),
    colours: colours
      .list()
      .map(({ key, n }) => ({ colour: key as Figures['colours'][number]['colour'], n })),
    outfits: colours.list().reduce((sum, { n }) => sum + n, 0),
    outfitsSeen,
  };
}
