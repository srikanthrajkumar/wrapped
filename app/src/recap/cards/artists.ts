// Card 5, Most-seen artists: full names in the left two thirds, so the right stays clear for
// Instagram's own tag stickers. Names wrap, to three lines at most, and never
// run into that space.

import { M, MUTE, PAPER, type Pen } from '../cloth';
import type { Counted } from '../figures-types';
import { capital, times } from '../words';
import { heading, wrapTo, type Card } from './card';

const TAG_CLEAR = 218;
const BOTTOM = 494;
/** A name's lines at most, and the smallest a long word gets before it is cut. */
const LINES = 3;
const LEAST = 14;

interface Line {
  text: string;
  y: number;
  size: number;
  weight: number;
  colour: string;
}

interface Laid {
  lines: Line[];
  said: string[];
  /** Every name is there and none is wrapped, so the type may be larger. */
  roomy: boolean;
}

/** The names by how often they were seen, in type `k` times the usual size. */
function lay(pen: Pen, all: Counted[], k: number): Laid {
  const lines: Line[] = [];
  const said: string[] = [];
  let y = 140;
  let shown = 0;
  let wrapped = false;
  const small = (text: string, at: number) =>
    lines.push({ text, y: at, size: 16, weight: 400, colour: MUTE });
  for (const n of new Set(all.map((artist) => artist.n))) {
    const group = all.filter((artist) => artist.n === n);
    const leads = shown === 0 && group.length < 4;
    const size = (leads ? 26 : 20) * k;
    const weight = leads ? 700 : 600;
    const lineHeight = size * 1.3;
    const within = size * 1.08;
    const rows = group.map((artist) =>
      wrapTo(pen, artist.name, size, weight, TAG_CLEAR, LINES, LEAST),
    );
    const tall = (row: string[]) => lineHeight + (row.length - 1) * within;
    const firstTwo = rows.slice(0, 2).reduce((sum, row) => sum + tall(row), 0);
    if (shown > 0 && y + 26 + firstTwo > BOTTOM) return { lines, said, roomy: false };
    y += 24 * k;
    const label = capital(times(n));
    small(label, y);
    let i = 0;
    for (; i < rows.length; i += 1) {
      const row = rows[i]!;
      if (i > 0 && y + tall(row) + (i < rows.length - 1 ? 24 : 0) > BOTTOM) break;
      y += lineHeight;
      row.forEach((text, j) => {
        if (j > 0) {
          y += within;
          wrapped = true;
        }
        const fitted = pen.fit(text, TAG_CLEAR, size, weight, LEAST);
        lines.push({ text, y, size: fitted, weight, colour: PAPER });
      });
      shown += 1;
    }
    const names = group.slice(0, i).map((artist) => artist.name);
    if (i < rows.length) {
      const more = `and ${rows.length - i} more`;
      small(more, y + 24);
      said.push(`${label}: ${[...names, more].join(', ')}`);
      return { lines, said, roomy: false };
    }
    said.push(`${label}: ${names.join(', ')}`);
    y += 10 * k;
  }
  return { lines, said, roomy: !wrapped };
}

export const artistsCard: Card = {
  id: 'artists',
  title: () => 'The artists I saw most',
  draw(pen, figures) {
    const said = heading(pen, artistsCard, figures);
    let laid = lay(pen, figures.artists, 1);
    for (let k = 1.35; k > 1; k -= 0.05) {
      const larger = lay(pen, figures.artists, k);
      if (!larger.roomy) continue;
      laid = larger;
      break;
    }
    for (const { text, y, size, weight, colour } of laid.lines) {
      pen.text(text, M, y, size, weight, colour);
    }
    return [...said, ...laid.said];
  },
};
