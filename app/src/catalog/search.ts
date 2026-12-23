// Item search (ADR 0015; docs/design/search-words.md): songs, Ragas and Composers found by any
// words, in any order, over an index of the catalog's words (word-index.ts).
//
// - Each typed word must be found in an entry: in a song's title, title aliases or first line, or
//   in the names of its Raga, Composer, Tala or Form; or in a Raga's or Composer's own names.
// - It is found where it starts a word or, from three letters, sits inside one ("nammi" in
//   Neranammiti), at the strictest spelling it can (spelling.ts), or with one slip.
// - An entry's score adds up its words' best places, weighed by field and by how closely each
//   matched, and a bonus for a title spelled out in order.
// - A filter (a Raga with its Linked ragas, a Composer, or both) narrows the songs only: Raga and
//   Composer entries are always searched whole (docs/design/item-search-filter.md).

import { fold } from './fold';
import type { Catalog, Composer, Raga, Song } from './load';
import {
  goesOnWith,
  lettersOf,
  looseKey,
  SLIP_FROM,
  spellings,
  startsWithOneSlip,
  typedKey,
} from './spelling';
import {
  buildWordIndex,
  FIELD,
  fieldOf,
  isWhole,
  letterBit,
  LETTERS,
  runOf,
  unpack,
  type Lists,
  type Texts,
  type WordIndex,
  type Words,
} from './word-index';

export type SearchResult =
  /** `near`: no song has every word typed, and this one lacks one of them. */
  | { kind: 'song'; song: Song; near?: true }
  | { kind: 'raga'; raga: Raga }
  | { kind: 'composer'; composer: Composer };

/** What narrows the songs, by catalog key: a Raga (with its Linked ragas), a Composer, or both. */
export interface SearchFilter {
  raga?: string | null;
  composer?: string | null;
}

export interface CatalogIndex {
  search(query: string, limit?: number, filter?: SearchFilter): SearchResult[];
}

export const DEFAULT_LIMIT = 20;

// The weights (docs/design/search-words.md §1).

/** What a word counts, by the field it is found in. */
const FIELD_WEIGHT: number[] = [];
FIELD_WEIGHT[FIELD.raga] = 3.5;
FIELD_WEIGHT[FIELD.composer] = 3.5;
FIELD_WEIGHT[FIELD.tala] = 1;
FIELD_WEIGHT[FIELD.form] = 3.5;
FIELD_WEIGHT[FIELD.title] = 4;
FIELD_WEIGHT[FIELD.alias] = 2.5;
FIELD_WEIGHT[FIELD.firstLine] = 2;
/** What it counts for a Raga's or Composer's own row. */
const ROW_WEIGHT = 4;
/** By spelling: as typed, usual, loose. */
const SPELLING_WEIGHT = [1, 0.85, 0.75];
const SLIP_WEIGHT = 0.55;
/** Inside a word rather than starting it; the whole of a word; the whole of a title or name. */
const INSIDE = 0.6;
const WHOLE_WORD = 1.2;
const WHOLE_NAME = 1.1;
/**
 * A Raga or Composer whose whole name is met more loosely than another's: typing "kanada" means
 * Kanada, not Kannada.
 */
const OUTSPELT = 0.75;
/** Up to this much for the share of a title, or name, that the typed words spell in order. */
const COVER_BONUS = 2;
/** For a typed word that goes on inside one of the title's words ("nera nammi"), what sitting
 * inside it cost. */
const PIECE_BONUS = FIELD_WEIGHT[FIELD.title]! * SPELLING_WEIGHT[1]! * (1 - INSIDE);
/** Scores are added in whole thousandths, so the order of adding never changes a ranking. */
const SCALE = 1000;

/** A typed word sits inside a word of the catalog from this many letters. */
const INSIDE_FROM = 3;
/** And inside a Raga's, Composer's or Form's from this many: "adi" is not in "kanadaadi". */
const INSIDE_NAME_FROM = 5;
/** From this many words, songs lacking one show when no song has them all. */
const NEAR_FROM = 3;
/** The words of a query that count, the first of them: a pasted verse costs no more than these. */
const MOST_WORDS = 12;
/** Entries few enough to try a word on one by one, rather than look it up in the whole catalog. */
const FEW = 400;
/** Enough looked-up words for a query being typed and corrected. */
const WORD_CACHE_SIZE = 32;

