// The line under a card's title: a few words from a composition that suits what the card shows
// (the Maintainer, 29 Dec 2026: "Yes, this direction", "just not with quotes"). It stands plain,
// with no composer or meaning. A card, colour or name not listed here has no line, and nothing else
// on it moves. Every composer died before 1922, so the words are free to use.
//
// To change a line, change it here only. A new one must fit its width at full size (the tests say).

import type { Colour } from '../model';
import type { Figures } from './figures-types';
import { foldName } from '../catalog/fold-name';

/** Words with their language, for a screen reader. They are in English letters, hence "-Latn". */
export interface Line {
  text: string;
  lang: 'kn-Latn' | 'sa-Latn' | 'ta-Latn' | 'te-Latn';
}

const line = (language: 'kn' | 'sa' | 'ta' | 'te', text: string): Line => ({
  text,
  lang: `${language}-Latn`,
});

/** By card, whatever the season held (the Maintainer, 29 Dec 2026: "Yes, all three", then "A, Enneramum"). */
const ALWAYS: Record<string, Line> = {
  // Tyagaraja, Andolika: the nectar of raga.
  'top-ragas': line('te', 'Raga sudha rasa'),
  // Tyagaraja, Shri: so many great souls.
  composers: line('te', 'Endaro mahanubhavulu'),
  // Tyagaraja, Mayamalavagaula: I bow to the masters.
  artists: line('te', 'Vidulaku mrokkeda'),
  // Gopalakrishna Bharati, Devagandhari: always in your presence.
  sabhas: line('ta', 'Enneramum undan sannidhiyile'),
};

/** On What the artists wore, for a colour with none of its own. Tyagaraja, Kannadagaula: can one
 * take in such beauty? */
const ANY_COLOUR = line('te', 'Sogasu juda tarama');

/** On What the artists wore, by the colour worn most (the Maintainer, 29 Dec 2026: "Yes, as drawn"). */
const BY_COLOUR: Record<Colour, Line> = {
  // Subramania Bharati: white lotus.
  white: line('ta', 'Vellai thamarai'),
  red: ANY_COLOUR,
  // Muthuswami Dikshitar, Balagopala, Bhairavi: whose body is like a blue rain cloud.
  blue: line('sa', 'Neela neerada sharira'),
  orange: ANY_COLOUR,
  // Tyagaraja, Varali: lovelier each time I look, O gold-clad one.
  yellow: line('te', 'Kana kana ruchira kanaka vasana'),
  brown: ANY_COLOUR,
  pink: ANY_COLOUR,
  beige: ANY_COLOUR,
  // Tondaradippodi Alvar, Tirumalai 2: a form like a great green hill.
  green: line('ta', 'Pachai mamalai pol meni'),
  purple: ANY_COLOUR,
  grey: ANY_COLOUR,
  // Subramania Bharati, Yadukulakambhoji: in the crow's wing, Nandalala.
  black: line('ta', 'Kakkai siraginile Nandalala'),
};

/**
 * On Who the songs were about, by the first name on it, as the card shows it (forms.ts). The
 * Maintainer, 29 Dec 2026: "rest okay" to all but Vishnu's, then "A, O Rangashayi" for that.
 */
const BY_NAME: Record<string, Line> = {
  // Syama Sastri, Kalyani: daughter of the Himalaya, protect me.
  Devi: line('sa', 'Himadri sute pahi mam'),
  // Tyagaraja, Pantuvarali: Shambho, great god.
  Shiva: line('sa', 'Shambho Mahadeva'),
  // Vyasatirtha, Yamunakalyani: Krishna, come quickly.
  Krishna: line('kn', 'Krishna nee begane baro'),
  // Sadasiva Brahmendra, Yamunakalyani: drink the nectar of Rama.
  Rama: line('sa', 'Pibare ramarasam'),
  // Muthuswami Dikshitar, Nata: Swaminatha, protect me soon.
  Murugan: line('sa', 'Swaminatha paripalayashu mam'),
  // Muthuswami Dikshitar, Hamsadhvani: Ganapati of Vatapi.
  Ganesha: line('sa', 'Vatapi Ganapatim'),
  // Tyagaraja, Kambhoji: O you who recline at Srirangam.
  Vishnu: line('te', 'O Rangashayi'),
  // Purandara Dasa, Sindhubhairavi: who dwells on Venkatachala.
  Venkateshwara: line('sa', 'Venkatachala nilayam'),
};
const byName = new Map(Object.entries(BY_NAME).map(([name, line]) => [foldName(name), line]));

/** Every line, for the tests. */
export const LINES: readonly Line[] = [
  ...Object.values(ALWAYS),
  ...Object.values(BY_COLOUR),
  ...Object.values(BY_NAME),
];

/** The line for a card, or null for none. On a tie, by the colour or name drawn first. */
export function lineFor(card: string, figures: Figures): Line | null {
  if (card === 'colours') return BY_COLOUR[figures.colours[0]!.colour];
  if (card === 'who-the-songs-were-about') {
    return byName.get(foldName(figures.topics[0]!.name)) ?? null;
  }
  return ALWAYS[card] ?? null;
}
