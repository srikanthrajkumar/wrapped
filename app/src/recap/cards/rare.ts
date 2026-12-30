// Card 2, Rarest raga: a Raga heard with 25 songs or fewer in the catalog, drawn as plain cloth
// with one coloured thread for each of those songs. The card says nothing about the drawing.

import { M, MUTE, PAPER, RIGHT, TEXT_WIDTH, UNDYED, W } from '../cloth';
import { ragaColour } from '../raga-colours';
import type { RareRaga } from '../figures-types';
import { many } from '../words';
import { heading, type Card, type Said } from './card';

/** Kinds of piece, not songs: an RTP has no title to name. */
const KIND_ONLY = /^(rtp|medley|viruttam|virutham|sh?lokam|thill?ana|thilanna|till?ana)$/i;

/** Two more at most, and not one of a tie. */
function alsoRare(rest: RareRaga[]): RareRaga[] {
  const [first, second, third] = rest;
  if (!second || !third || second.songs !== third.songs) return rest.slice(0, 2);
  return rest.slice(0, first!.songs === second.songs ? 2 : 1);
}

export const rareCard: Card = {
  id: 'rarest-raga',
  title: ({ rare }) =>
    rare[1]?.songs === rare[0]!.songs
      ? 'One of the rarest ragas I heard'
      : 'The rarest raga I heard',
  draw(pen, figures) {
    const [rarest, ...rest] = figures.rare as [RareRaga, ...RareRaga[]];
    heading(pen, rareCard, figures);
    const size = pen.fit(rarest.name, TEXT_WIDTH, 48, 700, 24);
    pen.text(pen.clip(rarest.name, TEXT_WIDTH, size, 700), M, 172, size, 700, PAPER);
    const total = figures.catalogSongs.toLocaleString('en-GB');
    const line = `Just ${many(rarest.songs, 'song')} of ${total} in our catalog`;
    pen.text(line, M, 199, pen.fit(line, TEXT_WIDTH, 18, 400, 16), 400, MUTE);
    const said: Said[] = [rarest.name, line];

    const top = 217;
    const height = 84;
    pen.rect(0, top, W, height, UNDYED[0]);
    const gap = W / (rarest.songs + 1);
    const thread = rarest.songs > 12 ? 1.5 : rarest.songs > 4 ? 3 : 6;
    for (let i = 0; i < rarest.songs; i += 1) {
      const x = pen.snap(gap * (i + 1) * (rarest.songs > 4 ? 1 : 0.78) - thread / 2);
      pen.plain(x, top, thread, height, ragaColour(rarest.key));
    }
    pen.weave(0, top, W, height, 1.5);

    let y = top + height + 27;
    const song = rarest.heard.find((title) => !KIND_ONLY.test(title));
    const heard = song ?? rarest.heard[0];
    if (heard !== undefined) {
      const label = song === undefined ? 'I heard it in' : 'I heard';
      pen.text(label, M, y, 16, 400, MUTE);
      y += 25;
      const fitted = pen.fit(heard, TEXT_WIDTH, 21, 700, 17);
      pen.text(pen.clip(heard, TEXT_WIDTH, fitted, 700), M, y, fitted, 700, PAPER);
      y += 36;
      said.push(`${label}: ${heard}`);
    }
    const also = alsoRare(rest);
    if (also.length > 0) {
      const label = 'Also rare';
      pen.text(label, M, y, 16, 400, MUTE);
      for (const raga of also) {
        y += 27;
        const count = many(raga.songs, 'song');
        const room = RIGHT - M - 15 - pen.width(count, 19, 600) - 12;
        pen.chip(M, y - 13, 7, 15, raga.key);
        pen.text(pen.clip(raga.name, room, 19, 600), M + 15, y, 19, 600, PAPER);
        pen.text(count, RIGHT, y, 19, 600, MUTE, 'right');
      }
      said.push(
        `${label}: ${also.map((raga) => `${raga.name}, ${many(raga.songs, 'song')}`).join('; ')}`,
      );
    }
    return said;
  },
};