/** No spelling: a word not met whole. */
const NONE = 9;

/** Some entries, and a score for each. */
interface Scores {
  entries: Int32Array;
  scores: Int32Array;
}

const list = ({ start, data }: Lists, i: number) => data.subarray(start[i]!, start[i + 1]!);
const length = (texts: Texts, i: number) => texts.starts[i + 1]! - texts.starts[i]!;
const textOf = ({ letters, starts }: Texts, i: number) =>
  String.fromCharCode(...letters.subarray(starts[i], starts[i + 1]));

/** One spelling of a typed word. */
interface Key {
  text: string;
  letters: Uint8Array;
}
const keysOf = (word: string): Key[] =>
  spellings(word).map((text) => ({ text, letters: lettersOf(text) }));

/** The words a key can start, or with `inside` sit in; null for all of them. */
function toTry({ starting, holding }: Words, { letters }: Key, inside: boolean) {
  const [a, b] = letters;
  if (b === undefined) return null;
  if (!inside) return list(starting, runOf(a, b));
  if (letters.length === 2) {
    // Two letters left of three ("cha" is loosely "ca"): with any letter after them, or none.
    const words: number[] = [];
    for (let after = 0; after < LETTERS; after += 1) {
      for (const word of list(holding, runOf(a, b) + after * LETTERS ** 2)) words.push(word);
    }
    return words;
  }
  let fewest: Int32Array | null = null;
  for (let i = 2; i < letters.length; i += 1) {
    const words = list(holding, runOf(letters[i - 2], letters[i - 1], letters[i]));
    if (!fewest || words.length < fewest.length) fewest = words;
  }
  return fewest;
}
/** The words that start with a key's first letter, as those one slip from it do. */
const sameFirstLetter = ({ starting: { start, data } }: Words, { letters }: Key) =>
  data.subarray(start[runOf(letters[0])]!, start[runOf(letters[0]) + runOf(97)]!);

/** Where a word was met: not at all, at its start, or inside it. */
const NOWHERE = 0;
const AT_START = 1;
const WITHIN = 2;
/** Where `letters[from, to)` holds the key, inside it only when `inside` is asked for. */
function placeOf(key: Uint8Array, letters: Uint8Array, from: number, to: number, inside: boolean) {
  if (goesOnWith(key, 0, letters, from, to)) return AT_START;
  if (!inside) return NOWHERE;
  const first = key[0]!;
  for (let at = from + 1; at <= to - key.length; at += 1) {
    if (letters[at] === first && goesOnWith(key, 1, letters, at + 1, to)) return WITHIN;
  }
  return NOWHERE;
}

