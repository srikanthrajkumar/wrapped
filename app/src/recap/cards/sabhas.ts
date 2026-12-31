// Card 6, My sabhas (the Maintainer, 25 Dec 2026): a small piece of cloth for every Event
// heard, under its Sabha, cut from its own songs. Every piece on a card is the same size.

import { M, MUTE, PAPER, TEXT_WIDTH, UNDYED, ZARI, type Pen, type Song } from '../cloth';
import { ragaColour } from '../raga-colours';
import type { SabhaCount } from '../figures-types';
import { wholeGroups } from '../words';
import { heading, wrapTo, type Card } from './card';

/** Names keep to the left two thirds, as on the Artists card. */
const NAME_WIDTH = 218;
/** The smallest a wrapped name gets before it is cut. */
const LEAST = 17;
const TOP = 146;

interface Name {
  size: number;
  lines: string[];
}

/** Three lines at most, near the size of the other names; one very long word shrinks, then is cut. */
function nameLines(pen: Pen, name: string, size: number): Name {
  const one = pen.fit(name, NAME_WIDTH, size, 700, size * 0.86);
  if (pen.width(name, one, 700) <= NAME_WIDTH) return { size: one, lines: [name] };
  return { size, lines: wrapTo(pen, name, size, 700, NAME_WIDTH, 3, LEAST) };
}

/** Lines of type this many times their size apart, and rows clear of each other by at least 5. */
const LEADING = 1.1;
const CLEAR = 5;

/**
 * A name beside its piece, in a row `unit` tall: on one line where it fits, else on two, else on
 * three where the rows are tall enough, smaller if need be. One too long even so is cut with "…".
 */
function nameBeside(pen: Pen, name: string, unit: number, room: number): Name {
  const size = unit < 40 ? 19 : 21;
  const one = nameLines(pen, name, size);
  if (one.lines.length === 1 && pen.width(name, one.size, 700) <= NAME_WIDTH) return one;
  const line = pen.fit(name, room, 19, 700, 16);
  if (unit < 44 && pen.width(name, line, 700) <= room) return { size: line, lines: [name] };
  /** The largest type whose `count` lines stay in the row. */
  const largest = (count: number) => Math.min(size, (unit - CLEAR) / (LEADING * count));
  for (const count of [2, 3]) {
    for (let k = largest(count); k >= LEAST; k -= 0.5) {
      const lines = wrapTo(pen, name, k, 700, NAME_WIDTH, count, k);
      if (lines.join(' ') === name) return { size: k, lines };
    }
  }
  if (largest(2) < LEAST) return { size: line, lines: [pen.clip(name, room, line, 700)] };
  return { size: LEAST, lines: wrapTo(pen, name, LEAST, 700, NAME_WIDTH, 2, LEAST) };
}

/** Every name on more than one line at one size, the smallest any of them needs. */
function oneSize(pen: Pen, names: Name[]): Name[] {
  const size = Math.min(...names.filter(({ lines }) => lines.length > 1).map(({ size }) => size));
  return names.map((name) =>
    name.lines.length === 1 || name.size === size
      ? name
      : { size, lines: wrapTo(pen, name.lines.join(' '), size, 700, NAME_WIDTH, 3, size) },
  );
}

/** A Sabha's name with its count after it. Returns its last baseline. */
function drawName(pen: Pen, sabha: SabhaCount, y: number, size: number): number {
  const name = nameLines(pen, sabha.name, size);
  let base = y;
  name.lines.forEach((line, i) => {
    const fitted = pen.fit(line, NAME_WIDTH, name.size, 700, LEAST);
    pen.text(line, M, base, fitted, 700, PAPER);
    if (i < name.lines.length - 1) {
      base += name.size * 1.12;
      return;
    }
    const x = M + pen.width(line, fitted, 700) + name.size * 0.42;
    pen.text(String(sabha.n), x, base, name.size, 400, MUTE);
  });
  return base;
}

/** One Event, as a piece of cloth. */
function piece(pen: Pen, left: number, top: number, width: number, height: number, songs: Song[]) {
  const [x, y] = [pen.snap(left), pen.snap(top)];
  const right = pen.snap(left + width);
  const foot = pen.snap(top + height);
  const [w, h] = [right - x, foot - y];
  if (songs.length === 0) pen.rect(x, y, w, h, UNDYED[0]);
  songs.forEach((song, j) => {
    const a = pen.snap(x + (w * j) / songs.length);
    const b = pen.snap(x + (w * (j + 1)) / songs.length);
    const dyes = song.length > 0 ? song.map(ragaColour) : [UNDYED];
    dyes.forEach(([dye, second], m) => {
      const from = pen.snap(y + (h * m) / dyes.length);
      const to = pen.snap(y + (h * (m + 1)) / dyes.length);
      pen.rect(a, from, b - a, to - from, dye);
      if (second && b - a >= 6)
        pen.rect(pen.snap((a + b) / 2 - 0.75), from, 1.5, to - from, second);
    });
  });
  pen.weave(x, y, w, h, 1.1);
  if (h >= 16) {
    pen.rect(x, foot - 3.6, w, 1.1, ZARI);
    pen.rect(x, foot - 1.8, w, 1.8, ZARI);
  }
}

