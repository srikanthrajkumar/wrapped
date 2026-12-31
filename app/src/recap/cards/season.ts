// The pile's first card, My season (the Maintainer, 30 Dec 2026: "C, More cloth"): the four totals,
// under more cloth than the others have. The cloth opens on it as Recap opens (Pile.tsx).

import { MESSAGES } from '../../screens/messages';
import { FIRST, M, MUTE, PAPER, W, type Pen } from '../cloth';
import type { Figures } from '../figures-types';
import { howMany, wordFor } from '../kinds';
import type { Card } from './card';

/** Two columns, and rows 96 apart. */
const COLUMN = (W - 2 * M) / 2;
const ROW = 96;

/** Each total there is: a zero says nothing. */
export function totals(figures: Figures): [count: number, word: string][] {
  const all: [number, string][] = [
    [howMany(figures.heard), wordFor(figures.heard)],
    [figures.ragas.length, 'raga'],
    [figures.items, 'item'],
    [figures.composers.length, 'composer'],
  ];
  return all
    .filter(([count]) => count > 0)
    .map(([count, word]) => [count, MESSAGES.recap.total(count, word)]);
}

/** One size for every number: the largest at which the widest fits its column. */
const numberSize = (pen: Pen, all: [number, string][]) =>
  Math.min(...all.map(([count]) => pen.fit(String(count), COLUMN - 12, 61.5, 700, 24)));

export const seasonCard: Card = {
  id: 'my-season',
  open: FIRST,
  title: () => 'My season',
  draw(pen, figures) {
    pen.text(seasonCard.title(figures), M, 208, 26, 700, PAPER);
    const all = totals(figures);
    const size = numberSize(pen, all);
    all.forEach(([count, word], i) => {
      const x = M + (i % 2) * COLUMN;
      const y = 278 + Math.floor(i / 2) * ROW;
      pen.text(String(count), x, y, size, 700, PAPER);
      pen.text(word, x, y + 28.7, pen.fit(word, COLUMN - 8, 22.5, 600, 16), 600, MUTE);
    });
    return all.map(([count, word]) => `${count} ${word}`);
  },
};
