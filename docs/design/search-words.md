# Item search by loose words

A design for Item search, measured on the live catalog and built on 23 Dec 2026 (§11). It answers the
Maintainer's words of 22 Dec 2026:

> I am occassionally typing something like "Nera nammi kanada" and get no results. Its is
> idiosyncratic to have to remember neranammiti. What might such search entail? What would it
> mean for the math on how long it takes a result to come etc. Is there a way to make it better
> at the same cost to time? ... I do also want composer here.

**The answer in short:** yes, and mostly faster. Index the catalog by its words instead of matching
each song's text as one long string. Then any words, in any order, each found in the title
(whole or in pieces), the first line, the Raga or the Composer, find the song. Spelling can be
looser than today, with the exact spelling still ranked first. On this server the slowest
keystroke drops from about half a second to about 30 ms, whatever the number of words. The 95th
percentile drops by about a quarter. (Those are Node's times. In a browser the gain is smaller at
the slowest keystrokes and larger at the 95th percentile: §11.) Two things cost more:

- **Launch.** The index takes about three times as long to build, so it should be built off the
  main thread.
- **The second letter typed.** Up to about 15 ms here, against 7 today.

**Builds on:** [search.md](search.md) (one docked search, best match by the box);
[item-search-filter.md](item-search-filter.md) (T126, pinned Raga and Composer rows, on main
since 22 Dec); ADR 0004 (the catalog ships with the app). It replaces research.md's "Catalog
search: uFuzzy": [ADR 0015](../adr/0015-catalog-search-by-an-index-of-words.md).

**What stays:** the screens. Only which songs come up, and in what order, changes.

- One letter still lists titles and Ragas starting with it, in catalog order.
- Raga rows (DD4) and T126's Composer rows still come up among the songs.
- "Use what I typed" is always there.
- The catalog, the data model and sync don't change.

**Status:** design and measurements, 22 Dec 2026; recorded as ADR 0015 and built (T127) on
23 Dec. "Today" below is the search before it. Decided:
- the spelling is option B (§7);
- when no song has every word, near matches show as plain rows (§8);
- a song is found by its Form's word, without renaming titles (§1, "Forms by their word").

**The prototype:** `tools/search-words/`, run
with `npx tsx` against snapshot `catalog.6904801c…` (2026.11.28-1: 28,326 songs, 1,021 Ragas,
543 Composers). Codex reviewed its rules, and its fixes are in (§9).

## 1. What changes for the rasika

- **Any words, in any order, as many as you like.** "nera nammi kanada", "kanada nera nammi" and
  "poochi nera nammi kanada" all find Neranammiti.
  - Today, from four words on, the words must come in the catalog's order. uFuzzy tries every
    ordering of the words, and 24 orderings take too long.
- **The title in pieces or joined.** "nera nammi" and "neranammiti" both find Neranammiti. A
  piece may sit inside a word ("nammi" in "neranammiti") once it has three letters.
