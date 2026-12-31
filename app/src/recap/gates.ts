// When each card shows: is there enough to say, and is enough of it known (the Maintainer, 29 Dec
// 2026, one card at a time). Every rule is here. They read the figures, where Linked ragas, the
// names of one Composer and the forms of one deity are already counted together.

import { firstYear } from './composer-dates';
import type { Figures, Known } from './figures-types';

/** The listening age needs this many songs by Composers with dates, and this many of them. */
export const AGE = { songs: 10, composers: 3 };

/** The Detail a card counts is logged on at least half the songs it could be logged on. */
const half = ({ songs, of }: Known) => songs * 2 >= of;

const fiveRagas = ({ ragas, known }: Figures) => ragas.length >= 5 && half(known.raga);

export type CardId =
  | 'my-season'
  | 'top-ragas'
  | 'rarest-raga'
  | 'listening-age'
  | 'composers'
  | 'artists'
  | 'sabhas'
  | 'who-the-songs-were-about'
  | 'colours';

export const SHOWS: Record<CardId, (figures: Figures) => boolean> = {
  // Whenever anything was heard in the dates, which is when there are figures at all.
  'my-season': () => true,
  'top-ragas': fiveRagas,
  // Rare is 25 songs in the catalog or fewer (figures.ts).
  'rarest-raga': (figures) => fiveRagas(figures) && figures.rare.length >= 1,
  // Null under the numbers in AGE.
  'listening-age': ({ age, known }) => age !== null && half(known.composer),
  // Three with dates; one without still has a row.
  composers: ({ composers, known }) =>
    composers.filter(({ dates }) => firstYear(dates) !== undefined).length >= 3 &&
    half(known.composer),
  // Only Artists seen twice or more are counted (figures.ts).
  artists: ({ artists }) => artists.length >= 1,
  // Three Events with a Sabha logged, at one or several.
  sabhas: ({ sabhas }) => sabhas.reduce((sum, { n }) => sum + n, 0) >= 3,
  'who-the-songs-were-about': ({ topics, known }) =>
    topics.length >= 3 && topics[0]!.n >= 2 && half(known.subject),
  colours: ({ outfits, outfitsSeen }) => outfits >= 5 && outfits * 3 >= outfitsSeen,
};
