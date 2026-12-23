// Prototype for docs/design/search-words.md: Item search by loose words, in any order, over an
// inverted index of words. Not shipped: the app's search, built from it (T127), is
// app/src/catalog/search.ts over word-index.ts. Kept as the record of the design.
//
// Each song is broken into words by field (title, title aliases, first line, Raga, Composer,
// Tala). Every distinct word is kept once, in three spellings:
//   - as typed: accents stripped and lower case, nothing else (tells Kanada from Kannada);
//   - usual: the app's fold (fold.ts: th/t, dh/d, sh/s, ee/i, oo/u, doubled letters);
//   - loose: the usual spelling with long and short e/i and o/u merged, and a few more (looseKey).
// A query word matches a word of the vocabulary when it starts it (or, from three letters,
// sits inside it), at the strictest spelling it can, or failing that with one slip (one
// letter wrong, missing, extra or two swapped) from five letters. Every query word must match
// somewhere in an entry; the entry's score is the sum over query words of their best match,
// weighted by field and by how strict the match was, in whole thousandths so that the order of
// adding never changes a ranking.

import { fold } from '../../app/src/catalog/fold';
import type { Catalog, Composer, Raga, Song } from '../../app/src/catalog/load';

export type SearchResult =
  | { kind: 'song'; song: Song }
  | { kind: 'raga'; raga: Raga }
  | { kind: 'composer'; composer: Composer };

export interface SearchFilter {
  raga?: string | null;
  composer?: string | null;
}

export interface Options {
  /** Loose spellings: c read as k as well as ch ("canada" for Kanada). Option C of §7. */
  cIsK: boolean;
  /** Loose spellings at all (off: as typed, usual and one slip only). Option A of §7. */
  loose: boolean;
  /** One slip allowed in words of this many letters or more (Infinity: none). */
  slipFrom: number;
  /** With nothing matching every word of three or more, show what matches all but one. */
  partial: boolean;
}

export const DEFAULT_OPTIONS: Options = { cIsK: false, loose: true, slipFrom: 5, partial: false };

// ---------------------------------------------------------------------------------------------
// Spellings

/** As typed: accents stripped, lower case, letters and digits only. */
export function typedKey(text: string): string {
  return text
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

/** Loose: from one usual-spelling word (fold.ts has already made th t, w v, ee i, oo u, …). */
export function looseKey(word: string, options: Options): string {
  let w = word.replace(/ph/g, 'p').replace(/jh/g, 'j').replace(/x/g, 'ks');
  // Harvard-Kyoto writes ch as c ("cakkani", "Pooci"); option C also reads c as k.
  w = options.cIsK ? w.replace(/ch/g, 'k').replace(/c/g, 'k') : w.replace(/ch/g, 'c');
  w = w
    // Long and short vowels, written either way: Nera, Neera; Koteeswara, Kooteeswara.
    .replace(/e/g, 'i')
    .replace(/o/g, 'u')
    // Gowla, Goula, Gaula (after o is u: gowla is guvla, goula guula).
    .replace(/u[vu]/g, 'au')
    // Thiyagaraja, Tyagaraja; Aiyar, Ayyar.
    .replace(/iy/g, 'y')
    .replace(/([a-z])\1+/g, '$1');
  // Mohanam, Mohana; Shivam, Shiva: a final m after a, from five letters. Gowlai, Gaula: a
  // final ai, the Tamil ending, likewise.
  if (w.length >= 5 && (w.endsWith('am') || w.endsWith('ai'))) w = w.slice(0, -1);
  return w;
}

// ---------------------------------------------------------------------------------------------
// Fields and weights

export const enum Field {
  Title = 0,
  Alias = 1,
  FirstLine = 2,
  Raga = 3,
  Composer = 4,
  Tala = 5,
  /** A Raga's or Composer's own row, by its names. */
  Self = 6,
  /** The song's Form, for the forms named by their word (FORM_WORDS). */
  Form = 7,
}

export const FIELD_WEIGHT = [4, 2.5, 2, 3.5, 3.5, 1, 4, 3.5];

/**
 * The forms whose word a rasika types to find them ("thillana behag"), indexed as a strong word
 * like a Raga or Composer. Not kriti or kirtanam, nearly every song, nor "other".
 */
export const FORM_WORDS = new Set([
  'varnam',
  'padavarnam',
  'padam',
  'tillana',
  'javali',
  'ragamalika',
  'geetam',
  'svarajati',
  'sabdam',
  'bhajan',
  'viruttam',
  'shlokam',
]);

export const enum Tier {
  Typed = 0,
  Usual = 1,
  Loose = 2,
  Slip = 3,
}
export const TIER_WEIGHT = [1, 0.85, 0.75, 0.55];
/** A Raga or Composer name met only more loosely than another one's whole name (Kannada for "kanada"). */
const OUTSPELT = 0.75;
/** Starting a word counts more than sitting inside it, and a whole word more again. */
const INSIDE = 0.6;
const WHOLE = 1.2;
/** A word that is the whole of a Raga's, Composer's or title's name, joined. */
const WHOLE_NAME = 1.1;
/** Inside a Raga's or Composer's name, a piece needs this many letters ("adi" is not in "kanadaadi"). */
const NAME_INSIDE_FROM = 5;
/** Up to this much more for the share of a title (or name) the typed words spell out in order. */
const COVER_BONUS = 2;
/** For each typed piece that continues a title inside one of its words ("nera nammi" in "neranammiti"). */
const PIECE_BONUS = FIELD_WEIGHT[Field.Title]! * TIER_WEIGHT[Tier.Usual]! * (1 - INSIDE);
/** Scores are kept in whole thousandths. */
const SCALE = 1000;
/** On equal scores: Raga rows, then Composer rows, then songs. */
const KIND_ORDER = { raga: 0, composer: 1, song: 2 } as const;

// ---------------------------------------------------------------------------------------------
// The index

/** One string of every key, with where each starts, for substring scans by indexOf. */
interface Scan {
  text: string;
  starts: Int32Array;
}

function scanOf(keys: string[]): Scan {
  const starts = new Int32Array(keys.length);
  let pos = 0;
  const parts: string[] = [];
  keys.forEach((key, i) => {
    starts[i] = pos + 1;
    parts.push('\u0001', key);
    pos += key.length + 1;
  });
  return { text: parts.join(''), starts };
}

/** The key holding text position `pos`. */
function keyAt(scan: Scan, pos: number): number {
  let lo = 0;
  let hi = scan.starts.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (scan.starts[mid]! <= pos) lo = mid;
    else hi = mid - 1;
  }
  return lo;
}

