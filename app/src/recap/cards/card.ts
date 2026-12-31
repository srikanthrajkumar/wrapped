// One of Recap's cards. Units are the card's own, 360 by 640; text stays between about 90 and
// 520, clear of Instagram's controls.

import { M, MUTE, PAPER, TEXT_WIDTH, type Opening, type Pen } from '../cloth';
import type { Figures } from '../figures-types';
import type { CardId } from '../gates';
import { lineFor, type Line } from '../lines';

export interface Card {
  /** Its name in the shared file, "carnatic-live-top-ragas.png". */
  id: CardId;
  title(figures: Figures): string;
  /** Where its cloth ends, for the one card whose cloth differs. */
  open?: Opening;
  /**
   * Draw it inside the frame. Returns what it says under its title, line by line, for a screen
   * reader: only what is on the card, so the two never differ.
   */
  draw(pen: Pen, figures: Figures): Said[];
}

/** Words on a card: English, or a composition's line with its language. */
export type Said = string | Line;

/** The size of the line under a title. */
export const LINE_SIZE = 16;

/** The title, and the line under it if the card has one (lines.ts). Returns what the line says. */
export function heading(pen: Pen, card: Card, figures: Figures): Said[] {
  const title = card.title(figures);
  pen.text(title, M, 114, pen.fit(title, TEXT_WIDTH, 26, 700, 20), 700, PAPER);
  const line = lineFor(card.id, figures);
  if (!line) return [];
  pen.text(line.text, M, 134, LINE_SIZE, 400, MUTE);
  return [line];
}

export type Run = [text: string, weight: number, colour: string];

/** Words of mixed weight, wrapped to `w`. Returns the last line's baseline. */
export function paragraph(
  pen: Pen,
  runs: Run[],
  x: number,
  y: number,
  w: number,
  size: number,
  lineHeight: number,
): number {
  const words = runs.flatMap(([text, weight, colour]) =>
    // Each word with the space after it. No lookbehind: before iOS 16.4 it stops the file loading.
    (text.match(/[^ ]* |[^ ]+$/g) ?? []).map((word): Run => [word, weight, colour]),
  );
  let cx = x;
  let line = y;
  for (let i = 0; i < words.length;) {
    // Words joined with no space between (a bold name and its full stop) stay together.
    let end = i;
    let length = 0;
    do {
      length += pen.width(words[end]![0].trimEnd(), size, words[end]![1]);
      end += 1;
    } while (end < words.length && !words[end - 1]![0].endsWith(' '));
    if (cx > x && cx + length > x + w) {
      cx = x;
      line += lineHeight;
    }
    for (; i < end; i += 1) {
      const [word, weight, colour] = words[i]!;
      pen.text(word, cx, line, size, weight, colour);
      cx += pen.width(word, size, weight);
    }
  }
  return line;
}

/** Text broken into lines no wider than `max`, at spaces only. */
export function wrap(pen: Pen, text: string, size: number, weight: number, max: number): string[] {
  const lines: string[] = [];
  for (const word of text.split(' ')) {
    const last = lines.at(-1);
    const joined = last === undefined ? word : `${last} ${word}`;
    if (last !== undefined && pen.width(joined, size, weight) <= max) {
      lines[lines.length - 1] = joined;
    } else lines.push(word);
  }
  return lines;
}

/**
 * Text in at most `count` lines, broken at spaces. A word too wide for `max` may be as small as
 * `least` before it is cut with "…"; what is left for the last line is cut at the same size as the
 * rest.
 */
export function wrapTo(
  pen: Pen,
  text: string,
  size: number,
  weight: number,
  max: number,
  count: number,
  least: number,
): string[] {
  const lines = wrap(pen, text, size, weight, max);
  const left = lines.length > count ? lines.splice(count - 1).join(' ') : null;
  const cut = lines.map((line) =>
    pen.clip(line, max, pen.fit(line, max, size, weight, least), weight),
  );
  return left === null ? cut : [...cut, pen.clip(left, max, size, weight)];
}
