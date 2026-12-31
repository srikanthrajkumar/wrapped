// The index of the catalog's words that Item search looks in (ADR 0015; docs/design/search-words.md
// §2). Each song is broken into words by field: its title, title aliases and first line, and
// through its Raga, Composer, Tala and Form, theirs. A Raga's words are kept once, with the list of
// its songs, not once per song.
//
// Built in a Web Worker (search-worker.ts), so it holds nothing but typed arrays, letters
// included, which are handed to the page without copying.

import { fold } from './fold';
import type { Catalog, Song } from './load';
import { looseKey, typedKey } from './spelling';

/**
 * Where a word was found. The first four are shared: the songs of a Raga, Composer, Tala or Form
 * are reached through it, and these are their places in `WordIndex.shared`.
 */
export const FIELD = {
  raga: 0,
  composer: 1,
  tala: 2,
  form: 3,
  title: 4,
  alias: 5,
  firstLine: 6,
} as const;

/**
 * The forms a rasika types to find their songs ("thillana behag"), most of which don't carry the
 * word in their title. Not kriti or kirtanam, which name nearly every song, nor "other".
 */
const FORM_WORDS = new Set(
  [
    ...['varnam', 'padavarnam', 'padam', 'tillana', 'javali', 'ragamalika'],
    ...['geetam', 'svarajati', 'sabdam', 'bhajan', 'viruttam', 'shlokam'],
  ].map(fold),
);
const isFormWord = (form: string | null) => form !== null && FORM_WORDS.has(fold(form));

/** Texts one after the other, a byte a letter: the i-th is `letters` from `starts[i]` to `starts[i + 1]`. */
export interface Texts {
  letters: Uint8Array;
  starts: Int32Array;
}

/** Lists of numbers in one array: the i-th is `data.slice(start[i], start[i + 1])`. */
export interface Lists {
  start: Int32Array;
  data: Int32Array;
}

/** Every word in one spelling, and the words to try for a key, so none need the whole list tried. */
export interface Words extends Texts {
  /** The words that start with each two letters (`runOf`). */
  starting: Lists;
  /**
   * The words that hold each three letters, one as often as it holds them; and by their last two,
   * with none after.
   */
  holding: Lists;
}

/** The Ragas, Composers, Talas or Forms, each reaching its songs. */
export interface Shared {
  /** The songs of each, as entries. */
  songs: Lists;
  /** Those of each entry: a ragamalika has several Ragas. */
  of: Lists;
  /** The words of each, as `packed` words. */
  words: Lists;
}

/**
 * Entries are what a search returns: the catalog's Ragas, then its Composers, then its songs, each
 * in the catalog's order. A word is a number too, its place in `spellings`.
 */
export interface WordIndex {
  entries: number;
  /** Every distinct word, as typed, in its usual and in its loose spelling. */
  spellings: [Words, Words, Words];
  /** Where each word is found, as `packed` entries, or Ragas, Composers, Talas or Forms. */
  places: Lists;
  /** By `FIELD`: Ragas, Composers, Talas, Forms. */
  shared: [Shared, Shared, Shared, Shared];
  /** Each entry's own words, as `packed` words: a song's title, aliases and first line. */
  own: Lists;
  /** Every entry's names in the usual spelling, word by word, its title or display name first. */
  names: Texts;
  /** The same, joined: "vatapiganapatim". */
  joined: Texts;
  /** Where each entry's names start among `names`; the next entry's start ends them. */
  namesOf: Int32Array;
  /** The length of each entry's shortest name, joined; 0 with none. */
  shortest: Uint16Array;
  /** The first letters of each entry's words, a bit each (`letterBit`). */
  initials: Uint32Array;
}

/** A place or a word with the field it is found in, and whether it is the whole of the text there. */
const packed = (n: number, field: number, whole: boolean) => (n << 4) | (whole ? 8 : 0) | field;
export const unpack = (p: number) => p >> 4;
export const fieldOf = (p: number) => p & 7;
export const isWhole = (p: number) => (p & 8) !== 0;

/** The bit of a word's first letter; every digit shares one. */
export function letterBit(word: string): number {
  const letter = word.charCodeAt(0) - 97;
  return letter >= 0 && letter < 26 ? 1 << letter : 1 << 26;
}

/** Letters and digits, and 0 for none, past a word's end. */
export const LETTERS = 37;
const letterNumber = (code: number | undefined) =>
  code === undefined ? 0 : code >= 97 ? code - 96 : code - 21;
/** The number of a run of letters: the list in `Words` for it. */
export const runOf = (a?: number, b?: number, c?: number): number =>
  (c === undefined ? 0 : letterNumber(c) * LETTERS * LETTERS) +
  letterNumber(a) * LETTERS +
  letterNumber(b);

