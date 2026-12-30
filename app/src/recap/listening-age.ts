// Card 3's listening age (the Maintainer, 25 Dec 2026): the year whose Composers the rasika heard
// most of, as an age. Nothing on screen says how it is worked out.

import type { Age, ComposerDates } from './figures-types';
import { AGE } from './gates';

/** How many years around its Composer's middle one piece counts for. */
const SPREAD = 20;
/** The middle of a life known at one end only. */
const HALF_LIFE = 36;
/** A second age stands at least this far from the first. */
const GAP = 50;
const SECOND_PIECES = 3;
const SECOND_COMPOSERS = 2;
const SECOND_HEIGHT = 0.15;

interface Point {
  /** Pieces heard. */
  n: number;
  /** The Composer's middle year. */
  middle: number;
}

function middleYear(dates: ComposerDates, season: number): number | null {
  const { born, died, from, to } = dates;
  if (born !== undefined && died !== undefined) return (born + died) / 2;
  if (from !== undefined && to !== undefined) return (from + to) / 2;
  if (born !== undefined) return Math.min(born + HALF_LIFE, season);
  if (died !== undefined) return died - HALF_LIFE;
  return null;
}

/** The year with the most heard around it. */
function fullest(points: Point[], season: number): { year: number; height: number } {
  const middles = points.map((point) => point.middle);
  const last = Math.min(season, Math.ceil(Math.max(...middles)));
  let best = { year: Math.floor(Math.min(...middles)), height: -1 };
  for (let year = best.year; year <= last; year += 1) {
    const height = points.reduce(
      (sum, { n, middle }) => sum + n * Math.exp(-((year - middle) ** 2) / (2 * SPREAD ** 2)),
      0,
    );
    if (height > best.height) best = { year, height };
  }
  return best;
}

/**
 * The listening age, and a second one where the rasika has another home; null with too few pieces
 * by Composers with dates to say. `season` is the year the season starts.
 */
export function listeningAge(
  composers: readonly { n: number; dates: ComposerDates | null }[],
  season: number,
): { main: Age; second: Age | null } | null {
  const points = composers.flatMap(({ n, dates }): Point[] => {
    const middle = dates && middleYear(dates, season);
    return middle === null ? [] : [{ n, middle }];
  });
  const pieces = points.reduce((sum, point) => sum + point.n, 0);
  if (pieces < AGE.songs || points.length < AGE.composers) return null;
  const aged = (year: number): Age => ({ year, age: season - year });
  const main = fullest(points, season);
  const rest = points.filter((point) => Math.abs(point.middle - main.year) > GAP);
  if (rest.length > 0) {
    const second = fullest(rest, season);
    const near = rest.filter((point) => Math.abs(point.middle - second.year) <= 2 * SPREAD);
    if (
      second.height >= SECOND_HEIGHT * main.height &&
      near.length >= SECOND_COMPOSERS &&
      near.reduce((sum, point) => sum + point.n, 0) >= SECOND_PIECES
    ) {
      return { main: aged(main.year), second: aged(second.year) };
    }
  }
  return { main: aged(main.year), second: null };
}
