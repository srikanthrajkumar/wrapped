// Card 7, Who the songs were about: up to six, each with a strip of its songs in their Ragas'
// colours. Which names count together is recap/forms.ts.

import { M, MUTE, PAPER, RIGHT, TEXT_WIDTH, UNDYED } from '../cloth';
import { ragaColour } from '../raga-colours';
import { moreWithSongs, wholeGroups } from '../words';
import { heading, type Card } from './card';

const TOP = 144;
const BOTTOM = 490;

export const topicsCard: Card = {
  id: 'who-the-songs-were-about',
  title: () => 'Who the songs were about',
  draw(pen, figures) {
    const all = figures.topics;
    const leader = all[0]!;
    const best = leader.n;
    const k = wholeGroups(all, 6);
    const rows = all.slice(0, k);
    const rest = all.slice(k);
    const said = heading(pen, topicsCard, figures);

    // Only where one Composer stands out: four songs or more, and two fifths of them.
    const { top } = leader;
    const fact = top && top.n >= 4 && top.n / best >= 0.4 ? `${top.n} by ${top.name}` : null;
    const song = Math.min(26, TEXT_WIDTH / best);
    const leaderHeight = fact ? 86 : 66;
    const unit = Math.min(
      52,
      (BOTTOM - (rest.length ? 22 : 0) - TOP - leaderHeight) / Math.max(1, rows.length - 1),
    );
    let y = TOP;
    rows.forEach((row, i) => {
      const leads = i === 0;
      const size = leads ? 32 : 21;
      const height = leads ? 20 : Math.max(9, unit * 0.28);
      const base = y + (leads ? 32 : unit * 0.46);
      const fitted = pen.fit(row.name, TEXT_WIDTH - 50, size, 700, 17);
      pen.text(pen.clip(row.name, TEXT_WIDTH - 50, fitted, 700), M, base, fitted, 700, PAPER);
      pen.text(String(row.n), RIGHT, base, size, 600, leads ? PAPER : MUTE, 'right');
      const strip = pen.snap(base + (leads ? 10 : 7));
      const tall = pen.snap(height);
      row.songs.forEach((ragas, j) => {
        const a = pen.snap(M + j * song);
        const b = pen.snap(M + (j + 1) * song);
        if (ragas.length < 2) {
          pen.plain(a, strip, b - a, tall, ragas[0] === undefined ? UNDYED : ragaColour(ragas[0]));
          return;
        }
        const part = tall / ragas.length;
        ragas.forEach((raga, m) =>
          pen.rect(a, strip + part * m, b - a, part + 0.05, ragaColour(raga)[0]),
        );
      });
      pen.weave(M, strip, row.n * song, tall, 1.1);
      said.push(`${row.name}, ${row.n}`);
      if (leads && fact) {
        const small = pen.fit(fact, TEXT_WIDTH, 16, 400, 14);
        pen.text(pen.clip(fact, TEXT_WIDTH, small, 400), M, strip + height + 19, small, 400, MUTE);
        said.push(fact);
      }
      y += leads ? leaderHeight : unit;
    });
    if (rest.length > 0) {
      const more = best === 1 ? `and ${rest.length} more` : moreWithSongs(rest);
      pen.text(more, M, Math.min(y + 14, 494), 16, 400, MUTE);
      said.push(more);
    }
    return said;
  },
};
