// Card 4, Composers: most heard first, each with a life as a length of gold on one line of time,
// the same on every row. A Composer with no dates keeps their row and count, with neither.

import { M, MUTE, PAPER, RIGHT, TEXT_WIDTH, ZARI } from '../cloth';
import { firstYear } from '../composer-dates';
import type { ComposerDates } from '../figures-types';
import { moreHeard, wholeGroups } from '../words';
import { heading, type Card } from './card';

const TOP = 154;
const LINE_LEFT = M + 112;
const MARKS = [1500, 1600, 1700, 1800, 1900, 2000];

/** "1762–1827", "about 1776–1835", "born 1930". */
function yearsText(dates: ComposerDates): string {
  const from = firstYear(dates)!;
  const to = dates.died ?? dates.to;
  const about = dates.approx || dates.born === undefined ? 'about ' : '';
  if (dates.living && dates.born !== undefined) return `born ${about}${from}`;
  return to === undefined ? `born ${about}${from}` : `${about}${from}–${to}`;
}

export const composersCard: Card = {
  id: 'composers',
  title: ({ composers }) =>
    composers[0]!.n > 1 ? 'The composers I heard most' : 'The composers I heard',
  draw(pen, figures) {
    const all = figures.composers;
    const best = all[0]!.n;
    const k = wholeGroups(all, 7);
    const rows = all.slice(0, k);
    const rest = all.slice(k);
    const now = figures.lastYear;
    const said = heading(pen, composersCard, figures);

    const starts = rows.map((row) => firstYear(row.dates)).filter((year) => year !== undefined);
    const from = Math.min(1700, Math.floor(Math.min(...starts) / 100) * 100);
    const x = (year: number) => LINE_LEFT + ((year - from) / (now - from)) * (RIGHT - LINE_LEFT);
    const marks = starts.length
      ? MARKS.filter((m) => m >= from && m <= now && (now - from < 400 || m % 200 === 100))
      : [];
    for (const mark of marks) pen.text(String(mark), x(mark), TOP, 14, 400, MUTE, 'center');

    const leaders = best > 1 && rows.filter((row) => row.n === best).length < 3;
    const share = (row: { n: number }) => (leaders && row.n === best ? 1.2 : 1);
    const unit = Math.min(
      60,
      ((rest.length ? 468 : 494) - TOP) / rows.reduce((sum, row) => sum + share(row), 0),
    );
    let top = TOP;
    for (const row of rows) {
      const leads = share(row) > 1;
      const size = leads ? 27 : 20;
      const base = top + (leads ? unit * 0.17 : 0) + 20;
      const line = base + 13;
      const count = String(row.n);
      const room = TEXT_WIDTH - (best > 1 ? pen.width(count, size, 600) + 14 : 0);
      const fitted = pen.fit(row.name, room, size, 700, 16);
      pen.text(pen.clip(row.name, room, fitted, 700), M, base, fitted, 700, PAPER);
      if (best > 1) pen.text(count, RIGHT, base, size, 600, leads ? PAPER : MUTE, 'right');
      const parts = best > 1 ? [row.name, count] : [row.name];
      const first = firstYear(row.dates);
      if (row.dates && first !== undefined) {
        const last = row.dates.living
          ? now
          : (row.dates.died ?? row.dates.to ?? Math.min(now, first + 70));
        const years = yearsText(row.dates);
        pen.text(years, M, base + 18, 14.5, 400, MUTE);
        parts.push(years);
        const hair = 2 / pen.scale;
        pen.rect(LINE_LEFT, line, RIGHT - LINE_LEFT, hair, 'rgba(241,235,227,.24)');
        for (const mark of marks) {
          pen.rect(pen.snap(x(mark)), line - 2.5, hair, 5.6, 'rgba(241,235,227,.45)');
        }
        const [a, b] = [pen.snap(x(first)), pen.snap(x(last))];
        const thick = leads ? 8 : 6;
        pen.rect(a, line - thick / 2 + 0.3, b - a, thick, ZARI);
        pen.weave(a, line - thick / 2 + 0.3, b - a, thick, 1.2);
      }
      said.push(parts.join(', '));
      top += unit * share(row);
    }
    if (rest.length > 0) {
      const more = best === 1 ? `and ${rest.length} more` : moreHeard(rest);
      pen.text(more, M, top + 16, 16, 400, MUTE);
      said.push(more);
    }
    return said;
  },
};
