// Card 1, Top ragas: up to eight, each with its colour, and the next group where there is room. A
// Linked pair logged under both names is one row, the name logged less small beside the other
// (the Maintainer, 29 Dec 2026: "B, both names").

import { M, MUTE, PAPER, RIGHT, TEXT_WIDTH, W } from '../cloth';
import type { RagaCount } from '../figures-types';
import { capital, moreHeard, times, wholeGroups } from '../words';
import { heading, type Card } from './card';

const TOP = 138;
const BOTTOM = 492;
/** The room a row's chip takes before its name, and a named-too one's. */
const CHIP = 20;
const SMALL_CHIP = 11;
/** A Linked pair's other name: its size, the space before it, and the line it adds to a row when
 * there is no room beside. Neither name is cut or made smaller for the other. */
const OTHER = 13;
const OTHER_GAP = 9;
const OTHER_LINE = 15;

const both = ({ name, others }: RagaCount) => [name, ...others.map((one) => `(${one})`)].join(' ');
const small = ({ others }: RagaCount) => others.join(', ');

export const ragasCard: Card = {
  id: 'top-ragas',
  title: ({ ragas }) => (ragas[0]!.n > 1 ? 'The ragas I heard most' : 'The ragas I heard'),
  draw(pen, figures) {
    const all = figures.ragas;
    const best = all[0]!.n;
    const x0 = M + CHIP;
    const said = heading(pen, ragasCard, figures);

    const k = wholeGroups(all, 8);
    const rows = all.slice(0, k);
    const rest = all.slice(k);
    const next = rest.filter((raga) => raga.n === rest[0]!.n);
    // One or two leaders are drawn larger.
    const leaders = best > 1 && rows.filter((raga) => raga.n === best).length <= 2;
    const share = (raga: { n: number }) => (leaders && raga.n === best ? 1.36 : 1);
    const shares = rows.reduce((sum, raga) => sum + share(raga), 0);
    const fitted = rows.map((raga) => {
      const big = share(raga) > 1 ? 35 : 24;
      const count = best > 1 ? pen.width(String(raga.n), big, 600) : 0;
      const room = RIGHT - x0 - (count && count + 22);
      const size = pen.fit(raga.name, room, big, 700, 17);
      const name = pen.clip(raga.name, room, size, 700);
      const beside = x0 + pen.width(name, size, 700) + OTHER_GAP;
      const other = small(raga);
      const under =
        other !== '' && beside + pen.width(other, OTHER, 400) > RIGHT - (count && count + 12);
      return { raga, big, size, name, other, beside, under };
    });
    const under = OTHER_LINE * fitted.filter((row) => row.under).length;
    let y = TOP + 8;
    let unit = Math.min(42, (BOTTOM - (rest.length ? 26 : 0) - TOP - 8 - under) / shares);
    const cut = (name: string) => pen.clip(name, TEXT_WIDTH - SMALL_CHIP, 18, 600);
    const besideWidth = (raga: RagaCount) =>
      raga.others.length > 0 ? 6 + pen.width(small(raga), OTHER, 400) : 0;
    const nameWidth = (raga: RagaCount) =>
      SMALL_CHIP + pen.width(cut(raga.name), 18, 600) + besideWidth(raga);
    if (rest.length > 0 && best > 1) {
      // If slightly shorter rows make room to name the whole next group, use them.
      let x = 0;
      let lines = 1;
      for (const raga of next) {
        const w = nameWidth(raga);
        if (x && x + w > TEXT_WIDTH) {
          lines += 1;
          x = 0;
        }
        x += w + 16;
      }
      const shorter = (BOTTOM - y - under - (57 + lines * 27)) / shares;
      if (shorter >= 32) unit = Math.min(42, shorter);
    }

    for (const { raga, big, size, name, other, beside, under } of fitted) {
      const leads = share(raga) > 1;
      const height = share(raga) * unit;
      const base = y + height / 2 + big * 0.34;
      const chip = leads ? 28 : 19;
      pen.chip(M, base - big * 0.34 - chip / 2, 9, chip, raga.key);
      pen.text(name, x0, base, size, 700, PAPER);
      if (under) pen.text(other, x0, base + OTHER_LINE + 1, OTHER, 400, MUTE);
      else if (other) pen.text(other, beside, base, OTHER, 400, MUTE);
      if (best > 1) pen.text(String(raga.n), RIGHT, base, big, 600, leads ? PAPER : MUTE, 'right');
      said.push(best > 1 ? `${both(raga)}, ${raga.n}` : both(raga));
      y += height + (under ? OTHER_LINE : 0);
    }
    if (rest.length === 0) return said;

    if (best > 1 && BOTTOM - y > 84) {
      const line = 27;
      const label = capital(times(rest[0]!.n));
      y += 30;
      pen.text(label, M, y, 16, 400, MUTE);
      y += 27;
      let x = M;
      let i = 0;
      for (; i < next.length; i += 1) {
        const raga = next[i]!;
        const w = nameWidth(raga);
        if (x > M && x + w > W - M) {
          if (y + line > BOTTOM - (next.length - i > 3 ? 28 : 0)) break;
          x = M;
          y += line;
        }
        pen.chip(x, y - 12, 6, 13, raga.key);
        pen.text(cut(raga.name), x + SMALL_CHIP, y, 18, 600, PAPER);
        if (raga.others.length > 0) {
          pen.text(small(raga), x + w - besideWidth(raga) + 6, y, OTHER, 400, MUTE);
        }
        x += w + 16;
      }
      const named = next.slice(0, i).map(both);
      if (i < next.length) {
        const more = `and ${next.length - i} more`;
        pen.text(more, M, y + line + 5, 16, 400, MUTE);
        named.push(more);
      }
      said.push(`${label}: ${named.join(', ')}`);
    } else {
      const more = best === 1 ? `and ${rest.length} more` : moreHeard(rest);
      pen.text(more, M, Math.min(y + 18, BOTTOM - 4), 16, 400, MUTE);
      said.push(more);
    }
    return said;
  },
};