/** Whether a start of `word` is within one slip of `q`, first letters equal (as uFuzzy). */
export function startWithinOneSlip(q: string, word: string): boolean {
  if (q[0] !== word[0]) return false;
  let i = 1;
  while (i < q.length && i < word.length && q[i] === word[i]) i += 1;
  if (i === q.length) return false; // a plain start: matched at a stricter tier
  const rest = (qi: number, wi: number) => word.startsWith(q.slice(qi), wi);
  return (
    rest(i + 1, i + 1) || // one letter wrong
    rest(i + 1, i) || // one letter extra in q
    rest(i, i + 1) || // one letter missing from q
    (q[i] === word[i + 1] && q[i + 1] === word[i] && rest(i + 2, i + 2)) // two swapped
  );
}

/** Lists of numbers as one array and where each list starts. */
interface Lists {
  start: Int32Array;
  data: Int32Array;
}
function listsOf(lists: number[][]): Lists {
  const start = new Int32Array(lists.length + 1);
  let n = 0;
  lists.forEach((list, i) => {
    start[i] = n;
    n += list.length;
  });
  start[lists.length] = n;
  const data = new Int32Array(n);
  lists.forEach((list, i) => data.set(list, start[i]!));
  return { start, data };
}

const ragaNames = (raga: Raga) => [raga.display, ...raga.aliases];
const composerNames = (c: Composer) => [c.display, ...c.aliases];

export interface Built {
  search(query: string, limit?: number, filter?: SearchFilter): SearchResult[];
  explain(
    query: string,
    limit?: number,
    filter?: SearchFilter,
  ): { result: SearchResult; score: number }[];
  debugWord(word: string): { full: number; on: number; diffs: string[] };
  /** Forgets every cached word, for repeated timing runs. */
  reset(): void;
  stats: Record<string, number>;
}

