// Card 8, Colours: what the Artists wore, as bands as tall as their counts, most first. Only when
// at least a third of the outfits seen are logged (the Maintainer, 25 Dec 2026).

import { M, PAPER, RIGHT, W, type Pen } from '../cloth';
import type { Colour } from '../../model';
import type { Figures } from '../figures-types';
import { heading, type Card } from './card';

const HEX: Record<Colour, string> = {
  white: '#F5F3EE',
  red: '#C62828',
  blue: '#1E5AA8',
  orange: '#E8711A',
  yellow: '#F2C230',
  black: '#111111',
  brown: '#7A4A2A',
  pink: '#E87FA8',
  beige: '#D9C7A3',
  green: '#2E7D4F',
  purple: '#6A3D9A',
  grey: '#8C8C8C',
};
/** The bands that take dark words. */
const LIGHT = new Set<Colour>(['white', 'yellow', 'beige', 'orange', 'pink', 'grey']);

const TOP = 148;
/** A band shorter than this has no room for its label, so it is named below. */
const LABELLED = 20;
/** Those named below: their type, the square before each, the space after, and a line's height. */
const BELOW = { size: 15, square: 15, after: 14, line: 20 };

/** The labels of the thin bands, in as many lines as they need. */
function linesOf(pen: Pen, thin: Figures['colours']) {
  const lines: { colour: Colour; label: string; x: number }[][] = [];
  let x = W;
  for (const { colour, n } of thin) {
    const label = `${named(colour)} ${n}`;
    const width = BELOW.square + pen.width(label, BELOW.size, 600);
    if (x + width > RIGHT) {
      lines.push([]);
      x = M;
    }
    lines.at(-1)!.push({ colour, label, x });
    x += width + BELOW.after;
  }
  return lines;
}

const named = (colour: Colour) => colour[0]!.toUpperCase() + colour.slice(1);

export const coloursCard: Card = {
  id: 'colours',
  title: () => 'What the artists wore',
  draw(pen, figures) {
    const { colours, outfits } = figures;
    const said = heading(pen, coloursCard, figures);
    // Each line of labels takes from the bands, which can make another too thin for its own.
    const thinAt = (foot: number) =>
      linesOf(
        pen,
        colours.filter(({ n }) => (n * (foot - TOP)) / outfits < LABELLED),
      );
    const roomFor = (lines: number) => (lines === 0 ? 492 : 466 - (lines - 1) * BELOW.line);
    let bottom = 492;
    while (roomFor(thinAt(bottom).length) < bottom) bottom = roomFor(thinAt(bottom).length);
    const below = thinAt(bottom);
    const unit = (bottom - TOP) / outfits;

    let y = TOP;
    for (const { colour, n } of colours) {
      const from = pen.snap(y);
      y += n * unit;
      pen.rect(0, from, W, pen.snap(y) - from + 0.02, HEX[colour]);
    }
    pen.weave(0, TOP, W, bottom - TOP, 1);
    y = TOP;
    colours.forEach(({ colour, n }, i) => {
      const height = n * unit;
      // Black is close to the card's own ground, so a hairline marks its edges.
      if (colour === 'black' || colours[i - 1]?.colour === 'black') {
        pen.rect(0, y - 0.35, W, 0.7, 'rgba(255,255,255,.7)');
      }
      if (height >= LABELLED) {
        const size = Math.min(30, Math.max(15, height * 0.5));
        const base = y + height / 2 + size * 0.33;
        const ink = LIGHT.has(colour) ? '#1a1615' : '#fff';
        pen.text(named(colour), M, base, size, 700, ink);
        pen.text(String(n), RIGHT, base, size, 700, ink, 'right');
      }
      y += height;
    });
    below.forEach((line, i) => {
      const { ctx } = pen;
      const top = bottom + 13 + i * BELOW.line;
      for (const { colour, label, x } of line) {
        pen.rect(x, top, 10, 10, HEX[colour]);
        ctx.strokeStyle = 'rgba(255,255,255,.45)';
        ctx.lineWidth = 0.6;
        ctx.strokeRect(x, top, 10, 10);
        pen.text(label, x + BELOW.square, top + 10, BELOW.size, 600, PAPER);
      }
    });
    return [...said, ...colours.map(({ colour, n }) => `${named(colour)}, ${n}`)];
  },
};
