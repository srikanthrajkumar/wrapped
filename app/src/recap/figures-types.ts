// What the Recap page and its cards are drawn from: counted from the log each time and never
// stored (constitution III). recap/figures.ts works it out.

import type { Colour } from '../model';
import type { Season, Song } from './cloth';
import type { Heard } from './kinds';

export interface Counted {
  name: string;
  n: number;
}

/** When a Composer lived, or when they wrote where that is all that's known (`from`, `to`). */
export interface ComposerDates {
  born?: number;
  died?: number;
  from?: number;
  to?: number;
  living?: boolean;
  approx?: boolean;
}

export interface ComposerCount extends Counted {
  key: string;
  dates: ComposerDates | null;
}

export interface RagaCount extends Counted {
  /** What it is counted and coloured by: the group key, or `typed:` and its folded name. */
  key: string;
  /** The Linked names it was logged under besides `name`, most used first; none for most. */
  others: string[];
}

export interface RareRaga {
  key: string;
  name: string;
  /** Its songs in the catalog, the ragamalikas it is part of included. */
  songs: number;
  /** The titles of what was heard in it, in the order heard. */
  heard: string[];
}

export interface SabhaCount extends Counted {
  /** Its Events in the order heard, each its songs. */
  events: Song[][];
}

export interface TopicCount extends Counted {
  songs: Song[];
  /** The Composer of most of its songs. */
  top: Counted | null;
}

export interface Age {
  year: number;
  age: number;
}

/** How many songs a Detail is logged on, of those it applies to: one marked Not applicable is in
 * neither, and Unknown is not logged. */
export interface Known {
  songs: number;
  of: number;
}

export interface Figures {
  /** The Concerts, Dances and Harikathas heard. */
  heard: Heard;
  items: number;
  /** How much of each Detail the cards count is known (gates.ts). */
  known: Record<'raga' | 'composer' | 'subject', Known>;
  /** The dates as the cards' foot shows them: "8–16 Dec 2026". */
  range: string;
  /** The year of the last Event, where the Composers' line of time ends. */
  lastYear: number;
  season: Season;
  /** Most heard first, as is every list here; equal counts by name. */
  ragas: RagaCount[];
  /** Rarest first. */
  rare: RareRaga[];
  /** Every song in the catalog. */
  catalogSongs: number;
  composers: ComposerCount[];
  age: { main: Age; second: Age | null } | null;
  /** The Artists seen at two Events or more. */
  artists: Counted[];
  sabhas: SabhaCount[];
  topics: TopicCount[];
  /** Outfits by main colour; an outfit is one Artist at one Event. */
  colours: { colour: Colour; n: number }[];
  outfits: number;
  /** Outfits there were to log. */
  outfitsSeen: number;
}
