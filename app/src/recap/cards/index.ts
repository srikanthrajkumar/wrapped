import type { Figures } from '../figures-types';
import { SHOWS } from '../gates';
import { ageCard } from './age';
import { artistsCard } from './artists';
import type { Card } from './card';
import { coloursCard } from './colours';
import { composersCard } from './composers';
import { ragasCard } from './ragas';
import { rareCard } from './rare';
import { sabhasCard } from './sabhas';
import { topicsCard } from './topics';

/** Recap's cards in the order they stand on the page (the Maintainer, 25 Dec 2026). */
export const CARDS: readonly Card[] = [
  ragasCard,
  rareCard,
  ageCard,
  composersCard,
  artistsCard,
  sabhasCard,
  topicsCard,
  coloursCard,
];

/** The cards a season has, in order: one with too little to say is left out (gates.ts). */
export const cardsFor = (figures: Figures) => CARDS.filter(({ id }) => SHOWS[id](figures));