/** Searches the catalog over its index, which must be built from the same catalog. */
export function searchOver(catalog: Catalog, index: WordIndex): CatalogIndex {
  const { spellings: words, places, shared, own, names, joined, namesOf } = index;
  const wordCount = words[0].starts.length - 1;
  const firstComposer = catalog.ragas.length;
  const firstSong = firstComposer + catalog.composers.length;
  /** Where the rows of Ragas and of Composers start among the entries, by field. */
  const rows = [0, firstComposer];

  const resultOf = (entry: number, near = false): SearchResult => {
    if (entry < firstComposer) return { kind: 'raga', raga: catalog.ragas[entry]! };
    if (entry < firstSong) {
      return { kind: 'composer', composer: catalog.composers[entry - firstComposer]! };
    }
    const song = catalog.songs[entry - firstSong]!;
    return near ? { kind: 'song', song, near } : { kind: 'song', song };
  };

  // One typed word against the catalog's words.

  // For each word of the catalog, how the typed word met it: the best weight (0: not at all), the
  // strictest spelling at which the two are the same word, and whether it starts it.
  const weight = new Float32Array(wordCount);
  const wholeAt = new Uint8Array(wordCount).fill(NONE);
  const starting = new Uint8Array(wordCount);
  const met: number[] = [];
  const meet = (word: number, w: number, whole: number, start: boolean) => {
    if (weight[word] === 0) met.push(word);
    if (w > weight[word]!) weight[word] = w;
    if (whole < wholeAt[word]!) wholeAt[word] = whole;
    if (start) starting[word] = 1;
  };

  const slipsIn = (keys: Key[], spelling: number, word: number) => {
    const { letters, starts } = words[spelling]!;
    const key = keys[spelling]!.letters;
    return (
      key.length >= SLIP_FROM && startsWithOneSlip(key, letters, starts[word]!, starts[word + 1]!)
    );
  };

  /**
   * The words the last typed word met. What a longer one meets at a spelling is among them when
   * it goes on from the last at that spelling, so as a word grows only they are tried.
   */
  let last: { keys: Key[]; met: Int32Array } | null = null;

  /** Fills `met` and its weights for one typed word of two letters or more. */
  function meetWords(keys: Key[]) {
    met.length = 0;
    const inside = keys[1]!.text.length >= INSIDE_FROM;
    const before = last;
    const goesOn = (spelling: number) =>
      before !== null &&
      before.keys[1]!.text.length >= INSIDE_FROM &&
      keys[spelling]!.text.startsWith(before.keys[spelling]!.text);
    for (let spelling = 0; spelling < 3; spelling += 1) {
      const key = keys[spelling]!;
      if (key.text === '') continue;
      const { letters, starts } = words[spelling]!;
      const w = SPELLING_WEIGHT[spelling]!;
      const among = goesOn(spelling) ? before!.met : toTry(words[spelling]!, key, inside);
      const count = among ? among.length : wordCount;
      for (let i = 0; i < count; i += 1) {
        const word = among ? among[i]! : i;
        const from = starts[word]!;
        const to = starts[word + 1]!;
        const place = placeOf(key.letters, letters, from, to, inside);
        if (place === AT_START) {
          const whole = to - from === key.letters.length;
          meet(word, whole ? w * WHOLE_WORD : w, whole ? spelling : NONE, true);
        } else if (place === WITHIN) meet(word, w * INSIDE, NONE, false);
      }
    }
    // One slip is tried at the usual and at the loose spelling, so loose spellings only ever add.
    const slip = [1, 2].filter((spelling) => keys[spelling]!.letters.length >= SLIP_FROM);
    // The last word met every slip of this one only if slips were looked for at both spellings.
    const held =
      goesOn(1) &&
      goesOn(2) &&
      before!.keys[1]!.letters.length >= SLIP_FROM &&
      before!.keys[2]!.letters.length >= SLIP_FROM;
    for (const spelling of slip) {
      for (const word of held ? before!.met : sameFirstLetter(words[spelling]!, keys[spelling]!)) {
        if (slipsIn(keys, spelling, word)) meet(word, SLIP_WEIGHT, NONE, true);
      }
    }
    last = { keys, met: Int32Array.from(met) };
  }

  /** Whether a match in a shared name counts: inside one, only from five letters. */
  const countsInName = (field: number, start: boolean, usual: string) =>
    start || field === FIELD.tala || usual.length >= INSIDE_NAME_FROM;
  /** Ragas and Composers, whose names another may outspell. */
  const isRowField = (field: number) => field <= FIELD.composer;

  const scratch = new Float32Array(index.entries);
  const reached: number[] = [];
  const raise = (entry: number, score: number) => {
    if (scratch[entry] === 0) reached.push(entry);
    if (score > scratch[entry]!) scratch[entry] = score;
  };

  /** A typed word's score on every entry it is found in. */
  function scoresOf(typed: string): Scores {
    const keys = keysOf(typed);
    meetWords(keys);
    // The strictest spelling at which this is a Raga's, or a Composer's, whole name.
    const strictest = [NONE, NONE];
    for (const word of met) {
      const whole = wholeAt[word]!;
      if (whole === NONE) continue;
      for (let p = places.start[word]!; p < places.start[word + 1]!; p += 1) {
        const field = fieldOf(places.data[p]!);
        if (isRowField(field) && isWhole(places.data[p]!) && whole < strictest[field]!) {
          strictest[field] = whole;
        }
      }
    }
    reached.length = 0;
    for (const word of met) {
      const w = weight[word]!;
      const whole = wholeAt[word]!;
      const start = starting[word] === 1;
      weight[word] = 0;
      wholeAt[word] = NONE;
      starting[word] = 0;
      for (let p = places.start[word]!; p < places.start[word + 1]!; p += 1) {
        const at = unpack(places.data[p]!);
        const field = fieldOf(places.data[p]!);
        const named = isWhole(places.data[p]!) ? w * WHOLE_NAME : w;
        if (field > FIELD.form) {
          raise(at, named * FIELD_WEIGHT[field]!);
          continue;
        }
        if (!countsInName(field, start, keys[1]!.text)) continue;
        const score = isRowField(field) && whole > strictest[field]! ? named * OUTSPELT : named;
        if (isRowField(field)) raise(rows[field]! + at, score * ROW_WEIGHT);
        const { songs } = shared[field]!;
        const songScore = score * FIELD_WEIGHT[field]!;
        for (let s = songs.start[at]!; s < songs.start[at + 1]!; s += 1) {
          raise(songs.data[s]!, songScore);
        }
      }
    }
    const scores = new Int32Array(reached.length);
    for (let i = 0; i < reached.length; i += 1) {
      scores[i] = Math.round(scratch[reached[i]!]! * SCALE);
      scratch[reached[i]!] = 0;
    }
    return { entries: Int32Array.from(reached), scores };
  }

  // Each spelling of every Raga's and every Composer's whole names, for `scoresOn`.
  const wholeNames = [shared[FIELD.raga], shared[FIELD.composer]].map(({ words: list }) => {
    const sets = [new Set<string>(), new Set<string>(), new Set<string>()];
    for (const p of list.data) {
      if (!isWhole(p)) continue;
      words.forEach((texts, spelling) => sets[spelling]!.add(textOf(texts, unpack(p))));
    }
    return sets;
  });

  /**
   * The same scores as `scoresOf`, on the given entries only, by trying the typed word on their own
   * words: for a word typed after others that leave few entries ("nera nammi ka").
   */
  function scoresOn(typed: string, on: Int32Array): Scores {
    const keys = keysOf(typed);
    const inside = keys[1]!.text.length >= INSIDE_FROM;
    const strictest = wholeNames.map((sets) => {
      const at = sets.findIndex((set, spelling) => set.has(keys[spelling]!.text));
      return at === -1 ? NONE : at;
    });
    // How the typed word meets each word it is tried on, worked out once.
    interface Meeting {
      w: number;
      whole: number;
      start: boolean;
    }
    const meetings = new Map<number, Meeting>();
    const meeting = (word: number): Meeting => {
      const known = meetings.get(word);
      if (known) return known;
      const m: Meeting = { w: 0, whole: NONE, start: false };
      words.forEach(({ letters, starts }, spelling) => {
        const key = keys[spelling]!;
        if (key.text === '') return;
        const w = SPELLING_WEIGHT[spelling]!;
        const from = starts[word]!;
        const to = starts[word + 1]!;
        const place = placeOf(key.letters, letters, from, to, inside);
        if (place === AT_START) {
          const whole = to - from === key.letters.length;
          m.w = Math.max(m.w, whole ? w * WHOLE_WORD : w);
          if (whole) m.whole = Math.min(m.whole, spelling);
          m.start = true;
        } else if (place === WITHIN) m.w = Math.max(m.w, w * INSIDE);
      });
      if (slipsIn(keys, 1, word) || slipsIn(keys, 2, word)) {
        m.w = Math.max(m.w, SLIP_WEIGHT);
        m.start = true;
      }
      // Rounded as `weight` rounds it, so both ways give the very same scores.
      m.w = Math.fround(m.w);
      meetings.set(word, m);
      return m;
    };
    /** The best score of a list of words, each weighed by its field, or as a row. */
    const best = (list: Lists, i: number, asRow = false) => {
      let top = 0;
      for (let p = list.start[i]!; p < list.start[i + 1]!; p += 1) {
        const { w, whole, start } = meeting(unpack(list.data[p]!));
        if (w === 0) continue;
        const field = fieldOf(list.data[p]!);
        if (field <= FIELD.form && !countsInName(field, start, keys[1]!.text)) continue;
        let score = isWhole(list.data[p]!) ? w * WHOLE_NAME : w;
        if (isRowField(field) && whole > strictest[field]!) score *= OUTSPELT;
        top = Math.max(top, Math.fround(score * (asRow ? ROW_WEIGHT : FIELD_WEIGHT[field]!)));
      }
      return top;
    };
    const found: number[] = [];
    const scores: number[] = [];
    for (const entry of on) {
      let top: number;
      if (entry < firstComposer) top = best(shared[FIELD.raga].words, entry, true);
      else if (entry < firstSong) {
        top = best(shared[FIELD.composer].words, entry - firstComposer, true);
      } else {
        top = best(own, entry);
        for (const { of, words: theirs } of shared) {
          for (let p = of.start[entry]!; p < of.start[entry + 1]!; p += 1) {
            top = Math.max(top, best(theirs, of.data[p]!));
          }
        }
      }
      if (top > 0) {
        found.push(entry);
        scores.push(Math.round(top * SCALE));
      }
    }
    return { entries: Int32Array.from(found), scores: Int32Array.from(scores) };
  }

  // Words already looked up, so one typed earlier in the query is not looked up again on every
  // later keystroke, nor on a backspace. Always the whole catalog's, whatever the filter.
  const cache = new Map<string, Scores>();
  function lookedUp(typed: string): Scores {
    const known = cache.get(typed);
    const scores = known ?? scoresOf(typed);
    cache.delete(typed);
    cache.set(typed, scores);
    if (cache.size > WORD_CACHE_SIZE) cache.delete(cache.keys().next().value!);
    return scores;
  }

  // Whole queries.

  const sums = new Int32Array(index.entries);
  const counts = new Uint8Array(index.entries);
  /** The entries in every list, their scores added up. */
  function inAll(lists: Scores[]): Scores {
    if (lists.length === 1) return lists[0]!;
    const [first, ...rest] = [...lists].sort((a, b) => a.entries.length - b.entries.length);
    const { entries, scores } = first!;
    entries.forEach((entry, i) => {
      counts[entry] = 1;
      sums[entry] = scores[i]!;
    });
    rest.forEach((list, n) => {
      for (let i = 0; i < list.entries.length; i += 1) {
        const entry = list.entries[i]!;
        if (counts[entry] === n + 1) {
          counts[entry] = n + 2;
          sums[entry]! += list.scores[i]!;
        }
      }
    });
    const found = entries.filter((entry) => counts[entry] === lists.length);
    const added = found.map((entry) => sums[entry]!);
    for (const entry of entries) counts[entry] = 0;
    return { entries: found, scores: added };
  }

  /** The bits of a one-letter word: its letter in the usual and in the loose spelling. */
  const letterBits = (letter: string) => letterBit(letter) | letterBit(looseKey(letter));
  /** Whether each one-letter word starts a word of the entry. */
  const hasLetters = (entry: number, letters: number[]) =>
    letters.every((bits) => (index.initials[entry]! & bits) !== 0);

  /** The words of each Composer's names, and each name joined, as they are asked for. */
  const composerWords = new Map<number, Record<'words' | 'joined', Uint8Array[][]>>();
  /** A word in the usual and in the loose spelling. */
  const bothWays = (word: string) => [lettersOf(word), lettersOf(looseKey(word))];
  /**
   * A Composer's row shows only when each typed word starts a word of one of their names, or a
   * whole name joined: a half-typed title is not a Composer ("muthai th"). A slip counts only
   * within a word: across two, "Jayant" would be Jaya Anantaraman.
   */
  function composerShows(entry: number, typed: string[]): boolean {
    let theirs = composerWords.get(entry);
    if (!theirs) {
      const all: string[] = [];
      for (let n = namesOf[entry]!; n < namesOf[entry + 1]!; n += 1) all.push(textOf(names, n));
      theirs = {
        words: [...new Set(all.flatMap((name) => name.split(' ')))].map(bothWays),
        joined: all.map((name) => bothWays(name.replaceAll(' ', ''))),
      };
      composerWords.set(entry, theirs);
    }
    const { words, joined } = theirs;
    return typed.every((text) => {
      const word = bothWays(text);
      const starts = (one: Uint8Array[]) =>
        word.some((key, way) => goesOnWith(key, 0, one[way]!, 0, one[way]!.length));
      const slips = (one: Uint8Array[]) =>
        word.some((key, way) => key.length >= SLIP_FROM && startsWithOneSlip(key, one[way]!));
      return words.some((one) => starts(one) || slips(one)) || joined.some(starts);
    });
  }

  const SPACE = 32;
  /** Whether the letter at `at` of a name, joined, starts one of its words. */
  function startsWord(name: number, at: number): boolean {
    const { letters, starts } = names;
    let i = starts[name]!;
    for (let passed = 0; passed < at; i += 1) if (letters[i] !== SPACE) passed += 1;
    return at === 0 || letters[i] === SPACE;
  }

  /**
   * For how far the typed words, in order, spell one of the entry's names from its start: the
   * share of the name and of the letters typed, and a piece for each word that goes on inside one
   * of the name's words.
   */
  function bonus(entry: number, typed: Uint8Array[], again: boolean[], total: number): number {
    let best = 0;
    for (let name = namesOf[entry]!; name < namesOf[entry + 1]!; name += 1) {
      const from = joined.starts[name]!;
      const to = joined.starts[name + 1]!;
      for (let first = 0; first < typed.length; first += 1) {
        let run = 0;
        let pieces = 0;
        for (let i = first; i < typed.length; i += 1) {
          if (!goesOnWith(typed[i]!, 0, joined.letters, from + run, to)) break;
          // A repeated word is looked up once, so it earns no piece ("rama rama").
          if (i > first && !again[i] && !startsWord(name, run)) pieces += 1;
          run += typed[i]!.length;
        }
        if (run === 0) continue;
        const cover = COVER_BONUS * (run / (to - from)) * (run / total);
        best = Math.max(best, cover + PIECE_BONUS * pieces);
      }
    }
    return best;
  }
  /** The most that bonus can come to: every letter typed, and its shortest name whole. */
  const mostBonus = (entry: number, words: number, letters: number) =>
    (index.shortest[entry] ? COVER_BONUS * Math.min(1, letters / index.shortest[entry]!) : 0) +
    PIECE_BONUS * (words - 1);

  /** The entries a filter lets through, a mark each: every Raga and Composer, and its songs. */
  let narrowed: { key: string; mask: Uint8Array } | null = null;
  function maskOf(filter: SearchFilter | undefined): Uint8Array | null {
    const { raga, composer } = filter ?? {};
    if (!raga && !composer) return null;
    const key = `${raga ?? ''}\u0000${composer ?? ''}`;
    if (narrowed?.key === key) return narrowed.mask;
    const mask = new Uint8Array(index.entries);
    const wanted = (raga ? 1 : 0) | (composer ? 2 : 0);
    const mark = (field: 0 | 1, of: number, bit: number) => {
      const { start, data } = shared[field].songs;
      for (let p = start[of]!; p < start[of + 1]!; p += 1) mask[data[p]!]! |= bit;
    };
    // A key the catalog doesn't know marks nothing, so it narrows to nothing, never to everything.
    const group = raga ? catalog.ragaByKey.get(raga)?.groupKey : undefined;
    if (group !== undefined) {
      catalog.ragas.forEach((one, r) => {
        if (one.groupKey === group) mark(FIELD.raga, r, 1);
      });
    }
    catalog.composers.forEach((one, c) => {
      if (one.key === composer) mark(FIELD.composer, c, 2);
    });
    for (let entry = 0; entry < mask.length; entry += 1) {
      mask[entry] = entry < firstSong || mask[entry] === wanted ? 1 : 0;
    }
    narrowed = { key, mask };
    return mask;
  }

  /**
   * One letter, or only single letters, match too much to rank: the titles and Ragas starting with
   * the first, in catalog order, the other letters starting some word of theirs. Narrowed, only
   * titles: a Raga first would be the best match, which Enter would pick in place of the pin.
   */
  function byLetter([first, ...others]: string[], limit: number, mask: Uint8Array | null) {
    const letters = others.map(letterBits);
    const found: SearchResult[] = [];
    for (let entry = mask ? firstSong : 0; entry < index.entries; entry += 1) {
      if (entry === firstComposer) entry = firstSong;
      if (found.length >= limit || entry >= index.entries) break;
      const name = namesOf[entry]!;
      if (name === namesOf[entry + 1]! || (mask && !mask[entry])) continue;
      if (joined.letters[joined.starts[name]!] !== first!.charCodeAt(0)) continue;
      if (hasLetters(entry, letters)) found.push(resultOf(entry));
    }
    return found;
  }

  /** The entries with every word and letter typed. */
  function withEvery(words: string[], letters: number[], typed: string[]): Scores {
    // The word being typed, when not looked up yet, is only tried on what the others leave, if
    // that is little.
    const newest = words.at(-1)!;
    const others = words.slice(0, -1);
    let found: Scores;
    if (others.length > 0 && !cache.has(newest)) {
      const left = inAll(others.map(lookedUp));
      const scores = left.entries.length <= FEW ? scoresOn(newest, left.entries) : lookedUp(newest);
      found = inAll([left, scores]);
    } else found = inAll(words.map(lookedUp));
    const entries: number[] = [];
    const scores: number[] = [];
    found.entries.forEach((entry, i) => {
      if (letters.length > 0 && !hasLetters(entry, letters)) return;
      if (entry >= firstComposer && entry < firstSong && !composerShows(entry, typed)) return;
      entries.push(entry);
      scores.push(found.scores[i]!);
    });
    return { entries: Int32Array.from(entries), scores: Int32Array.from(scores) };
  }

  /**
   * The songs with all but one of the words and letters typed, each at its best. Never by letters
   * alone, which nearly any song has.
   */
  function withAllButOne(words: string[], letters: number[]): Scores {
    const best = new Int32Array(index.entries);
    const keep = (found: Scores, needed: number[]) =>
      found.entries.forEach((entry, i) => {
        if (entry < firstSong || found.scores[i]! <= best[entry]!) return;
        if (hasLetters(entry, needed)) best[entry] = found.scores[i]!;
      });
    const lists = words.map(lookedUp);
    const without = <T>(list: T[], skip: number) => list.filter((_, i) => i !== skip);
    if (lists.length > 1) lists.forEach((_, i) => keep(inAll(without(lists, i)), letters));
    letters.forEach((_, i) => keep(inAll(lists), without(letters, i)));
    const entries: number[] = [];
    for (let entry = firstSong; entry < best.length; entry += 1) {
      if (best[entry]! > 0) entries.push(entry);
    }
    return { entries: Int32Array.from(entries), scores: Int32Array.from(entries, (e) => best[e]!) };
  }

  const kindOrder = (entry: number) => (entry < firstComposer ? 0 : entry < firstSong ? 1 : 2);
  const titleLength = (entry: number) =>
    namesOf[entry] === namesOf[entry + 1] ? Infinity : length(joined, namesOf[entry]!);

  return {
    search(query, limit = DEFAULT_LIMIT, filter) {
      const needle = fold(query);
      if (needle === '') return [];
      const mask = maskOf(filter);
      const parts = needle.split(' ');
      if (parts.every((part) => part.length === 1)) return byLetter(parts, limit, mask);
      const typed = query
        .split(/\s+/)
        .map((word) => typedKey(word).replaceAll(' ', ''))
        .filter((word) => word !== '')
        .slice(0, MOST_WORDS);
      const inOrder = typed.map(fold);
      // A longer word past the last that counts.
      if (inOrder.every((word) => word.length === 1)) return byLetter(inOrder, limit, mask);
      const words = [...new Set(typed.filter((_, i) => inOrder[i]!.length > 1))];
      const letters = [...new Set(inOrder.filter((word) => word.length === 1))].map(letterBits);
      const longer = inOrder.filter((word) => word.length > 1);
      let found = withEvery(words, letters, longer);
      const near = found.entries.length === 0 && words.length + letters.length >= NEAR_FROM;
      if (near) found = withAllButOne(words, letters);

      const entries: number[] = [];
      const scores: number[] = [];
      found.entries.forEach((entry, i) => {
        if (mask && !mask[entry]) return;
        entries.push(entry);
        scores.push(found.scores[i]!);
      });
      // Only an entry that its most bonus could lift among the best `limit` has it worked out.
      const floor =
        entries.length > limit ? Int32Array.from(scores).sort()[entries.length - limit]! : 0;
      const typedLetters = inOrder.reduce((sum, word) => sum + word.length, 0);
      const spelled = inOrder.map(lettersOf);
      const again = inOrder.map((word, i) => inOrder.indexOf(word) !== i);
      const ranked: { entry: number; score: number }[] = [];
      entries.forEach((entry, i) => {
        const score = scores[i]! / SCALE;
        if (score + mostBonus(entry, inOrder.length, typedLetters) + 1e-9 < floor / SCALE) return;
        ranked.push({ entry, score: score + bonus(entry, spelled, again, typedLetters) });
      });
      // Even: a Raga's row, a Composer's, a song; then the shorter title; then catalog order.
      ranked.sort(
        (a, b) =>
          b.score - a.score ||
          kindOrder(a.entry) - kindOrder(b.entry) ||
          titleLength(a.entry) - titleLength(b.entry) ||
          a.entry - b.entry,
      );
      return ranked.slice(0, limit).map(({ entry }) => resultOf(entry, near));
    },
  };
}

/** Builds the index and searches over it, all here: for tests and tools. The app builds it in a
 * worker (open-search.ts). */
export function buildIndex(catalog: Catalog): CatalogIndex {
  return searchOver(catalog, buildWordIndex(catalog));
}
