# Contract: Catalog Snapshot

The versioned, content-hashed file the logger project produces and this app ships to the phone
(constitution, Boundaries). The logger owns its content. This file defines its shape.

## Delivery

- The logger exports a snapshot file. This app's build copies it to
  `app/public/catalog/catalog.<hash>.json`, and it is precached in the first-install phase.
- A new catalog version is a new app deploy. The service worker's prompt-to-update applies it
  on the next launch, only after the rasika agrees (FR-038). It is never swapped mid-Concert.
- Size: the full catalog measured 448 KB brotli (research.md), inside the 2 MB first-install
  budget. The build fails if the shell, snapshot and search together pass 2 MB (constitution V).

## Shape (format 1)

Strings that repeat across 30,539 songs are stored once and referred to by index (dictionary
encoding). Keys are natural keys, never logger row ids (constitution III).

```json
{
  "format": 1,
  "version": "2026.11.10-1",
  "source": { "loggerCommit": "abc1234", "builtAt": "2026-11-10T09:00:00Z" },
  "ragas":     { "key": ["Todi", "…"], "display": ["Todi", "…"], "aliases": [["Thodi"], "…"], "groupKey": ["todi", "…"], "mela": [8, "…"] },
  "composers": { "key": ["tyaagaraaja", "…"], "display": ["Tyagaraja", "…"], "aliases": [["Thyagaraja"], "…"] },
  "talas":     { "key": ["adi", "…"], "display": ["Adi", "…"] },
  "languages": { "key": ["Telugu", "…"] },
  "subjects":  { "key": ["Rama", "…"] },
  "forms":     { "key": ["kriti", "…"] },
  "songs": {
    "kritiId":   ["c0134", "…"],
    "title":     ["Viribhoni", "…"],
    "titleAliases": [["Veeriboni", "viribhoni ninne kori"], "…"],
    "firstLine": ["…", "…"],
    "raga":      [12, "…"],
    "tala":      [3, "…"],
    "composer":  [40, "…"],
    "language":  [1, "…"],
    "subject":   [7, "…"],
    "form":      [0, "…"],
    "ragamalika": [[], "…"]
  },
  "remap": {
    "ragas":     { "<old key>": "<new key> | null" },
    "composers": { "<old key>": "<new key> | null" },
    "songs":     { "<old kritiId>": "<new kritiId> | null" }
  }
}
```

Field notes:

- Song columns are parallel arrays of equal length. `-1` means no value (for example, a song
  with no tala).
- `groupKey` comes from the logger's `raga-groups.json`. Ragas with the same `groupKey` are
  Linked ragas. Ragas never share a `key`.
- Display strings (`display`, and a song's `title`) are plain English spellings: no diacritics
  and none of karnatik's capital-letter coding. "Todi", not "Tōḍi" or "tODi"; "Tyagaraja", not
  "Tyaagaraaja" (Maintainer, 2026-11-01). Raga and title spellings are converted mechanically from
  karnatik's coding; composer names come from a hand-kept list, because karnatik's spellings do
  not convert reliably. Keys are unchanged: they stay the natural keys above.
- A song's `title` is one display title. The other spellings karnatik lists for the song go in
  `titleAliases`, which, like Aliases, are search terms only.
- Two optional columns say which entries are Ragas (agreed 2026-12-29; still format 1, and no
  released snapshot has them yet):
  - `ragas.kind`: `"raga"`; `"joined"`, two Ragas in one name; or `"none"`, not a Raga.
  - `ragas.unsure`: true while the entry waits for a ruling, for example because it may be another
    Raga's second name, or no Raga at all.
  - A snapshot without them loads, and the app never guesses what they would say. One that has them
    has a value for every Raga, and any other value is refused.
  - With `kind`, only `"raga"` counts as a Raga heard. The rarest-Raga Card needs both columns, and
    picks only a `"raga"` that is not `unsure`, nor Linked to one that is.
  - A `"none"` entry is never offered (the Maintainer, 2026-12-30): the Raga picker, Item search and
    the matcher skip it with its Aliases, and a song whose `raga` is one loads with no Raga. It
    stays in the snapshot, so an Item already logged with it keeps its key and text.
- `ragas.mela` will be filled for every Raga of a linked group when any of them has one.
- Recap and the Concert summary show a Raga by the `display` of the snapshot in use, not by the
  text saved with an Item.
  Names and which entries are Ragas are the logger's to decide; the app keeps no list of its own.
- Aliases come from the logger's normalize and alias maps. Aliases are search terms only;
  matching an Alias stores the raga's `key`.
- `ragamalika` lists raga indices in order for songs that have several.
  - `raga` and `ragamalika` never both hold a value. A song with a non-empty `ragamalika` has
    `raga` = `-1`, and its member ragas, in order, are its Ragas.
  - The list is written only when the source names at least two member ragas and every one
    resolves to a catalog raga. A partial list is never written: the list stays empty and
    `raga` keeps what the source names. For 139 songs in snapshot 2026.11.01-1 that is the
    catalog's own "Ragamalika" entry, because karnatik names no members or a member does
    not resolve. They count for no Raga.
- `remap` is cumulative from every earlier version: a key mapped to `null` is retired. The
  upgrade rules are in [data-model.md](../data-model.md), "Catalog version upgrade".

## Hash and integrity

The file name carries the SHA-256 of its bytes. The app checks it after loading and refuses a
mismatched file, keeping the previous version.

## Project-kept tables (this repository, not the logger)

Composer dates and the Subject-to-Topic roll-up are owned here (constitution, Boundaries):

- `app/src/reference/composer-dates.json`, from published sources (about 210 Composers):
  - `composers`: `{ "<composer key>": { "born": 1767, "died": 1847, "approx": true } }`. `living` marks a Composer alive today, `from` and `to` give a rough period where no years are known, and `as` points a second catalog entry at the first for the same person.
  - `others`: Composers the catalog doesn't have, with the same dates and the `names` a rasika may type.
- `app/src/recap/forms.ts`: which Subjects count together as one Topic (FR-034). `app/src/reference/topics.json`, first meant for this, is empty and unused.

Both are bundled with the app, in the second download, and update through the
same prompt-to-update as the snapshot. Their keys are catalog natural keys, so they survive
catalog rebuilds.

## Required tests (constitution IV, "catalog updates")

- A merged key is rewritten on stored Items; an Override keeps its state.
- A retired key becomes Unresolved with its text kept.
- A snapshot with both, one or neither of `ragas.kind` and `ragas.unsure` loads.
- Changing a `groupKey` in a new version changes the top-ragas Card for previously logged Items.