export function buildWordIndex(catalog: Catalog, options: Options = DEFAULT_OPTIONS): Built {
  const t0 = performance.now();
  const entries: SearchResult[] = [
    ...catalog.ragas.map((raga): SearchResult => ({ kind: 'raga', raga })),
    ...catalog.composers.map((composer): SearchResult => ({ kind: 'composer', composer })),
    ...catalog.songs.map((song): SearchResult => ({ kind: 'song', song })),
  ];
  const firstComposer = catalog.ragas.length;
  const firstSong = firstComposer + catalog.composers.length;
  const ragaIndex = new Map(catalog.ragas.map((r, i) => [r, i]));
  const composerIndex = new Map(catalog.composers.map((c, i) => [c, i]));
  const talaIndex = new Map(catalog.talas.map((t, i) => [t, i]));
  const formIndex = new Map(catalog.forms.map((f, i) => [f, i]));

  // The vocabulary: each distinct as-typed word once, with its usual and loose spellings.
  let vocabId = new Map<string, number>();
  const typedKeys: string[] = [];
  const usualKeys: string[] = [];
  const looseKeys: string[] = [];
  function wordId(typed: string): number {
    let id = vocabId.get(typed);
    if (id === undefined) {
      id = typedKeys.length;
      vocabId.set(typed, id);
      const usual = fold(typed);
      typedKeys.push(typed);
      usualKeys.push(usual);
      looseKeys.push(options.loose ? looseKey(usual, options) : usual);
    }
    return id;
  }

  // Postings: for each word, (target, field | whole-name flag << 4). A target is an entry for
  // title, alias and first-line words; a Raga, Composer or Tala for theirs, which reaches every
  // song that has it, and its own row.
  const postings: number[][] = [];
  /** Posts a text's words; returns its usual spelling, word by word, spaced. */
  const post = (text: string, target: number, field: Field): string => {
    const words = typedKey(text)
      .split(' ')
      .filter((w) => w !== '');
    if (words.length === 0) return '';
    const seen = new Set<string>();
    const add = (w: string, whole: boolean) => {
      if (seen.has(w)) return;
      seen.add(w);
      (postings[wordId(w)] ??= []).push(target, field | ((whole ? 1 : 0) << 4));
    };
    for (const w of words) add(w, words.length === 1);
    if (words.length > 1) add(words.join(''), true);
    return words.map((w) => usualKeys[vocabId.get(w)!]!).join(' ');
  };

  // For the cover bonus: each entry's names in usual spelling, spaced, and joined.
  const spacedNames: string[][] = [];
  catalog.ragas.forEach((raga, r) => {
    spacedNames[r] = [...new Set([...new Set(ragaNames(raga))].map((n) => post(n, r, Field.Raga)))];
  });
  catalog.composers.forEach((c, k) => {
    spacedNames[firstComposer + k] = [
      ...new Set([...new Set(composerNames(c))].map((n) => post(n, k, Field.Composer))),
    ];
  });
  catalog.talas.forEach((t, k) => post(t.display, k, Field.Tala));
  catalog.forms.forEach((f, k) => {
    if (FORM_WORDS.has(f)) post(f, k, Field.Form);
  });

  const songsOfRagaLists: number[][] = catalog.ragas.map(() => []);
  const songsOfComposerLists: number[][] = catalog.composers.map(() => []);
  const songsOfTalaLists: number[][] = catalog.talas.map(() => []);
  const songsOfFormLists: number[][] = catalog.forms.map(() => []);
  const songRagaLists: number[][] = entries.map(() => []);
  const songComposer = new Int32Array(entries.length).fill(-1);
  const songTala = new Int32Array(entries.length).fill(-1);
  const songForm = new Int32Array(entries.length).fill(-1);
  catalog.songs.forEach((song, s) => {
    const e = firstSong + s;
    const own = [
      post(song.title, e, Field.Title),
      ...song.titleAliases.map((alias) => post(alias, e, Field.Alias)),
      post(song.firstLine, e, Field.FirstLine),
    ];
    for (const raga of new Set([song.raga, ...song.ragamalika])) {
      if (!raga) continue;
      songsOfRagaLists[ragaIndex.get(raga)!]!.push(e);
      songRagaLists[e]!.push(ragaIndex.get(raga)!);
    }
    if (song.composer) {
      songComposer[e] = composerIndex.get(song.composer)!;
      songsOfComposerLists[songComposer[e]!]!.push(e);
    }
    if (song.tala) {
      songTala[e] = talaIndex.get(song.tala)!;
      songsOfTalaLists[songTala[e]!]!.push(e);
    }
    if (song.form && FORM_WORDS.has(song.form)) {
      songForm[e] = formIndex.get(song.form)!;
      songsOfFormLists[songForm[e]!]!.push(e);
    }
    spacedNames[e] = [...new Set(own)].filter((t) => t !== '');
  });
  const joinedNames = spacedNames.map((list) => list.map((n) => n.replaceAll(' ', '')));
  const songsOfRaga = listsOf(songsOfRagaLists);
  const songsOfComposer = listsOf(songsOfComposerLists);
  const songsOfTala = listsOf(songsOfTalaLists);
  const songsOfForm = listsOf(songsOfFormLists);
  const songRagas = listsOf(songRagaLists);

  // Postings, flattened.
  const vocabSize = typedKeys.length;
  const postStart = new Int32Array(vocabSize + 1);
  let total = 0;
  for (let i = 0; i < vocabSize; i += 1) {
    postStart[i] = total;
    total += (postings[i]?.length ?? 0) / 2;
  }
  postStart[vocabSize] = total;
  const postTarget = new Int32Array(total);
  const postField = new Uint8Array(total);
  for (let i = 0; i < vocabSize; i += 1) {
    const list = postings[i] ?? [];
    for (let j = 0, p = postStart[i]!; j < list.length; j += 2, p += 1) {
      postTarget[p] = list[j]!;
      postField[p] = list[j + 1]!;
    }
  }
  postings.length = 0;

  // The other way round, for checking one word on a few entries: each song's own words, and
  // each Raga's, Composer's and Tala's, as (word, field code) pairs.
  const ownLists: number[][] = entries.map(() => []);
  const ragaWordLists: number[][] = catalog.ragas.map(() => []);
  const composerWordLists: number[][] = catalog.composers.map(() => []);
  const talaWordLists: number[][] = catalog.talas.map(() => []);
  const formWordLists: number[][] = catalog.forms.map(() => []);
  // For "exact first among names" without a scan: each spelling of a whole Raga or Composer
  // name, by tier.
  const wholeNames = [0, 1].map(() => [new Set<string>(), new Set<string>(), new Set<string>()]);
  for (let id = 0; id < vocabSize; id += 1) {
    for (let p = postStart[id]!; p < postStart[id + 1]!; p += 1) {
      const target = postTarget[p]!;
      const code = postField[p]!;
      const field = code & 15;
      const list =
        field === Field.Raga
          ? ragaWordLists[target]!
          : field === Field.Composer
            ? composerWordLists[target]!
            : field === Field.Tala
              ? talaWordLists[target]!
              : field === Field.Form
                ? formWordLists[target]!
                : ownLists[target]!;
      list.push(id, code);
      if (code >> 4 && (field === Field.Raga || field === Field.Composer)) {
        const sets = wholeNames[field === Field.Raga ? 0 : 1]!;
        sets[0]!.add(typedKeys[id]!);
        sets[1]!.add(usualKeys[id]!);
        sets[2]!.add(looseKeys[id]!);
      }
    }
  }
  const ownWords = listsOf(ownLists);
  const ragaWords = listsOf(ragaWordLists);
  const composerWords = listsOf(composerWordLists);
  const talaWords = listsOf(talaWordLists);
  const formWords = listsOf(formWordLists);

  const scans = [scanOf(typedKeys), scanOf(usualKeys), scanOf(looseKeys)];
  const keyLists = [typedKeys, usualKeys, looseKeys];
  // For one letter: each title's and Raga's first name.
  const heads = entries.map((entry, e) =>
    entry.kind === 'composer' ? '' : (joinedNames[e]?.[0] ?? ''),
  );

  // One-letter words: a bit per letter, set when a word of the entry's title, aliases, first
  // line, Raga, Composer or Tala starts with it, in its usual or loose spelling.
  const initials = new Uint32Array(entries.length);
  const bitsOf = (id: number) => {
    let bits = 0;
    for (const key of [usualKeys[id]!, looseKeys[id]!]) {
      const c = key.charCodeAt(0) - 97;
      if (c >= 0 && c < 26) bits |= 1 << c;
    }
    return bits;
  };
  const each = (lists: Lists, i: number, f: (e: number) => void) => {
    for (let p = lists.start[i]!; p < lists.start[i + 1]!; p += 1) f(lists.data[p]!);
  };
  for (let id = 0; id < vocabSize; id += 1) {
    const bits = bitsOf(id);
    for (let p = postStart[id]!; p < postStart[id + 1]!; p += 1) {
      const target = postTarget[p]!;
      switch ((postField[p]! & 15) as Field) {
        case Field.Raga:
          initials[target]! |= bits;
          each(songsOfRaga, target, (e) => (initials[e]! |= bits));
          break;
        case Field.Composer:
          initials[firstComposer + target]! |= bits;
          each(songsOfComposer, target, (e) => (initials[e]! |= bits));
          break;
        case Field.Tala:
          each(songsOfTala, target, (e) => (initials[e]! |= bits));
          break;
        case Field.Form:
          each(songsOfForm, target, (e) => (initials[e]! |= bits));
          break;
        default:
          initials[target]! |= bits;
      }
    }
  }

  // A Composer row shows only when each typed word starts a word of one of their names, at
  // any spelling or with one slip, or starts a whole name joined (T126's word-start rule).
  const composerNameWords = catalog.composers.map((c) => {
    const usual = [...new Set(composerNames(c).flatMap((n) => fold(n).split(' ')))];
    return { usual, loose: usual.map((w) => (options.loose ? looseKey(w, options) : w)) };
  });

  vocabId = new Map(); // only needed while building
  const buildMs = performance.now() - t0;

  // -------------------------------------------------------------------------------------------
  // Matching one query word

  // Scratch over the vocabulary: each matched word's best weight, the tier at which it met the
  // query word whole (9: not whole), and whether it met it at a word start (else only inside).
  const vocabWeight = new Float32Array(vocabSize);
  const vocabWhole = new Int8Array(vocabSize).fill(9);
  const vocabStart = new Uint8Array(vocabSize);
  const vocabTouched: number[] = [];

  /** The three spellings of a query word. */
  function queryKeys(word: string): string[] {
    const usual = fold(word);
    return [
      typedKey(word).replaceAll(' ', ''),
      usual,
      options.loose ? looseKey(usual, options) : usual,
    ];
  }

  /**
   * The vocabulary a query word can match, for the next letter typed: a word's matches at each
   * spelling are among those of any start of it, so when the new word's key at a spelling
   * extends the last one's, only the last matches need trying.
   */
  let lastVocab: { keys: string[]; ids: Int32Array } | null = null;

  function note(id: number, w: number, wholeTier: number, start: boolean) {
    if (vocabWeight[id] === 0) vocabTouched.push(id);
    if (w > vocabWeight[id]!) vocabWeight[id] = w;
    if (wholeTier < vocabWhole[id]!) vocabWhole[id] = wholeTier;
    if (start) vocabStart[id] = 1;
  }

  /**
   * One slip is looked for at the usual and at the loose spelling, each from `slipFrom`
   * letters, so loose spellings only ever add matches. With `all`, both must be long enough.
   */
  const slipsAt = (keys: string[], all = false) => {
    const u = keys[1]!.length >= options.slipFrom;
    const l = keys[2]!.length >= options.slipFrom;
    return all ? u && l : u || l;
  };
  const slipMatch = (keys: string[], id: number) =>
    (keys[2]!.length >= options.slipFrom && startWithinOneSlip(keys[2]!, looseKeys[id]!)) ||
    (keys[1]!.length >= options.slipFrom &&
      (keys[1] !== keys[2] || usualKeys[id] !== looseKeys[id]) &&
      startWithinOneSlip(keys[1]!, usualKeys[id]!));

  /** Fills the vocabulary scratch for one query word of two letters or more. */
  function vocabMatches(word: string) {
    vocabTouched.length = 0;
    const keys = queryKeys(word);
    const inside = keys[1]!.length >= 3;
    const prev = lastVocab;
    const narrow = (tier: number) =>
      prev !== null &&
      inside &&
      prev.keys[1]!.length >= 3 &&
      keys[tier]!.startsWith(prev.keys[tier]!);
    for (let tier = 0; tier < 3; tier += 1) {
      const q = keys[tier]!;
      if (q === '') continue;
      const all = keyLists[tier]!;
      const tierWeight = TIER_WEIGHT[tier]!;
      const hit = (id: number, at: number) => {
        if (at === 0) {
          const whole = all[id]!.length === q.length;
          note(id, tierWeight * (whole ? WHOLE : 1), whole ? tier : 9, true);
        } else if (at > 0 && inside) note(id, tierWeight * INSIDE, 9, false);
      };
      if (narrow(tier)) {
        const ids = prev!.ids;
        for (let i = 0; i < ids.length; i += 1) hit(ids[i]!, all[ids[i]!]!.indexOf(q));
        continue;
      }
      const scan = scans[tier]!;
      const { text, starts } = scan;
      if (!inside) {
        // Two letters: only starts of words count, so look for the separator before them.
        const marked = '\u0001' + q;
        for (let at = text.indexOf(marked); at !== -1; at = text.indexOf(marked, at + 1)) {
          hit(keyAt(scan, at + 1), 0);
        }
        continue;
      }
      let pos = text.indexOf(q);
      while (pos !== -1) {
        const id = keyAt(scan, pos);
        hit(id, pos - starts[id]!);
        // A key is matched once, at its first place: on to the next key.
        pos = id + 1 < starts.length ? text.indexOf(q, starts[id + 1]!) : -1;
      }
    }
    if (slipsAt(keys)) {
      const slip = TIER_WEIGHT[Tier.Slip]!;
      // The last keystroke's matches hold every slip of this one when both of its spellings
      // were long enough to look for slips, and this word extends them.
      if (narrow(1) && narrow(2) && slipsAt(prev!.keys, true)) {
        for (const id of prev!.ids) if (slipMatch(keys, id)) note(id, slip, 9, true);
      } else {
        for (let id = 0; id < vocabSize; id += 1) if (slipMatch(keys, id)) note(id, slip, 9, true);
      }
    }
    lastVocab = { keys, ids: new Int32Array(vocabTouched) };
  }

  /** A query word's score on each entry it reaches, in thousandths. */
  interface WordScores {
    entries: Int32Array;
    scores: Int32Array;
  }
  const scratch = new Float32Array(entries.length);
  const touched: number[] = [];
  const raise = (e: number, s: number) => {
    const cur = scratch[e]!;
    if (cur === 0) touched.push(e);
    if (s > cur) scratch[e] = s;
  };

  /** Whether a match on a Raga's or Composer's name counts: inside a name only from five letters. */
  const nameMatchCounts = (start: boolean, usualLength: number) =>
    start || usualLength >= NAME_INSIDE_FROM;

  /** Each entry a query word reaches, with its best score there. */
  function wordScores(word: string): WordScores {
    touched.length = 0;
    vocabMatches(word);
    const usualLength = fold(word).length;
    // Exact first among names: the strictest spelling at which this word is some Raga's (or
    // Composer's) whole name. A Raga met only more loosely is a different Raga (Kanada, Kannada).
    const strictest = [9, 9, 9, 9, 9, 9, 9, 9];
    for (const id of vocabTouched) {
      const tier = vocabWhole[id]!;
      if (tier === 9) continue;
      for (let p = postStart[id]!; p < postStart[id + 1]!; p += 1) {
        const field = postField[p]! & 15;
        if (postField[p]! >> 4 && tier < strictest[field]!) strictest[field] = tier;
      }
    }
    for (const id of vocabTouched) {
      const w = vocabWeight[id]!;
      const tier = vocabWhole[id]!;
      const start = vocabStart[id] === 1;
      vocabWeight[id] = 0;
      vocabWhole[id] = 9;
      vocabStart[id] = 0;
      for (let p = postStart[id]!; p < postStart[id + 1]!; p += 1) {
        const target = postTarget[p]!;
        const field = (postField[p]! & 15) as Field;
        const whole = postField[p]! >> 4 ? WHOLE_NAME : 1;
        const isName = field === Field.Raga || field === Field.Composer;
        if ((isName || field === Field.Form) && !nameMatchCounts(start, usualLength)) continue;
        const s = w * whole * (isName && tier > strictest[field]! ? OUTSPELT : 1);
        switch (field) {
          case Field.Raga: {
            raise(target, s * FIELD_WEIGHT[Field.Self]!);
            const v = s * FIELD_WEIGHT[Field.Raga]!;
            each(songsOfRaga, target, (e) => raise(e, v));
            break;
          }
          case Field.Composer: {
            raise(firstComposer + target, s * FIELD_WEIGHT[Field.Self]!);
            const v = s * FIELD_WEIGHT[Field.Composer]!;
            each(songsOfComposer, target, (e) => raise(e, v));
            break;
          }
          case Field.Tala: {
            const v = s * FIELD_WEIGHT[Field.Tala]!;
            each(songsOfTala, target, (e) => raise(e, v));
            break;
          }
          case Field.Form: {
            const v = s * FIELD_WEIGHT[Field.Form]!;
            each(songsOfForm, target, (e) => raise(e, v));
            break;
          }
          default:
            raise(target, s * FIELD_WEIGHT[field]!);
        }
      }
    }
    const out: WordScores = {
      entries: new Int32Array(touched),
      scores: new Int32Array(touched.length),
    };
    for (let i = 0; i < touched.length; i += 1) {
      const e = touched[i]!;
      out.scores[i] = Math.round(scratch[e]! * SCALE);
      scratch[e] = 0;
    }
    return out;
  }

  /**
   * One query word's scores on the given entries only, by their own words: the same scores as
   * `wordScores`, at a cost that grows with the entries, not the catalog. For a word typed
   * after others that leave few entries ("nera nammi ka").
   */
  function wordScoresOn(word: string, on: ArrayLike<number>): WordScores {
    const keys = queryKeys(word);
    const usualLength = keys[1]!.length;
    const inside = usualLength >= 3;
    const slips = slipsAt(keys);
    const strictest = [9, 9, 9, 9, 9, 9, 9, 9];
    for (let t = 0; t < 3; t += 1) {
      if (strictest[Field.Raga] === 9 && wholeNames[0]![t]!.has(keys[t]!))
        strictest[Field.Raga] = t;
      if (strictest[Field.Composer] === 9 && wholeNames[1]![t]!.has(keys[t]!))
        strictest[Field.Composer] = t;
    }
    // Each vocabulary word's weight, whole tier and start for this query word, worked out once.
    const memo = new Map<number, [number, number, boolean]>();
    const match = (id: number): [number, number, boolean] => {
      let m = memo.get(id);
      if (m) return m;
      let w = 0;
      let whole = 9;
      let start = false;
      for (let t = 0; t < 3; t += 1) {
        const q = keys[t]!;
        if (q === '') continue;
        const key = keyLists[t]![id]!;
        const at = key.indexOf(q);
        if (at === 0) {
          const isWhole = key.length === q.length;
          w = Math.max(w, TIER_WEIGHT[t]! * (isWhole ? WHOLE : 1));
          if (isWhole && t < whole) whole = t;
          start = true;
        } else if (at > 0 && inside) w = Math.max(w, TIER_WEIGHT[t]! * INSIDE);
      }
      if (slips && slipMatch(keys, id)) {
        w = Math.max(w, TIER_WEIGHT[Tier.Slip]!);
        start = true;
      }
      // Rounded as the vocabulary scratch rounds it, so both ways give the same scores exactly.
      m = [Math.fround(w), whole, start];
      memo.set(id, m);
      return m;
    };
    const best = (lists: Lists, i: number, scoreAs: Field): number => {
      let top = 0;
      for (let p = lists.start[i]!; p < lists.start[i + 1]!; p += 2) {
        const [w, wholeTier, start] = match(lists.data[p]!);
        if (w === 0) continue;
        const code = lists.data[p + 1]!;
        const field = code & 15;
        const isName = field === Field.Raga || field === Field.Composer;
        if ((isName || field === Field.Form) && !nameMatchCounts(start, usualLength)) continue;
        const outspelt = isName && wholeTier > strictest[field]! ? OUTSPELT : 1;
        const s = Math.fround(w * (code >> 4 ? WHOLE_NAME : 1) * outspelt * FIELD_WEIGHT[scoreAs]!);
        if (s > top) top = s;
      }
      return top;
    };
    const ids: number[] = [];
    const scores: number[] = [];
    for (let i = 0; i < on.length; i += 1) {
      const e = on[i]!;
      let top = 0;
      if (e < firstComposer) top = best(ragaWords, e, Field.Self);
      else if (e < firstSong) top = best(composerWords, e - firstComposer, Field.Self);
      else {
        for (let p = ownWords.start[e]!; p < ownWords.start[e + 1]!; p += 2) {
          const [w] = match(ownWords.data[p]!);
          if (w === 0) continue;
          const code = ownWords.data[p + 1]!;
          const s = Math.fround(w * (code >> 4 ? WHOLE_NAME : 1) * FIELD_WEIGHT[code & 15]!);
          if (s > top) top = s;
        }
        each(songRagas, e, (r) => (top = Math.max(top, best(ragaWords, r, Field.Raga))));
        if (songComposer[e]! >= 0)
          top = Math.max(top, best(composerWords, songComposer[e]!, Field.Composer));
        if (songTala[e]! >= 0) top = Math.max(top, best(talaWords, songTala[e]!, Field.Tala));
        if (songForm[e]! >= 0) top = Math.max(top, best(formWords, songForm[e]!, Field.Form));
      }
      if (top > 0) {
        ids.push(e);
        scores.push(Math.round(top * SCALE));
      }
    }
    return { entries: Int32Array.from(ids), scores: Int32Array.from(scores) };
  }

  const cache = new Map<string, WordScores>();
  function cachedWordScores(word: string): WordScores {
    let found = cache.get(word);
    if (found) {
      cache.delete(word);
      cache.set(word, found);
      return found;
    }
    found = wordScores(word);
    cache.set(word, found);
    if (cache.size > 32) cache.delete(cache.keys().next().value!);
    return found;
  }

  // -------------------------------------------------------------------------------------------
  // Whole queries

  const sum = new Int32Array(entries.length);
  const hits = new Uint8Array(entries.length);

  /** The entries every list reaches, with their summed scores. */
  function intersectAll(lists: WordScores[]): WordScores {
    if (lists.length === 1) return lists[0]!;
    const sorted = [...lists].sort((a, b) => a.entries.length - b.entries.length);
    const [first, ...rest] = sorted;
    for (let i = 0; i < first!.entries.length; i += 1) {
      hits[first!.entries[i]!] = 1;
      sum[first!.entries[i]!] = first!.scores[i]!;
    }
    let need = 1;
    for (const list of rest) {
      for (let i = 0; i < list.entries.length; i += 1) {
        const e = list.entries[i]!;
        if (hits[e] === need) {
          hits[e] = need + 1;
          sum[e]! += list.scores[i]!;
        }
      }
      need += 1;
    }
    const ids: number[] = [];
    const scores: number[] = [];
    for (let i = 0; i < first!.entries.length; i += 1) {
      const e = first!.entries[i]!;
      if (hits[e] === need) {
        ids.push(e);
        scores.push(sum[e]!);
      }
      hits[e] = 0;
      sum[e] = 0;
    }
    return { entries: Int32Array.from(ids), scores: Int32Array.from(scores) };
  }

  /** Few enough entries to check a word on one by one rather than look it up. */
  const FEW = 3000;

  const letterMask = (letter: string) => {
    const usual = fold(letter);
    const loose = options.loose ? looseKey(usual, options) : usual;
    return (1 << (usual.charCodeAt(0) - 97)) | (1 << (loose.charCodeAt(0) - 97));
  };
  /** Each one-letter word must start a word of the entry, at either of its spellings. */
  const hasLetters = (e: number, masks: number[]) => masks.every((m) => (initials[e]! & m) !== 0);

  function composerShows(e: number, folded: string[]): boolean {
    const own = composerNameWords[e - firstComposer]!;
    const joined = joinedNames[e]!;
    return folded.every((w) => {
      const lw = options.loose ? looseKey(w, options) : w;
      return (
        own.usual.some((n) => n.startsWith(w)) ||
        own.loose.some(
          (n) => n.startsWith(lw) || (lw.length >= options.slipFrom && startWithinOneSlip(lw, n)),
        ) ||
        (w.length >= options.slipFrom && own.usual.some((n) => startWithinOneSlip(w, n))) ||
        joined.some((n) => n.startsWith(w))
      );
    });
  }

  /**
   * The bonus for how the typed words, in order, spell the start of one of the entry's names:
   * the share of the name and of the letters typed, and a piece bonus for each typed word that
   * continues inside one of the name's words rather than starting one ("nera nammi").
   */
  function bonus(e: number, seq: string[]): number {
    let best = 0;
    const letters = seq.reduce((n, w) => n + w.length, 0);
    const names = spacedNames[e] ?? [];
    for (let k = 0; k < names.length; k += 1) {
      const spaced = names[k]!;
      const name = joinedNames[e]![k]!;
      // Where the spaced name's words start, in the joined name: worked out only when a second
      // typed word continues the run.
      let wordStarts: Set<number> | null = null;
      const startsWord = (at: number) => {
        if (!wordStarts) {
          wordStarts = new Set<number>([0]);
          for (let i = 0, j = 0; i < spaced.length; i += 1) {
            if (spaced[i] === ' ') wordStarts.add(j);
            else j += 1;
          }
        }
        return wordStarts.has(at);
      };
      for (let a = 0; a < seq.length; a += 1) {
        let run = 0;
        let pieces = 0;
        for (let b = a; b < seq.length; b += 1) {
          if (!name.startsWith(seq[b]!, run)) break;
          // A repeated word is looked up once, so it earns no piece bonus ("rama rama").
          if (b > a && seq.indexOf(seq[b]!) === b && !startsWord(run)) pieces += 1;
          run += seq[b]!.length;
        }
        if (run === 0) continue;
        const value = COVER_BONUS * (run / name.length) * (run / letters) + PIECE_BONUS * pieces;
        if (value > best) best = value;
      }
    }
    return best;
  }
  // The shortest of each entry's names, for a bound on its bonus.
  const shortestName = new Uint16Array(entries.length);
  for (let e = 0; e < entries.length; e += 1) {
    const lengths = (joinedNames[e] ?? []).map((n) => n.length).filter((n) => n > 0);
    shortestName[e] = lengths.length ? Math.min(...lengths) : 0;
  }
  /**
   * The most bonus an entry can get: the run spells at most all the letters typed, and at most
   * the whole of its shortest name; each typed word after the first may earn a piece bonus.
   */
  const bonusBound = (e: number, letters: number, words: number) =>
    (shortestName[e] ? COVER_BONUS * Math.min(1, letters / shortestName[e]!) : 0) +
    PIECE_BONUS * Math.max(0, words - 1);
  const nameLength = (e: number) => joinedNames[e]?.[0]?.length ?? 99;
  const kindOrder = (e: number) => KIND_ORDER[entries[e]!.kind];

  /** The best `limit` entries, for a query with at least one word of two letters. */
  function ranked(
    query: string,
    limit: number,
    filter?: SearchFilter,
  ): { e: number; score: number }[] {
    const seq = query
      .split(/\s+/)
      .map((w) => typedKey(w).replaceAll(' ', ''))
      .filter((w) => w !== '');
    const folded = seq.map((w) => fold(w)).filter((w) => w !== '');
    const long = [...new Set(seq.filter((w) => fold(w).length >= 2))];
    const masks = folded.filter((w) => w.length === 1).map(letterMask);
    if (long.length === 0) return [];
    // The last word typed, if not yet looked up, is checked only on what the others leave,
    // when that is few. Either way its scores are the same.
    const lastWord = long.at(-1)!;
    const others = long.slice(0, -1);
    let matched: WordScores;
    if (others.length > 0 && !cache.has(lastWord)) {
      const rest = intersectAll(others.map(cachedWordScores));
      matched = intersectAll([
        rest,
        rest.entries.length <= FEW
          ? wordScoresOn(lastWord, rest.entries)
          : cachedWordScores(lastWord),
      ]);
    } else matched = intersectAll(long.map(cachedWordScores));
    let partial = false;
    if (matched.entries.length === 0 && options.partial && long.length >= 3) {
      // Nothing has every word: what has all but one, each entry at its best.
      const lists = long.map(cachedWordScores);
      const best = new Map<number, number>();
      lists.forEach((_, skip) => {
        const m = intersectAll(lists.filter((__, i) => i !== skip));
        m.entries.forEach((e, i) => best.set(e, Math.max(best.get(e) ?? 0, m.scores[i]!)));
      });
      matched = { entries: Int32Array.from(best.keys()), scores: Int32Array.from(best.values()) };
      partial = true;
    }
    void partial;
    const allow = allowedMask(filter);
    const found: number[] = [];
    const scores: number[] = [];
    const longFolded = folded.filter((w) => w.length >= 2);
    for (let i = 0; i < matched.entries.length; i += 1) {
      const e = matched.entries[i]!;
      if (allow && !allow[e]) continue;
      if (masks.length > 0 && !hasLetters(e, masks)) continue;
      if (e >= firstComposer && e < firstSong && !composerShows(e, longFolded)) continue;
      found.push(e);
      scores.push(matched.scores[i]!);
    }
    // The `limit`-th best score before any bonus is a floor under the `limit`-th best after
    // it, so only entries whose bound on the bonus could lift them to it get one.
    let floor = -Infinity;
    if (found.length > limit) {
      const sorted = Int32Array.from(scores).sort();
      floor = sorted[sorted.length - limit]! / SCALE;
    }
    const letters = folded.reduce((n, w) => n + w.length, 0);
    const top: { e: number; score: number }[] = [];
    for (let i = 0; i < found.length; i += 1) {
      const e = found[i]!;
      const base = scores[i]! / SCALE;
      if (base + bonusBound(e, letters, folded.length) + 1e-9 < floor) continue;
      top.push({ e, score: base + bonus(e, folded) });
    }
    top.sort(
      (a, b) =>
        b.score - a.score ||
        kindOrder(a.e) - kindOrder(b.e) ||
        nameLength(a.e) - nameLength(b.e) ||
        a.e - b.e,
    );
    return top.slice(0, limit);
  }

  // A filter, as main's search builds it (T126): Raga and Composer rows always pass.
  const groupSongs = new Map<string, number[]>();
  catalog.songs.forEach((song, s) => {
    for (const g of new Set(
      [song.raga, ...song.ragamalika].flatMap((r) => (r ? [r.groupKey] : [])),
    )) {
      const list = groupSongs.get(g) ?? [];
      list.push(firstSong + s);
      groupSongs.set(g, list);
    }
  });
  let lastFilter: { key: string; mask: Uint8Array } | null = null;
  function allowedMask(filter?: SearchFilter): Uint8Array | null {
    if (!filter?.raga && !filter?.composer) return null;
    const key = `${filter.raga ?? ''}\u0000${filter.composer ?? ''}`;
    if (lastFilter?.key === key) return lastFilter.mask;
    const mask = new Uint8Array(entries.length);
    mask.fill(1, 0, firstSong);
    const counts = new Uint8Array(entries.length);
    let need = 0;
    if (filter.raga) {
      need += 1;
      const g = catalog.ragaByKey.get(filter.raga)?.groupKey;
      for (const e of (g && groupSongs.get(g)) || []) counts[e]! += 1;
    }
    if (filter.composer) {
      need += 1;
      const c = catalog.composerByKey.get(filter.composer);
      if (c) each(songsOfComposer, composerIndex.get(c)!, (e) => (counts[e]! += 1));
    }
    for (let e = firstSong; e < entries.length; e += 1) if (counts[e] === need) mask[e] = 1;
    lastFilter = { key, mask };
    return mask;
  }

  const label = (e: number) => {
    const x = entries[e]!;
    return x.kind === 'song'
      ? x.song.title
      : x.kind === 'raga'
        ? `Raga ${x.raga.display}`
        : `Composer ${x.composer.display}`;
  };

  return {
    search(query, limit = 20, filter) {
      const needle = fold(query);
      if (needle === '') return [];
      const parts = needle.split(' ');
      if (parts.every((w) => w.length === 1)) {
        // One letter, or only single letters: titles and Ragas starting with the first, in
        // catalog order, as today; any other letters must start a word of the entry. Narrowed,
        // only titles, as main does: a Raga row first would be the best match, which Enter
        // would pick in place of the pinned Raga.
        const allow = allowedMask(filter);
        const masks = parts.slice(1).map(letterMask);
        const found: SearchResult[] = [];
        const from = allow ? catalog.ragas.length + catalog.composers.length : 0;
        for (let i = from; i < entries.length && found.length < limit; i += 1) {
          if (heads[i]!.startsWith(parts[0]!) && (!allow || allow[i]) && hasLetters(i, masks)) {
            found.push(entries[i]!);
          }
        }
        return found;
      }
      return ranked(query, limit, filter).map((r) => entries[r.e]!);
    },
    explain(query, limit = 10, filter) {
      return ranked(query, limit, filter).map((r) => ({ result: entries[r.e]!, score: r.score }));
    },
    debugWord(word: string) {
      lastVocab = null;
      const full = wordScores(word);
      const on = wordScoresOn(word, full.entries);
      const map = new Map<number, number>();
      on.entries.forEach((e, i) => map.set(e, on.scores[i]!));
      const diffs: string[] = [];
      full.entries.forEach((e, i) => {
        const b = map.get(e) ?? 0;
        if (b !== full.scores[i]!) diffs.push(`${label(e)} full ${full.scores[i]} on ${b}`);
      });
      for (const e of on.entries) if (!full.entries.includes(e)) diffs.push(`${label(e)} only on`);
      return { full: full.entries.length, on: on.entries.length, diffs };
    },
    reset() {
      cache.clear();
      lastVocab = null;
    },
    stats: {
      buildMs,
      vocabulary: vocabSize,
      distinctUsual: new Set(usualKeys).size,
      distinctLoose: new Set(looseKeys).size,
      postings: total,
      scanChars: scans.reduce((n, s) => n + s.text.length, 0),
    },
  };
}
