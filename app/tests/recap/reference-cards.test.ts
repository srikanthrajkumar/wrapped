// Last season's outfits and Composers, counted as Recap counts them, against the sheet they came from (T092,
// SC-012). The fixture is last season's own import: a test's data, never shown to a rasika.

import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import type { Appearance, Artist, Event, Item } from '../../src/model';
import { countFigures } from '../../src/recap/figures';
import { readLog } from '../../src/recap/log';
import { freshDb } from '../helpers';

interface Season {
  events: Event[];
  items: Item[];
  appearances: Appearance[];
  artists: Artist[];
}

/** Last season, through a phone's own store and the counting the cards use. */
async function lastSeason() {
  const season = JSON.parse(
    readFileSync(new URL('../fixtures/reference-2024-25.json', import.meta.url), 'utf8'),
  ) as Season;
  const db = freshDb();
  await db.events.bulkPut(season.events);
  await db.items.bulkPut(season.items);
  await db.appearances.bulkPut(season.appearances);
  // The shared list's Artists are only ids in the fixture; a stand-in each is enough to count by.
  const stood = new Set(season.artists.map(({ id }) => id));
  const others = [...new Set(season.appearances.map(({ artistId }) => artistId))]
    .filter((id) => !stood.has(id))
    .map((id): Artist => ({ ...season.artists[0]!, id, name: id, nameKey: id }));
  await db.artists.bulkPut([...season.artists, ...others]);

  return countFigures(await readLog(db), null)!;
}

it("last season's colours match the sheet: white 23, red 15, blue 15", async () => {
  const figures = await lastSeason();
  const counts = Object.fromEntries(figures.colours.map(({ colour, n }) => [colour, n]));
  expect(counts).toMatchObject({ white: 23, red: 15, blue: 15 });
});

it("last season's composers match the sheet's counts, on the project's own dates", async () => {
  const { composers } = await lastSeason();
  // The sheet's Composers tab, for everyone it has more than twice.
  expect(composers.filter(({ n }) => n > 2).map(({ name, n }) => `${name} ${n}`)).toEqual([
    'Thyagaraja 46',
    'Mutthuswami Dikshitar 20',
    'Koteeswara Iyer 8',
    'M Balamuralikrishna 8',
    'Purandaradasa 8',
    'Swati Tirunal 8',
    'Shyama Shastri 7',
    'Patnam Sri Subramania Iyer 6',
    'Gopalakrishna Bharati 5',
    'HN Muttiah Bhagavatar 4',
    'Papanasam Sivan 4',
    'A Kanyakumari 3',
    'Ramaswamy Sivan 3',
    'Thanjavur Quartet 3',
  ]);
  // Lives the sheet's Timelines tab and the table agree on.
  const lived = new Map(composers.map(({ name, dates }) => [name, dates]));
  for (const [name, born, died] of [
    ['Shyama Shastri', 1762, 1827],
    ['Thyagaraja', 1767, 1847],
    ['Swati Tirunal', 1813, 1846],
    ['Neelakanta Sivan', 1839, 1900],
    ['Tiruvettiyoor Tyagayya', 1845, 1917],
    ['Mysore Vasudevachar', 1865, 1961],
    ['Papanasam Sivan', 1890, 1973],
    ['Ambujam Krishna', 1917, 1989],
  ] as const) {
    expect(lived.get(name), name).toMatchObject({ born, died });
  }
});