const theRest = (all: SabhaCount[], k: number) =>
  k < all.length ? `and ${all.length - k} more` : null;

/** One Event at each: the piece stands beside its name. Returns how many are named. */
function oneAtEach(pen: Pen, all: SabhaCount[]): number {
  const k = all.length > 12 ? 11 : all.length;
  const unit = Math.min(64, ((k < all.length ? 470 : 492) - TOP - 4) / k);
  const side = Math.min(52, unit - (unit < 40 ? 6 : 8));
  const left = M + side + 13;
  const names = oneSize(
    pen,
    all.slice(0, k).map(({ name }) => nameBeside(pen, name, unit, TEXT_WIDTH - side - 13)),
  );
  all.slice(0, k).forEach((sabha, i) => {
    const y = TOP + 4 + i * unit;
    const name = names[i]!;
    piece(pen, M, y, side, side, sabha.events[0]!);
    const middle = (name.lines.length - 1) / 2;
    name.lines.forEach((line, m) => {
      const base = y + side / 2 + name.size * 0.34 + (m - middle) * name.size * LEADING;
      pen.text(line, left, base, name.size, 700, PAPER);
    });
  });
  return k;
}

/** One Sabha all season: its Events fill the card. */
function onlyOne(pen: Pen, sabha: SabhaCount) {
  const top = drawName(pen, sabha, 176, 28) + 16;
  const gap = 6;
  let best = { columns: 1, w: 0, h: 0 };
  for (let columns = 1; columns <= sabha.n; columns += 1) {
    const rows = Math.ceil(sabha.n / columns);
    const w = (TEXT_WIDTH - gap * (columns - 1)) / columns;
    if (w <= 0) break;
    const h = Math.min(w * 1.25, (492 - top - gap * (rows - 1)) / rows);
    if (w * h > best.w * best.h) best = { columns, w, h };
  }
  sabha.events.forEach((songs, i) => {
    const x = M + (i % best.columns) * (best.w + gap);
    const y = top + Math.floor(i / best.columns) * (best.h + gap);
    piece(pen, x, y, best.w, best.h, songs);
  });
}

/** The Sabha with the most Events fills the width. Returns how many are named. */
function byCount(pen: Pen, all: SabhaCount[]): number {
  const most = all[0]!.n;
  // From about 50 Events at one Sabha the gaps narrow too, so the pieces never vanish.
  const gap = Math.min(most > 14 ? 3 : most > 8 ? 5 : 6, (TEXT_WIDTH * 0.45) / (most - 1));
  const w = Math.min(100, (TEXT_WIDTH - gap * (most - 1)) / most);
  for (let max = 7; max > 0; max -= 1) {
    const k = wholeGroups(all, max);
    const rows = all.slice(0, k);
    const bottom = k < all.length ? 470 : 492;
    const size = k <= 2 ? 28 : k <= 5 ? 21 : 19;
    const apart = k > 5 ? 14 : 18;
    const names = rows.reduce((sum, sabha) => {
      const name = nameLines(pen, sabha.name, size);
      return sum + name.size + (name.lines.length - 1) * name.size * 1.12;
    }, 0);
    const room = bottom - TOP - 4 - names - 9 * k - apart * (k - 1);
    const h = Math.min(k === 1 ? 200 : 90, w * 2.4, room / k);
    // Naming every Sabha matters more than tall pieces.
    if (k > 1 && h < (k === all.length ? Math.min(17, w * 2.4) : Math.min(30, w))) continue;
    const air = k > 1 ? Math.min(14, (room - h * k) / (k - 1)) : 0;
    let y = TOP + 4;
    for (const sabha of rows) {
      const name = nameLines(pen, sabha.name, size);
      y = drawName(pen, sabha, y + name.size * 0.86, size) + name.size * 0.14 + 9;
      sabha.events.forEach((songs, i) => piece(pen, M + i * (w + gap), y, w, h, songs));
      y += h + apart + air;
    }
    return k;
  }
  return 0;
}

export const sabhasCard: Card = {
  id: 'sabhas',
  title: ({ sabhas }) => (sabhas.length === 1 ? 'My sabha' : 'My sabhas'),
  draw(pen, figures) {
    const all = figures.sabhas;
    const line = heading(pen, sabhasCard, figures);
    let k = 1;
    if (all.length === 1) onlyOne(pen, all[0]!);
    else k = all[0]!.n === 1 ? oneAtEach(pen, all) : byCount(pen, all);
    const rest = theRest(all, k);
    if (rest) pen.text(rest, M, 492, 16, 400, MUTE);
    const said = all.slice(0, k).map((sabha) => `${sabha.name}, ${sabha.n}`);
    return [...line, ...said, ...(rest ? [rest] : [])];
  },
};