/** `list` holds only the folds' letters, digits and spaces, so each letter is one byte. */
function textsOf(list: string[]): Texts {
  const starts = new Int32Array(list.length + 1);
  list.forEach((text, i) => {
    starts[i + 1] = starts[i]! + text.length;
  });
  return { letters: new TextEncoder().encode(list.join('')), starts };
}

/** Work done in small steps, pausing (`yield`) after each. */
type Steps<T> = Generator<undefined, T>;
/** How many songs or names are taken in between pauses: a millisecond or so of work on a phone. */
const STEP = 64;
/** And how many words or places are listed, which takes far less for each. */
const LIST_STEP = 2048;

type Add = (list: number, value: number) => void;
/** Lists from what `each` adds for every number up to `from`, the same both times it is asked. */
function* listsOf(count: number, from: number, each: (i: number, add: Add) => void): Steps<Lists> {
  const start = new Int32Array(count + 1);
  const next = new Int32Array(count + 1);
  let data = new Int32Array(0);
  const counted: Add = (list) => {
    start[list + 1]! += 1;
  };
  const filled: Add = (list, value) => {
    data[next[list]!++] = value;
  };
  for (const add of [counted, filled]) {
    if (add === filled) {
      for (let i = 0; i < count; i += 1) start[i + 1]! += start[i]!;
      next.set(start);
      data = new Int32Array(start[count]!);
    }
    for (let i = 0; i < from; i += 1) {
      each(i, add);
      if (i % LIST_STEP === LIST_STEP - 1) yield;
    }
    yield;
  }
  return { start, data };
}

function* wordsOf(list: string[]): Steps<Words> {
  const { letters, starts } = textsOf(list);
  yield;
  const starting = yield* listsOf(LETTERS ** 2, list.length, (word, add) => {
    const [from, to] = [starts[word]!, starts[word + 1]!];
    add(runOf(letters[from], from + 1 < to ? letters[from + 1] : undefined), word);
  });
  const holding = yield* listsOf(LETTERS ** 3, list.length, (word, add) => {
    const to = starts[word + 1]!;
    for (let at = starts[word]! + 2; at <= to; at += 1) {
      add(runOf(letters[at - 2], letters[at - 1], at < to ? letters[at] : undefined), word);
    }
  });
  return { letters, starts, starting, holding };
}

/**
 * Builds the index in small steps, so a page that has to build it itself (open-search.ts) can
 * answer taps in between.
 */