- **Looser spelling, exact first.** Four levels. For the same word in the same place, each ranks
  below the one before:
  1. **As typed:** the letters you typed are one of the catalog's spellings. "kanada" is Kanada;
     "kannada" is Kannada.
  2. **Usual:** today's fold. th = t, dh = d, sh = s, ee = i, oo = u, doubled letters as one.
     "thodi" is Todi.
  3. **Loose (new, §7):**
     - long and short e and i, o and u, written either way ("neera" for Nera, "kooteeswara"
       for Koteeswara);
     - ch and c (Harvard-Kyoto's "cakkani"), ph and p;
     - Gowla, Goula and Gaula;
     - Thiyagaraja and Tyagaraja;
     - a final m or the Tamil final i ("mohanam" for Mohana, "reetigowlai" for Ritigaula).
  4. **One slip:** in a word of five letters or more, one letter wrong, missing, extra, or two
     swapped, as today. The slip is tried on both the usual and the loose spelling, so loose
     spellings only ever add songs. "brochevaru" is one letter from the start of
     "brochevarevarura".
- **Raga and Composer are strong words.** A word that is a Raga's or Composer's whole name
  counts nearly as much as a title word. So "tyagaraja kanada" puts Tyagaraja's Kanada songs
  first. Today it puts "Tyagaraja Dhyana", a song about him in Kannada, first, and his Sukhi
  Evaro 19th.
- **Forms by their word (decided 22 Dec 2026).** A song's Form counts as a strong word, like
  its Raga or Composer, for the forms named by their word:
  - varnam, padavarnam, padam, tillana, javali, ragamalika, geetam, svarajati, sabdam, bhajan,
    viruttam and shlokam;
  - not kriti or kirtanam, which name nearly every song, and not "other".
  - The Maintainer, in their words: "Since they are called Thillana or some thom thom, which is
    rather difficult to find. Perhaps they should all be named something common or
    understandable. ... Or better to leave as is now that raga filters are on?" Asked which
    way: "Searchable, not renamed".
  - Titles stay as the catalog has them. Of the 265 thillanas, only 55 carry the word in
    their title, aliases or first line, even with the usual fold. The rest are named by their
    syllables ("Dhim Tanadhim").
  - The usual fold joins spellings: thillana and tillana, geetham and geetam, swarajathi and
    svarajati, shabdam and sabdam.
  - As with Raga and Composer names, a piece inside a Form's word needs five letters. So
    "varnam" also finds padavarnams, a little lower, while "ana" finds no thillana.
- **Kanada is not Kannada.** When a word is one Raga's name as typed and another's only by a
  looser spelling, the looser one ranks lower. Of the catalog's 1,021 Ragas, this matters for
  one pair of any size: Kanada (287 songs) and Kannada (66). Today's fold already merges them.
- **Ranking**, in order of weight:
  - Every typed word must be found somewhere in the song. A song missing a word is not shown,
    unless no song has every word (near matches, §8).
  - A word counts by where it is found:

    | Title | Title alias | First line | Raga | Composer | Form | Tala | A Raga's or Composer's own row |
    | --- | --- | --- | --- | --- | --- | --- | --- |
    | 4 | 2.5 | 2 | 3.5 | 3.5 | 3.5 | 1 | 4 |

  - A word also counts by how it is found:
    - starting a word counts fully, sitting inside one 0.6, and a whole word 1.2;
    - as typed 1, usual 0.85, loose 0.75, one slip 0.55.
  - **A bonus for the title spelled in order.** The more of a title the words spell from its
    start, the higher it goes. A piece that continues inside one of the title's words earns
    back what sitting inside cost it. So "nera nammi" puts Neranammiti first, and a split
    title ranks with a spaced one.
  - **Ties:** a Raga row first, then a Composer row, then songs; then the shorter title; then
    catalog order.
- **Composer rows** still need each typed word to start a word of the Composer's name (T126),
  now at any of the four levels: "kooteeswara" offers Koteeswara Iyer.
- **A piece inside a Raga's or Composer's name needs five letters.** This stops "adi" matching
  inside the Kanada alias "kAnaDAAdi".

## 2. How it works

**The index, built once at launch.**

- Each song is broken into words by field: its title, title aliases, first line, its Raga's
  names, its Composer's names, its Form (for the forms of §1) and its Tala.
- A field's words are also kept joined ("vatapiganapatim").
- Every distinct word is kept once, in its three spellings (as typed, usual, loose): 73,040
  words.
- Each word lists the songs it belongs to, and in which field: 209,840 postings.
- A Raga's, Composer's, Form's or Tala's words point to the Raga or Composer, which points to its songs. So
  "kalyani" is stored once, not 787 times.

**Each keystroke** looks up only the word being typed. The others were looked up as they were
typed, and the last 32 words are kept.

1. **Find the word in the vocabulary.** Every word it starts, or (from three letters) sits
   inside, at each spelling, plus one slip from five letters, at the usual and the loose
   spelling. This is a scan of one long string per spelling, about 1 MB each. As the word grows, only the last letter's matches are tried.
2. **Score the songs.** Each matched word gives its songs, scored by field and match (§1).
3. **Cross the lists.** A song must be in every word's list; its score is the sum, in whole
   thousandths, so the order of adding never changes a ranking.
4. **A short new word is cheap.** When the earlier words leave fewer than 3,000 songs, the new
   word is checked on those songs alone ("nera nammi ka"). The result is exactly what the full
   lookup gives.
5. **Bonus and sort.** Only songs that could still reach the top with the most bonus they could
   earn get the title bonus worked out. Then they are sorted, and the top 12 to 20 shown.

**One-letter words** are not looked up. Each song keeps a mark of the first letters of its
words, and a one-letter word ("o rama") narrows by that mark. It also counts toward the title
bonus, so "O Rama Ni" comes first. A query of only single letters is today's: titles and Ragas
starting with the first letter, in catalog order.

**Why it is fast whatever the word count.** Today's cost grows with the orderings of the words
(6 for three words, 24 for four) and with how many songs hold some of them. Here each word is
looked up once, and crossing lists costs little, so the fifth word costs what the first did.

**Typing gives what a fresh search gives.** The prototype checks that typing letter by letter,
with its caches and shortcuts, gives exactly what a fresh index gives for the same text. It
checks every keystroke, backspace and warmed-word history in `equiv.ts`: 1,515 searches, none
different. Today's test suite makes the same check (`search.test.ts`).

## 3. The time it takes

**The budget** is SC-007: results within 50 ms of a keystroke for 95% of keystrokes. It is
measured by `app/e2e/search-perf.spec.ts` with the CPU slowed four times, as on a phone. So on
this server:

- a keystroke should take under about 12 ms at the 95th percentile;
- none should come near 50 ms, which is a phone's 200 ms, where typing visibly stalls.

**How measured:** `tools/search-words/timing.ts`, on this server, every query typed letter by
letter.

- The queries: the 100 golden-set spellings, the examples of §4 and 8 stress cases, 1,996
  keystrokes in all.
- Each engine was built three times and the copies took turns, so all three shared the same
  load. Each keystroke keeps its fastest of the three.
- Other sessions share this server, and its load swung from 1 to 11 during the day. The table
  below is from a quiet run. Runs at a higher load came out slower for every engine alike.
- The search call is timed, not the rendering of rows, which is the same for all three.

**On this server** (load about 1, run at 07:12 on 22 Dec), in milliseconds per keystroke:

| | Today (main) | T126's branch | Words (B) |
| --- | --- | --- | --- |
| Half of keystrokes under | 1.0 | 1.0 | 0.9 |
| 95% under | 19.9 | 19.4 | **14.5** |
| 99% under | 56.9 | 56.3 | **20.0** |
| Slowest | 485.9 | 427.3 | **30.8** |
| First letter, slowest | 0.1 | 0.1 | 0.3 |
| Second letter, 95% under | 4.2 | 4.2 | 13.7 |
| Second letter, slowest | 7.0 | 7.4 | 15.4 |
| Building the index | 389 | 550 | 1,144 |
| Memory held by the index | 11.8 MB | 12.3 MB | 32.4 MB |

This run was on 22 Dec, before T126 merged: "Today (main)" is main before it, and "T126's
branch" is what main runs now. Rerun on 23 Dec with T126 on main, at load about 1: main 95%
under 18.9 ms, 99% under 52.1, slowest 404.5, built in 425 ms; words 13.0, 18.6 and 26.1, second
letter 13.0 at the 95th percentile, built in 1,214 ms.

**Where each is slowest:**

- **Today, many words and long fuzzy words.** "sri rama jaya rama raghu" takes 486 ms, "Karnaran"
  215 and "Aparad" 156. uFuzzy's cost grows with the orderings of the words and with the
  near-misses it has to rank.
- **Words, a short second word after the first, and the second letter.**
  - "a sa" takes 31 ms, "nagumomu ganaleni abheri ty" 27 and "Sanat" 26.
  - The second letter ("ka", "sa") is looked up across the whole catalog, the dearest
    lookup there is: 13.7 ms at the 95th percentile, against today's 4.2. It is the one
    place the new search is slower.
  - Every later letter only narrows.
- **Many words cost the same as one.** "sri rama jaya rama raghu rama" takes 13 ms at its
  slowest keystroke, against 486 today.

**On a phone, four times slower** (as SC-007 counts it):

- **Half of keystrokes:** about 4 ms either way.
- **95th percentile:** about 58 ms, against 80 ms today.
- **Slowest:** about 120 ms, against nearly 2 s today ("sri rama jaya rama raghu").
- **Second letter:** about 55 ms at the 95th percentile and 62 at worst, against 17 and 28
  today. Counted alone, second letters would sit just over the 50 ms budget. The fix below
  would bring them under it.

Neither engine is inside 12.5 ms at the 95th percentile on this mix, on this busy server. The
mix is harder than SC-007's: it holds the stress cases and every golden-set keystroke. So the
honest claim is relative: the new search is about a quarter faster at the 95th percentile and
has no long tail. The release check stays the rendered `search-perf.spec.ts` at four times
slower (§10).

**The second letter can be made cheaper if the build finds it matters.** After building the
index, the worker can work out the lists for the commonest two-letter starts ("ka", "sa",
"ra", "ma", …) and send them with it. A second letter then costs what a later one does. That
is an estimated few MB more, not yet measured.

**Building the index** takes about 1.1 s here, three times today's 0.4 s. On a phone that is
about 4.5 s against 1.6 s. Today's build already runs on the main thread at launch
(`use-catalog.ts`), so today the page is blocked for about 1.6 s on a phone. The new one must
not be:

- **Build it in a Web Worker.** The worker posts the index to the page when done, its typed
  arrays transferred rather than copied. The page stays responsive throughout, and searching
  stays synchronous on the page, as today.
- **Until it arrives**, Item search shows the titles that start with what is typed, which costs
  little to work out. A rasika who opens Log in the first seconds after a cold start still
  gets suggestions.
- **Caching the built index** in IndexedDB, keyed by the catalog's hash, would skip the build on
  every launch after the first. It is optional: worth adding only if the build in a worker
  still shows on a phone.

## 4. Examples

The rank of the intended entry among the first 20 results (— when not among them), and in
brackets how many results there are (20+ at the cap). "Today" is main. B is the recommended
spelling (§7); A and C are the other options.

| Typed | Today | A | B | C | First with B |
| --- | --- | --- | --- | --- | --- |
| **The Maintainer's** | | | | | |
| nera nammi kanada | 1 (1) | 1 (1) | 1 (1) | 1 (1) | Neranammiti · Kanada · Poochi Srinivasa Iyengar |
| neera nammi kanada | — (0) | — (0) | 1 (1) | 1 (1) | Neranammiti |
| nera nammi canada | — (0) | — (0) | — (0) | 1 (1) | Neranammiti (C only) |
| kanada nera nammi | 1 (1) | 1 (1) | 1 (1) | 1 (1) | Neranammiti |
| poochi nera nammi kanada | — (0) | 1 (1) | 1 (1) | 1 (1) | Neranammiti |
| **Title joined, split, in any order** | | | | | |
| neranammiti | 1 (16) | 1 (15) | 1 (15) | 1 (15) | Neranammiti |
| nidhi chala sukhama | 1 (1) | 1 (1) | 1 (1) | 1 (1) | Nidhichala Sukhama · Kalyani · Tyagaraja |
| ganapatim vatapi | 1 (3) | 1 (3) | 1 (3) | 1 (3) | Vatapi · Hamsadhvani · Muthuswami Dikshitar |
| brochevaru evarura | 1 (2) | 1 (1) | 1 (1) | 1 (1) | Brochevarevarura · Khamas · Mysore Vasudevachar |
| mahanubhavulu endaro | 1 (1) | 1 (1) | 1 (1) | 1 (1) | Endaro Mahanubhavu · Shri · Tyagaraja |
| nera ninnu talli | 1 (1) | 1 (1) | 1 (1) | 1 (1) | Talli Ninnu Nera · Kalyani · Syama Sastri |
| o rama | — (20+) | 1 (20+) | 1 (20+) | 1 (20+) | O Rama Ni · Yamunakalyani · Bhadrachala Ramadas |
| **Spelling** | | | | | |
| meenakshi memudam | 1 (1) | 1 (1) | 1 (1) | 1 (1) | Minakshi Memudam Dehi · Gamakakriya · Muthuswami Dikshitar |
| saravana bhava pasupatipriya | 1 (1) | 1 (1) | 1 (1) | 1 (1) | Sharavanabhava · Pashupatipriya · Muthiah Bhagavatar |
| kooteeswara | — (20+) | 1 (20+) | 1 (20+) | 1 (20+) | Composer Koteeswara Iyer |
| thiyagaraja | — (20+) | 1 (20+) | 1 (20+) | 1 (20+) | Composer Tyagaraja |
| kamavardani | 1 (20+) | 1 (20+) | 1 (20+) | 1 (20+) | Raga Kamavardhani |
| **Composer and Raga with a title** | | | | | |
| tyagaraja kanada | 19 (20+) | 1 (20+) | 1 (20+) | 1 (20+) | Sukhi Evaro · Kanada · Tyagaraja |
| dikshitar hamsadhvani vatapi | 1 (1) | 1 (1) | 1 (1) | 1 (1) | Vatapi · Hamsadhvani · Muthuswami Dikshitar |
| shyama shastri kalyani talli | — (0) | 1 (1) | 1 (1) | 1 (1) | Talli Ninnu Nera · Kalyani · Syama Sastri |
| kalyani nidhi chala | 2 (2) | 1 (1) | 1 (1) | 1 (4) | Nidhichala Sukhama (C adds three "Kalanidhi" titles) |
| **A Raga alone** | | | | | |
| kannada | 3 (20+) | 1 (20+) | 1 (20+) | 1 (20+) | Raga Kannada, then a Kannada song, then Raga Kanada |
| mohanam | 2 (20+) | 1 (20+) | 1 (20+) | 1 (20+) | Raga Mohana |
| thodi | 2 (20+) | 1 (20+) | 1 (20+) | 1 (20+) | Raga Todi |
| reetigowlai | — (0) | 1 (20+) | 1 (20+) | 1 (20+) | Raga Ritigaula |
| mayamalavagowlai | — (1) | 1 (20+) | 1 (20+) | 1 (20+) | Raga Mayamalavagaula |
| **Where it still falls short (§8)** | | | | | |
| sri subrahmanyaya namaste | — (0) | — (0) | — (0) | — (0) | nothing: no song has "namaste" with the rest |
| dikshitar | — (20+) | 6 (20+) | 6 (20+) | 6 (20+) | Composer "Dikshitar"; Muthuswami Dikshitar 6th (main since T126: 7th) |

Main since T126 ranks exactly as main before it in every row but the last.

**Every keystroke of the golden set** (1,243 of them, from two letters):

- B finds every song A finds, at every keystroke. Loose spellings only add.
- The best match differs between A and B on 10 keystrokes (0.8%).
  - Most are an e/i or a long vowel the slip could not cover. "Birana Brova Ite" finds Birana
    Brova Idi, "Kali The" finds Kali Teera and "Kaanaamal Ve" finds Kanamal Vinile; A finds
    nothing or another song.
  - In the rest ("Bhavame Mahabha…") neither finds the song meant.
- B shows 14.6 results of 20 on average, A 14.1: the looser spelling adds about half a row.
- C differs from B on 2 keystrokes, both worse: "Chamak", heading for Chamaram, gives Kamakshi.

**The golden set's 100 spellings,** of which 67 name their song clearly enough to check:

| | First | In the top 3 |
| --- | --- | --- |
| Today | 53 | 60 |
| A | 65 | 66 |
| B | 66 | 66 |
| C | 66 | 66 |

Outside the top 3 today: Kamakshi, Saravana Bhava, Mahaganapatim, Enneramum, Reetigowlai,
Mayamalavagowlai and Kedaragowlai. With B, only Saravana Bhava, which comes 5th.

**Forms by their word** (`tools/search-words/forms.ts`), among the first 50 results:

| Typed | Songs of that Form | Today | Words |
| --- | --- | --- | --- |
| thillana behag | Behag's 11 thillanas | 3 | **all 11, as the first 11** |
| behag thillana | the same | 3 | all 11, as the first 11 |
| thillana lalgudi | Lalgudi Jayaraman's 34 | 1 | **all 34, as the first 34** |
| varnam bhairavi | Bhairavi's 19 varnams | 11, 8 in the first 19 | **all 19**, 13 in the first 19 |
| javali khamas | Khamas's 32 javalis | 5 | all 32, as the first 32 |
| geetham malahari | Malahari's 7 geetams | 4 | all 7, as the first 7 |
| swarajathi bhairavi | Bhairavi's 4 svarajatis | 1 | all 4, as the first 4 |
| padam kshetrayya | Kshetrayya's 5 padams | 0 | 4, as the first 4 |

Main since T126 finds exactly what main before it did in every row.

- **"varnam bhairavi" finds Viriboni Ninne Kori 10th.** All 19 Bhairavi varnams score the same,
  and a tie goes to the shorter title. The catalog has no measure of how often a song is sung
  to put Viriboni first. "viriboni bhairavi" or "viriboni" puts it first.
- **Above them come titles with the word "Bhairavi".** "Ananda Bhairavi Amba" is a varnam in
  Anandabhairavi, and a title word counts a little more than a Raga.
- **"padam kshetrayya" misses one padam.** "Chudare Adinadache" is filed under a second
  Composer record, "Kshetragna", which "kshetrayya" doesn't reach. That is for the logger to
  merge, like "Dikshitar" (§8).

**Nothing else moved.** The examples above and the golden set are exactly as before: 66 of 66
first. On every golden-set keystroke (1,343), the best match is the same with Form indexed as
without. The 12 rows shown differ on 3 keystrokes, each by one row lower down ("Vela Va Va"
now also lists the varnam "Sami Idi Vela", since "va" starts "varnam").

**Nor did the time.** Timing again, with Form indexed (08:14, load 1.5 to 3, a little busier
than §3's run):

| | Today (main) | Words, before Form (§3) | Words, with Form |
| --- | --- | --- | --- |
| 95% of keystrokes under | 20.9 | 14.5 | 14.3 |
| 99% under | 56.9 | 20.0 | 20.4 |
| Slowest | 470.5 | 30.8 | 37.8 ("kanad") |
| Second letter, 95% under | 4.4 | 13.7 | 13.6 |
| Building the index | 490 | 1,144 | 1,481 |
| Memory held | | 32.4 MB | 32.4 MB |

Main's own figures rose by about the same share on the busier server, so Form costs nothing
measurable. It adds 12 postings and no new words, since every Form word was already in some
title.

## 5. Across the catalog

The examples were picked by hand. To check that they aren't flattering, `synthetic.ts` takes
300 songs at random (seeded, so it repeats) and types each the ways a rasika might. It counts
how often the song comes first, in the top 3 and among the 20.

| Typed | Queries | Today | A | B | C |
| --- | --- | --- | --- | --- | --- |
| the title | 300 | 92 / 98 / 100 | 97 / 100 / 100 | 97 / 100 / 100 | 97 / 100 / 100 |
| the title joined | 279 | 94 / 98 / 99 | 96 / 100 / 100 | 96 / 100 / 100 | 96 / 100 / 100 |
| the title in pieces | 218 | 92 / 98 / 100 | 96 / 100 / 100 | 96 / 100 / 100 | 96 / 100 / 100 |
| a title word, then the Raga | 300 | 87 / 94 / 98 | 91 / 97 / 99 | 91 / 97 / 99 | 91 / 97 / 99 |
| the Raga, then a title word | 300 | 62 / 75 / 86 | 90 / 97 / 99 | 90 / 97 / 99 | 90 / 97 / 99 |
| Composer, Raga and a title word | 300 | 92 / 97 / 100 | 99 / 100 / 100 | 99 / 100 / 100 | 99 / 100 / 100 |
| the title with a long vowel (e → ee, o → oo) | 292 | 87 / 92 / 94 | 90 / 93 / 94 | 96 / 100 / 100 | 96 / 100 / 100 |
| the title with k written c | 47 | 0 / 0 / 0 | 0 / 0 / 0 | 0 / 0 / 0 | 98 / 100 / 100 |

Each cell is percent first / top 3 / among the 20.

- **Word order is the biggest gain.** The Raga typed first finds the song first 90% of the time,
  against 62% today.
- **The long vowel is the one row where B beats A.** A's slip covers long words but not short
  ones.
- **c for k is the one row where C beats B.** That row was made to test C. None of the
  golden set's 100 spellings writes k as c.

## 6. Under the Raga filter

T126 (`docs/design/item-search-filter.md`, on main since 22 Dec) adds pinned Raga and Composer
rows that narrow Item search. The new matcher sits under it unchanged.

- **The filter narrows, the matcher ranks.** The filter stays the same mask over songs: a Raga
  with its Linked ragas, a Composer, or both. The matcher scores the typed words over the whole
  catalog, crosses its candidates with the mask, and ranks what is left.
- **Raga and Composer rows are never narrowed,** as T126 says. A pinned one is not repeated in
  the results (T126 §2).
- **The word cache stays the whole catalog's,** so ticking or unticking a pin never spoils it
  (T126's own rule). The prototype takes T126's argument: `search(query, limit, filter)`.
- **One letter, narrowed,** lists only the narrowed titles, with no Raga rows, as main does:
  a Raga row first would be the best match, and Enter would pick it in place of the pin.
- **A Form under a pinned Raga.** With Behag pinned:
  - "thillana" lists Behag's 11 thillanas as the first 11 rows, then Raga Tilang;
  - "thil" lists six Raga rows starting "Til" first (Tilang, Tilak Kamod, …). T126 never
    narrows Raga rows, and a Raga's own row counts more than a Form word. The thillanas follow,
    with one kriti whose title starts "Teli" (e and i, loose);
  - with Lalgudi Jayaraman pinned, "thil" gives exactly his 34 thillanas among the songs.
- **Typing a Raga while a Composer is pinned now ranks.** With Tyagaraja pinned, "kanada" ranks
  his Kanada songs above his others. The Kanada row is still the best match, so Enter pins it
  and narrows to the 2 songs both pins allow. That is T126's rule for Raga rows, unchanged.

## 7. Decided: how loose the spelling (B)

**Decision, 22 Dec 2026:** B. The Maintainer, in their words: "Okay yes please go ahead with B".

What was decided: which spellings the search treats as the same word. Every option keeps
the word index, any word order, Raga and Composer as strong words, and exact first. Only the
third level of §1 differs.

**A. Today's spelling.** As typed, usual (today's fold) and one slip; no loose level.

- Finds everything in §4 except "neera nammi kanada" and "nera nammi canada". The slip covers
  much of what the loose level would, but only in words of five letters or more.
- Misses a long vowel in a short word: "neera" (usual "nira") is four letters, too short for a
  slip.

**B. Loose vowels and a few pairs (recommended).** A, plus:

- e and i, o and u;
- ch and c, ph and p;
- Gowla and Gaula;
- Thiyagaraja and Tyagaraja;
- a final m or i.

All of these rank below the exact spelling.

- Finds "neera nammi kanada", and a long vowel written either way.
- Brings five more pairs of Raga names together, always below the exact name:
  - three are one Raga filed twice: Gauri and Gowri, Chandrakauns and Chandrakowns, Gaudamallar
    and Gowdamalhar;
  - Manohara and Manoharam have a song each;
  - Bhairavam (5 songs) meets Bhairavi through Bhairavi's catalog alias "bhairava". Typing
    "bhairavam" still gives the Bhairavam row first, and "bhairavi" Bhairavi.
- The cost is a few more weak matches when few strong ones exist. "endaro" still puts Endaro
  Mahanubhavu first, but also lists Annamacharya's "Indaru…" songs, far below it.

**C. B, and c read as k.**

- Also finds "nera nammi canada".
- But every ch word then also matches k words, since the catalog's Harvard-Kyoto aliases write
  ch as c. "kalyani nidhi chala" gives 4 results instead of 1, with "Kalanidhi" titles under
  the right one.
- Codex argued against it (§9).

| | Today | A | B | C |
| --- | --- | --- | --- | --- |
| §4's examples first (of 28) | 12 | 24 | 25 | 26 |
| Golden set first / top 3 (of 67) | 53 / 60 | 65 / 66 | 66 / 66 | 66 / 66 |
| A long vowel, first (synthetic) | 87% | 90% | 96% | 96% |
| k written c, first (synthetic) | 0% | 0% | 0% | 98% |
| Best match differs from B (golden keystrokes) | | 0.8% | — | 0.2%, both worse |
| Results shown, mean of 20 | | 14.1 | 14.6 | 14.7 |
| Keystroke, 95% under (two loaded runs) | | 16 to 18 ms | 21 to 25 ms | 22 to 27 ms |
| Building the index (§3's run) | 0.4 s | about the same | 1.1 s | about the same |

The timing row comes from two runs on a busy server (load 6 to 11), where all three engines
took turns. A came out about a quarter faster than B both times: B also tries a slip at the
loose spelling and finds more near words. C costs what B does. The quiet run of §3 put B at
14.5 ms, so these figures run high. A versus B is the one real cost of loosening, and it is
small beside today's 19.9 ms.

**Recommendation: B.** It finds what the Maintainer typed, including the long-vowel case A
misses, and still beats today's speed. Its extra matches rank below the exact ones and seldom
change the best match. C's one gain, "canada", is a spelling a rasika rarely types. Each catalog spelling the
logger adds as an alias (Kanada already has five) helps every option.

## 8. Limits, and near matches

- **A word the catalog doesn't have.** The catalog's song is "Shri Subrahmanyaya", with no
  "namaste", so "sri subrahmanyaya namaste" finds nothing today.
  - **Decided, 22 Dec 2026: near matches, as plain rows.** When nothing has every word, and
    three words or more are typed, search shows the songs that have all but one. The
    Maintainer, in their words: "Isn't the cross-out too loud? Don't need more state", and to
    "Should near matches show as plain rows, with no mark?": "Yes plain rows will do".
    - The rows are ordinary rows: no strike-through, no "Without", no caption.
    - No row is shaded as the best match, so Enter still means "Use what I typed", as it does
      today when nothing matches.
    - For "sri subrahmanyaya namaste" that gives Indira Natesan's "Subrahmanyaya Namaste"
      first and Dikshitar's "Shri Subrahmanyaya" second, then eight weaker rows.
    - A row doesn't say which word it lacks. The missing shading and the panel's order are the
      only signs that nothing had every word.
  - Mocked in the real app at 390 px, in [search-words/](search-words/), and on the
    [mockup canvas](https://claude.ai/artifact/WMRP8a1amviUPf6JafrURM). The two marked styles
    were considered and not chosen:

    | | Light | Dark |
    | --- | --- | --- |
    | Today: "Nothing matches" | [near-today.390.light.png](search-words/near-today.390.light.png) | [near-today.390.dark.png](search-words/near-today.390.dark.png) |
    | **Plain rows (chosen)** | [near-plain.390.light.png](search-words/near-plain.390.light.png) | [near-plain.390.dark.png](search-words/near-plain.390.dark.png) |
    | Missing word struck through | [near-strike.390.light.png](search-words/near-strike.390.light.png) | [near-strike.390.dark.png](search-words/near-strike.390.dark.png) |
    | "Without “word”" opening the line | [near-without.390.light.png](search-words/near-without.390.light.png) | [near-without.390.dark.png](search-words/near-without.390.dark.png) |

  - The mock was a fixed list for this one query, not the matcher. It is not kept.
- **Sandhi beyond one slip.** A split that changes two letters at the join is not found, nor is
  a title split differently from how it is joined. "brochevaru evarura" works because only one
  letter differs.
- **A repeated word counts once.** "rama rama" is looked up as one word. The title bonus still
  puts "Rama Rama" first.
- **Ambiguous names stay ambiguous.** "sivan" lists songs starting "Shivan…" above the
  Composers named Sivan. "dikshitar" lists a Composer filed only as "Dikshitar" first and
  Muthuswami Dikshitar sixth. That one is the logger's to merge, if they are one person.
- **Spacing in the catalog still nudges ranking a little.** "ksheera sagara" puts the spaced
  "Kshira Sagara Shayi" a whisker above the joined "Ksheerasagara Shayana": 10.35 to 10.05.
- **Measured in Node, not a phone.** §3's times are the search call on this server. The build
  re-measures in the browser at four times slower, with rendering, before it ships (§10).

## 9. Codex review

Codex (gpt-6-astra, read-only) reviewed the matching and ranking rules on 22 Dec, with the
prototype, T126's spec and 57 real queries. Its sandbox could not run commands here, so it
worked from the code and the query results. Its verdict: "I would ship the inverted-index
approach, but not these rules unchanged." What changed:

| Codex found | Change |
| --- | --- |
| c = k makes "chala" match "kala" titles ("nidhi chala" listed Kalanidhi) | c = k dropped from the recommendation; it is option C |
| "Iyer = Aiyar" was claimed but never matched; "ai → a" merged Malai with Mala | Claim and rule dropped; only the final Tamil "-ai" is read as "-a" |
| Govinda and Guvinda didn't meet (the Gowla rule ran before o = u) | Order fixed: o = u first, then Gowla = Gaula |
| A final m needed six letters, so "shivam" kept its m | Five letters |
| One-letter words demanded both of their spellings' first letters ("e sarasija"), and didn't count toward the title | Either spelling's letter will do; they count toward the title bonus ("o rama" now finds O Rama Ni first) |
| A repeated word was dropped from the title bonus ("rama rama") | Kept in the bonus; looked up once |
| Composer rows ignored slips and joined names ("tyagaraha", "muthuswamidikshitar") | Both now offer the Composer row |
| "adi" matched inside a Kanada alias, so the Kanada row ranked for "kanada adi" | Inside a Raga's or Composer's name, a piece needs five letters |
| The cut to 300 came before the bonus and the Composer rule, so a winner could be lost | The Composer rule comes first; the cut keeps every entry that could still reach the top |
| Scores summed in different orders could differ in the last digit, so ties could flip with typing history | Scores are whole thousandths; sums are exact |
| The joined title lost to the spaced one ("ksheera sagara": 5th) | The piece bonus; now 4th, 0.3 behind |
| A Raga row and a song titled with its exact name tied by array order | Ties are an explicit rule: Raga row, Composer row, song |
| A word not in the catalog erases a good match | Decided by the Maintainer: near matches, as plain rows (§8) |
| "Exact first" is not an invariant across fields ("sivan") | Agreed, and §1 says so: exact first applies within one word in one place; across fields the weights decide |
| The timings are not the rendered p95 at 4× | Agreed; it stays the build's release check (§10) |

**Two changes after the review,** each checked by measurement:

- **A slip is tried at both spellings.** Before, B tried it only at the loose spelling, so it
  lost a few songs A found ("vatapi ganapatim" lost Shree Vatapi Ganapatiye). Now B finds every
  song A finds at every golden-set keystroke.
- **A tighter bound on the bonus.** The exact cut made the bonus step score nearly every
  candidate ("ka": 8,833 of 9,373), which took the second letter to 46 ms. Each entry's bonus
  is now bounded by its shortest name. The rankings are identical on 1,439 keystrokes, and "ka"
  takes 14 ms.

## 10. For the build

- **Where:** `app/src/catalog/search.ts` keeps its interface, `search(query, limit, filter)`,
  as T126 leaves it. Its body becomes the word index.
  - `@leeoniya/ufuzzy` goes: 4.2 KB gzip less.
  - research.md's "Catalog search: uFuzzy" is superseded by
    [ADR 0015](../adr/0015-catalog-search-by-an-index-of-words.md).
- **Build off the main thread.** A Web Worker builds the index and posts it to the page: typed
  arrays transferred, strings copied. The search stays synchronous on the page, as today.
  - Today's build already blocks the page at launch (`use-catalog.ts`): about 1.6 s on a phone.
    The worker fixes that too.
  - Until the index arrives, titles starting with what is typed (§3).
  - Caching the built index in IndexedDB is possible later, if launch on a phone still feels
    slow. It is not needed for the first build.
- **Memory:** about 32 MB of JavaScript heap once built, against 12 MB for today's index (the
  catalog itself, held either way, not counted). Most of it is the three spellings of 73,040
  words and their scan strings. That is comfortable on a phone. It can come down: the joined
  names can be worked out when asked, and the typed spelling read from the scan string.
- **Tests:**
  - Each fold rule as a unit test, both the pairs it joins and the ones it must keep apart:
    Kanada ≠ Kannada, Gowla = Gaula, Govinda = Guvinda.
  - Typing equals a fresh search, extended with warmed words, backspaces and middle edits
    (`equiv.ts`'s cases).
  - The examples of §4 as cases.
  - The golden set (SC-010). Its 100 cases still have no reviewed `expect`, which its own test
    requires; the build fills them in for the Maintainer to check.
  - `search-perf.spec.ts` (SC-007) at 4× slower with rendering, plus T126's narrowed cases.
- **Near matches** (§8): in the build, as plain rows, unshaded; three words or more, only when
  nothing has every word.

## 11. As built, 23 Dec 2026

Built as T127, to §§1, 2, 7 and 8. On 8,600 searches the build and the prototype give the same
rows in the same order, but for the 11 the first point below explains.

**Where the build goes past the design, or differs:**

- **A one-letter word counts toward the three words near matches need.** Typing "sri subrahmanyaya
  namaste", the near rows come at "sri subrahmanyaya n" rather than after a flash of "Nothing
  matches".
- **Near rows are songs only**, never a Raga or a Composer. They come only when nothing in the
  whole catalog has every word. Narrowed by a pin, a query that finds songs outside it still says
  that nothing matches within it.
- **Near matches need a word of two letters or more in common.** "zebra k t" finds nothing, rather
  than every song with a word in k and one in t.
- **The first 12 words count.** A pasted verse costs no more than they do.
- **Until the index arrives**, Ragas starting with what is typed are listed as well as titles, and
  "Nothing matches" is not said. When the index takes over with something typed, taps are ignored
  for half a second, as when a pin changes: the rows change under the thumb.
- **Queries run on the page**, and the worker only builds. ADR 0015 says why, and what happens when
  the worker fails.

**Codex reviewed the finished code** on 23 Dec and found six things. Five were fixed:

- twelve single letters and then a longer word made the search throw;
- a Composer's whole name joined was missed at the loose spelling ("kooteeswaraiyer");
- the page's own build, when the worker fails, blocked it for up to 0.7 s at a time;
- the half second without taps began just after the new rows were drawn, not before;
- Enter on near rows could make a second pick while the first was being written.

The sixth, near matches by single letters alone, was not taken, as above.

**The Node times of §3 did not hold in a browser.** Built as the prototype was, on strings, the
search was slower in Chromium than uFuzzy: 30.3 ms against 21.3 at the 95th percentile, and 73.3
against 45.7 with the rows drawn, past the 50 ms budget. Two changes brought it under:

- Every word's letters are held as bytes in one array, not as strings.
- Each spelling has lists of its words by their first two letters, and by every three letters in
  them, so a typed word is tried on a few hundred words, not on all 73,040. The second letter,
  §3's one slow place, reads its list directly.

The rankings did not change.

**Measured in Chromium at four times slower,** `app/e2e/search-perf.spec.ts`. The two took turns,
two rounds for the call and five for the rows, at load 2 to 3. Each figure is the middle round's,
with the range after it:

| | uFuzzy | As built |
| --- | --- | --- |
| Search call, 95% under | 22 ms (22 to 23) | **13 ms** (13) |
| Search call, slowest | 54 ms (52 to 56) | 57 ms (57) |
| Rows laid out, half under | 26 ms (26 to 28) | **21 ms** (20 to 23) |
| Rows laid out, 95% under | 49 ms (48 to 52) | **40 ms** (36 to 46) |
| Rows laid out, slowest | 104 ms (96 to 131) | 99 ms (82 to 116) |

- The new search was the faster in every round. uFuzzy went over the 50 ms budget in two of the
  five, the new one in none. On a quieter machine the rows took 34.5 ms, against 45.7.
- Most of what is left is drawing the rows, not finding them.
- With §4's examples, the stress cases and pins added, the search call's slowest keystroke is 51
  to 71 ms, against 117 to 123 for uFuzzy ("sri rama jaya rama raghu"). The gain at the tail is
  real, but nowhere near §3's 31 ms against 486.
- Launch, memory and install size are in ADR 0015's "As built".
- Not yet measured on a real phone (T113).
