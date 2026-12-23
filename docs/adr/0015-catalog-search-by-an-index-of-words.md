---
status: accepted
---

# Catalog search by an index of words

Item search finds songs through an index of the catalog's words, built on the phone at launch,
in place of uFuzzy over each song's text as one string. Any words, in any order, each found in
the title (whole or in pieces), the first line, the Raga, the Composer or the Form, find the song.
Each word is kept in three spellings (as typed, today's fold, and a looser one), and the exact
spelling always ranks first. This supersedes research.md's "Catalog search: uFuzzy". Decided by
the Maintainer: the spelling (B), near matches as plain rows and Forms by their word on
22 Dec 2026, and this record on 23 Dec. The design, measurements and examples are in
[`docs/design/search-words.md`](../design/search-words.md). Built on 23 Dec 2026 (T127); what the
build settled and measured is under "As built".

## Why

- **Words in any order.** The Maintainer asked for "nera nammi kanada" to work without
  remembering "neranammiti". uFuzzy tries every order of the words only up to three; from four
  on they must come in the catalog's order, so "poochi nera nammi kanada" finds nothing. Nor
  does a long vowel typed long, "neera nammi kanada".
- **Raga, Composer and Form as words.** "tyagaraja kanada" puts Tyagaraja's Kanada songs first,
  where today his Sukhi Evaro comes 19th. "thillana behag" lists all 11 Behag thillanas, where
  today it finds 3. Titles stay as the catalog has them.
- **The same cost per keystroke or less.** Measured on the live catalog (28,326 songs), over
  the golden set's 1,343 keystrokes, timing the search call only:
  - 95% of keystrokes under 14.5 ms, against 19.9 today;
  - the slowest 31 ms, against 486, whatever the number of words.
- **Better ranking on the golden set:** 66 of its 67 checkable cases first, against 53 today.

## Considered options

- **Keep uFuzzy, tuned.** Its worst case grows with the words typed, and its single string per
  song can't count a Raga word apart from a title word.
- **MiniSearch or Orama.** They boost by field, but their index takes 1.5 to 2.2 s to build at
  launch (research.md) unless a built index ships with the app, and they match words from
  their start, so a piece inside one ("nammi" in Neranammiti) is not found.
- **Spelling A** (today's fold and one slip, no loose level): a little faster, but it misses a
  long vowel in a short word ("neera"). **Spelling C** (B, and c read as k) finds "canada" for
  Kanada, but then every ch word also matches k words ("nidhi chala" lists Kalanidhi titles).
- **Near matches marked** (a word struck through, or "Without …") when no song has every word:
  the Maintainer chose plain rows, with no new state.
- **Renaming thillanas** to something common: the Maintainer chose to make them searchable by
  their Form instead.

## Consequences

- **Launch.** The index takes about three times as long to build as uFuzzy's (1.1 s against
  0.4 s on the server), so the build moves to a Web Worker. Today's build already blocks the
  page for about 1.6 s on a phone; the worker removes that too. Until the index arrives, the
  search lists titles that start with what is typed.
- **Memory:** about 32 MB of JavaScript heap once built, against 12 MB today (22 MB as built).
- **The second letter** costs up to about 15 ms on the server, against 7 today.
- **Size:** `@leeoniya/ufuzzy` goes, 4.2 KB gzip less.
- **Same interface.** `app/src/catalog/search.ts` keeps `search(query, limit, filter)` and the
  Raga and Composer filter (T126) as it is. Only which songs come up, and in what order,
  changes.
- **Tests:** each fold rule, both the pairs it joins and the ones it keeps apart (Kanada and
  Kannada); typing equals a fresh search; the design doc's examples; the golden set (SC-010);
  and the timing test (SC-007).
- **The prototype** and its measurement scripts are in `tools/search-words/`, kept as the record of
  the design. They read the private snapshot from outside the repository and are not shipped.

## As built

Built on 23 Dec 2026 (T127). What the build settled:

- **Queries run on the page; the worker only builds the index** and is then stopped. Results come
  in the same keystroke, with no late answers to put in order, and a worker that dies later can't
  take search with it. A query costs little enough for the page (below).
- **The index is only typed arrays**, letters included, so it reaches the page without copying.
- **When the worker can't help** (it doesn't start, fails, or is silent for 30 s), the page builds
  the index itself in short slices, blocked for no more than about 60 ms at a time. If that fails
  too, the search of titles and Ragas starting with what is typed stays. "Use what I typed" works
  throughout.

What it measured, on the live catalog in Chromium at four times slower, as SC-007 asks. The
estimates above were made in Node, and overstated the gain at the slowest keystrokes. The two took
turns, on a server other work shares; the figures are the middle ones of the rounds:

| | uFuzzy | Index of words |
| --- | --- | --- |
| Search call, 95% of keystrokes under | 22 ms | **13 ms** |
| Keystroke to rows laid out, 95% under | 49 ms | **40 ms** |
| Keystroke to rows laid out, slowest | 104 ms | 99 ms |
| Building the index | 0.4 s, on the page | 1.4 s, in the worker |
| Longest the page is blocked at launch | 1.7 to 1.9 s | **0.3 to 0.4 s** |
| Memory held by the index | **12.3 MB** | 22.4 MB |
| First install (brotli) | **834.7 KB** | 838.1 KB |

- **The install grows by 3.4 KB**, where a fall was expected: the worker's own file (2.9 KB) and
  the new search are together larger than uFuzzy was.
- **Memory is about 10 MB more**, less than the 32 MB estimated.