export function* wordIndexSteps(catalog: Catalog): Steps<WordIndex> {
  const { ragas, composers, talas, forms, songs } = catalog;
  const firstComposer = ragas.length;
  const firstSong = firstComposer + composers.length;
  const entries = firstSong + songs.length;

  const wordIds = new Map<string, number>();
  const typed: string[] = [];
  const usual: string[] = [];
  const loose: string[] = [];
  const idOf = (word: string) => {
    let id = wordIds.get(word);
    if (id === undefined) {
      id = typed.length;
      wordIds.set(word, id);
      const key = fold(word);
      typed.push(word);
      usual.push(key);
      loose.push(looseKey(key));
    }
    return id;
  };

  // Every word found somewhere, one after the other: the word, and its packed place.
  const foundWords: number[] = [];
  const foundPlaces: number[] = [];
  /** Takes in a text's words, and the text joined; returns its usual spelling, word by word. */
  const take = (text: string, place: number, field: number): string => {
    const key = typedKey(text);
    if (key === '') return '';
    const words = [...new Set(key.split(' '))];
    const joined = key.replaceAll(' ', '');
    const add = (word: string, whole: boolean) => {
      foundWords.push(idOf(word));
      foundPlaces.push(packed(place, field, whole));
    };
    for (const word of words) if (word !== joined) add(word, false);
    add(joined, true);
    return fold(key);
  };

  const names: string[] = [];
  const namesOf = new Int32Array(entries + 1);
  const nameEntry = (entry: number, texts: string[]) => {
    names.push(...new Set(texts.filter((text) => text !== '')));
    namesOf[entry + 1] = names.length;
  };
  for (const [r, raga] of ragas.entries()) {
    // An entry that is no Raga keeps its number, but has no names to be found by.
    const all = new Set(raga.kind === 'none' ? [] : [raga.display, ...raga.aliases]);
    nameEntry(
      r,
      [...all].map((name) => take(name, r, FIELD.raga)),
    );
    if (r % STEP === 0) yield;
  }
  for (const [c, composer] of composers.entries()) {
    const all = new Set([composer.display, ...composer.aliases]);
    nameEntry(
      firstComposer + c,
      [...all].map((name) => take(name, c, FIELD.composer)),
    );
    if (c % STEP === 0) yield;
  }
  talas.forEach((tala, t) => take(tala.display, t, FIELD.tala));
  forms.forEach((form, f) => {
    if (isFormWord(form)) take(form, f, FIELD.form);
  });
  yield;
  for (let s = 0; s < songs.length; s += 1) {
    const song = songs[s]!;
    const entry = firstSong + s;
    nameEntry(entry, [
      take(song.title, entry, FIELD.title),
      ...song.titleAliases.map((alias) => take(alias, entry, FIELD.alias)),
      take(song.firstLine, entry, FIELD.firstLine),
    ]);
    if (s % STEP === 0) yield;
  }
  wordIds.clear();

  const places = yield* listsOf(typed.length, foundWords.length, (i, add) =>
    add(foundWords[i]!, foundPlaces[i]!),
  );
  /** The words of each place in the fields `inField` takes. */
  const foundIn = (count: number, inField: (field: number) => boolean) =>
    listsOf(count, foundWords.length, (i, add) => {
      const place = foundPlaces[i]!;
      const field = fieldOf(place);
      if (inField(field)) add(unpack(place), packed(foundWords[i]!, field, isWhole(place)));
    });
  const own = yield* foundIn(entries, (field) => field > FIELD.form);

  function* sharedOf<T>(
    field: number,
    all: T[],
    each: (song: Song) => (T | null)[],
  ): Steps<Shared> {
    const places = new Map<T | null, number>(all.map((one, i) => [one, i]));
    const ofSong: number[][] = [];
    for (const song of songs) {
      ofSong.push([...new Set(each(song))].flatMap((one) => places.get(one) ?? []));
      if (ofSong.length % LIST_STEP === 0) yield;
    }
    return {
      songs: yield* listsOf(all.length, songs.length, (s, add) =>
        ofSong[s]!.forEach((i) => add(i, firstSong + s)),
      ),
      of: yield* listsOf(entries, songs.length, (s, add) =>
        ofSong[s]!.forEach((i) => add(firstSong + s, i)),
      ),
      words: yield* foundIn(all.length, (f) => f === field),
    };
  }
  const shared: WordIndex['shared'] = [
    yield* sharedOf(FIELD.raga, ragas, (song) => [song.raga, ...song.ragamalika]),
    yield* sharedOf(FIELD.composer, composers, (song) => [song.composer]),
    yield* sharedOf(FIELD.tala, talas, (song) => [song.tala]),
    yield* sharedOf(FIELD.form, forms, (song) => [isFormWord(song.form) ? song.form : null]),
  ];

  const initials = new Uint32Array(entries);
  for (let i = 0; i < foundWords.length; i += 1) {
    const word = foundWords[i]!;
    const at = unpack(foundPlaces[i]!);
    const field = fieldOf(foundPlaces[i]!);
    const bits = letterBit(usual[word]!) | letterBit(loose[word]!);
    if (field > FIELD.form) initials[at]! |= bits;
    else {
      if (field === FIELD.raga) initials[at]! |= bits;
      if (field === FIELD.composer) initials[firstComposer + at]! |= bits;
      const { start, data } = shared[field]!.songs;
      for (let p = start[at]!; p < start[at + 1]!; p += 1) initials[data[p]!]! |= bits;
    }
    if (i % LIST_STEP === 0) yield;
  }

  const joinedNames: string[] = [];
  for (const name of names) {
    joinedNames.push(name.replaceAll(' ', ''));
    if (joinedNames.length % LIST_STEP === 0) yield;
  }
  const shortest = new Uint16Array(entries);
  for (let e = 0; e < entries; e += 1) {
    for (let n = namesOf[e]!; n < namesOf[e + 1]!; n += 1) {
      const { length } = joinedNames[n]!;
      if (shortest[e] === 0 || length < shortest[e]!) shortest[e] = length;
    }
  }
  yield;
  const inWords = textsOf(names);
  yield;
  const joined = textsOf(joinedNames);
  yield;

  return {
    entries,
    spellings: [yield* wordsOf(typed), yield* wordsOf(usual), yield* wordsOf(loose)],
    places,
    shared,
    own,
    names: inWords,
    joined,
    namesOf,
    shortest,
    initials,
  };
}

/** Builds the index in one go: in the worker, and in tests. */
export function buildWordIndex(catalog: Catalog): WordIndex {
  const steps = wordIndexSteps(catalog);
  for (;;) {
    const step = steps.next();
    if (step.done) return step.value;
  }
}

/** The buffers of the index's arrays, to hand from the worker to the page without copying. */
export function buffersOf(index: WordIndex): ArrayBuffer[] {
  const buffers = new Set<ArrayBuffer>();
  const gather = (value: unknown) => {
    if (ArrayBuffer.isView(value)) buffers.add(value.buffer as ArrayBuffer);
    else if (value !== null && typeof value === 'object') Object.values(value).forEach(gather);
  };
  gather(index);
  return [...buffers];
}
