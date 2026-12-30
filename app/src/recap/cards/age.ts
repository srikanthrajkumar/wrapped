// Card 3, Listening age: the number, cut from the season's own cloth, and who was alive then.
// Never says how it is worked out (the Maintainer, 25 Dec 2026).

import { M, PAPER, Pen, stripes, TEXT_WIDTH, W } from '../cloth';
import { firstYear } from '../composer-dates';
import type { Age, Figures } from '../figures-types';
import { heading, paragraph, type Card, type Run } from './card';

const SIZE = 19.5;
const LINE = 25;

/** At most three names, most heard first, only Composers alive in that year by our dates. */
function alive({ composers, lastYear }: Figures, { year }: Age): string[] {
  return composers
    .filter(({ dates }) => {
      const from = firstYear(dates);
      if (dates == null || from === undefined) return false;
      const to = dates.died ?? dates.to ?? (dates.living ? lastYear : from + 80);
      return from <= year && to >= year;
    })
    .slice(0, 3)
    .map((composer) => composer.name);
}

/** "A, B and C.", the names in bold. */
function names(list: string[]): Run[] {
  return list.flatMap((name, i): Run[] => {
    if (i === list.length - 1) return [[`${name}.`, 700, PAPER]];
    if (i < list.length - 2) return [[`${name}, `, 700, PAPER]];
    return [
      [`${name} `, 700, PAPER],
      ['and ', 400, PAPER],
    ];
  });
}

export const words = (runs: Run[]) => runs.map(([text]) => text).join('');

/** What the main age says. Under 10, the year would be this one or close to it, so it has words of
 * its own (the Maintainer, 29 Dec 2026: "B, here and now"). */
export function atHome(figures: Figures, main: Age): Run[] {
  const then = alive(figures, main);
  const start =
    main.age < 10
      ? 'Your ears are in the here and now'
      : `You were most at home around ${main.year}`;
  return [[`${start}${then.length ? ', with ' : '.'}`, 400, PAPER], ...names(then)];
}

export const ageCard: Card = {
  id: 'listening-age',
  title: () => 'Your listening age is',
  draw(pen, figures) {
    const { main, second } = figures.age!;
    heading(pen, ageCard, figures);

    const number = String(main.age);
    const size = pen.fit(number, TEXT_WIDTH, 178, 800, 80);
    const top = 128;
    const height = size * 0.74;
    const canvas = document.createElement('canvas');
    canvas.width = W * pen.scale;
    canvas.height = Math.ceil((height + 12) * pen.scale);
    const ctx = canvas.getContext('2d')!;
    ctx.scale(pen.scale, pen.scale);
    const cut = new Pen(ctx, pen.scale);
    stripes(cut, figures.season, 0, height + 12);
    ctx.globalCompositeOperation = 'destination-in';
    cut.text(number, M - size * 0.045, height + 4, size, 800, '#000');
    pen.ctx.drawImage(canvas, 0, top, W, height + 12);
    canvas.width = canvas.height = 0;

    const home = atHome(figures, main);
    let y = paragraph(pen, home, M, top + height + 44, TEXT_WIDTH, SIZE, LINE);
    const said = [number, words(home)];
    if (second) {
      const too = alive(figures, second);
      const also: Run[] = [
        ['And now and then, you were ', 400, PAPER],
        [String(second.age), 700, PAPER],
        [too.length ? ': ' : '.', 400, PAPER],
        ...names(too),
      ];
      y += 36;
      paragraph(pen, also, M, y, TEXT_WIDTH, SIZE, LINE);
      said.push(words(also));
    }
    return said;
  },
};
