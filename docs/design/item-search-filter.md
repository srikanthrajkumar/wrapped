# Item search by Raga

A spec for after the release (28 Nov 2026), to be built in December. The user decided its
shape on 2026-11-25. The points still open are proposed here, each with a recommendation, and
went through one council round (two Claude reviewers and Codex, §9). The user then cut it back
the same day (§1, "Cut by the user").

**The need:** a rasika is listening to a song, often an instrumental. They know the Raga, maybe
the Composer, but not the composition. They want to find it in Item search by its Raga,
optionally narrowed by its Composer, and still be able to log just the Raga, as today.

**Builds on:** [search.md](search.md) and [item-editor.md](item-editor.md), as signed off and
built, and DESIGN.md's "The search sheet" (What's on), whose picked names are pinned rows: "each
its name, its sort and a check".

These stay as they are:

- A new Item exists from its first pick (DESIGN.md, "A new Item exists from its first pick").
- The docked search, as built: before typing, only the pinned rows; once something is typed,
  results run weakest at the top and best by the box, the best match shaded, and Enter picks it.
- The ranking of songs and Ragas, and the song rows: title, then "Raga · Composer · Tala".
- "When the room is short" (DESIGN.md, "Search states").
- Only two search boxes open focused: the Item editor's and What's on's (DESIGN.md, "Search
  box"). This spec adds no third (§2, "Tapping the Raga").
- The data model. Nothing stored or synced changes.

**Out of scope, on purpose:** Tala and Form filters. They would crowd the screen, and a rasika
who doesn't know the song rarely knows its Tala.

**Status:** signed off by the user on 2026-11-25 ("I think this is satisfactory"), and built the
same day at the user's word ("this session itself can conduct the build"), with the DESIGN.md
change of §8 applied; build notes in §10. The mock, at 390px in dark and light, is
[item-search-filter-mock.html](item-search-filter-mock.html), also on
https://claude.ai/artifact/TSeCcKZxPQjTjno4brqK6t. Task T126.

## 1. Decisions (the user, 2026-11-25)

1. **One tap does both.** Tapping a Raga result in Item search saves the Raga to the Item,
   exactly as today: an Item exists from its first pick. The search then stays open, narrowed
   to that Raga's songs, with the box cleared.
   - Picking a song fills the same Item, as a repick does today, and closes the search.
   - Closing the search leaves the Item with the Raga only.
2. **It looks like What's on's picks.** A picked Raga or Composer is a pinned row at the top:
   its name, its kind word ("Raga", "Composer") and a check.
   - There is no chip or token in the box, which stays plain text for the title.
   - Tapping a pinned row unticks it. It stays in place, unticked, until the search closes, so
     nothing moves under the thumb. Tapping it again ticks it.
   - Unticking the Raga only widens the search. The Raga stays saved on the Item.
3. **Narrowing.** A Raga and a Composer together narrow the list to songs matching both, as an
   Artist and a Sabha do on What's on.
   - One Raga at a time, because an Item has one Raga here. Picking another Raga replaces the
     pin and the saved Raga.
   - A Composer row appears as a result when the typed text matches a Composer. Picking it pins
     it. One Composer at a time, too: picking another replaces the pin.
4. **Two differences from What's on, each with its reason:**
   - **The search stays open after a Raga or Composer pick.** What's on closes on a pick,
     because a name is the whole answer there. Here the Raga is half an answer: the song is
     still to find.
   - **One Raga at a time.** What's on widens with each name of a sort. An Item has one Raga
     (a ragamalika takes its Ragas from its song), so a second Raga could only mean "this one
     instead".
5. **Short screen.** The pinned Raga and Composer step aside for the best match when the room is
   short, under the existing rule, along with every pinned row but "Use what I typed".
6. **When the song isn't found,** the rasika has the paths in §5.
7. **The keyboard drops after a Raga tap** (decided 2026-11-25, after the council: "Yes, let it
   drop"). One tap on the box raises it (§2).

### Cut by the user (2026-11-25, after the council)

- **Nothing new before typing.** No "You've heard" group, no A-to-Z list and no count: "No
  basis here. Nothing like A to Z also. Keep as is." Before typing, the narrowed search shows
  its pinned rows only, as Item search does today.
- **Song rows keep their whole second line.** "Kalyani · Tyagaraja · Mishra Chapu" repeats the
  pins, and that is fine. The first draft left out what the pins said.
- **No "Not sure" for the composition.** "Looks bad as well." The title stays as picked or
  typed; a Detail's own "Not sure" is unchanged. So the data model, sync and the server don't
  change, and no ADR is needed.

## 2. The search, step by step

The mock's frames 1 to 8.

### Before a pick (as today)

New Item: "Item 12", the form chips, "? Don’t know", the results panel and the box, focused.
Typing "kaly" shows the Raga "Kalyani" among the songs, its kind word "Raga".

### Tapping the Raga

- The Item is made with the Raga Kalyani, as today, and the page becomes the edit page.
- **The edit page opens with its Composition sheet up,** narrowed to Kalyani. The signal crosses
  the route change in the history state (`{ narrow: { raga, composer } }`), so Back and a reload
  don't reopen it.
- **The keyboard falls.** The new Item's search unmounts when the page changes (the move waits
  for the write, `ItemEditor.tsx`), and iOS won't raise a keyboard for a focus call after that
  wait. So the sheet opens as every sheet does, its focus on the sheet, standing on the screen's
  foot. One tap on the box raises the keyboard. No third autofocus exception is needed.
  (Decided, §1 decision 7.)
- **The save shows on the sheet,** which covers the page's title: the pinned Raga row plays the
  save highlight once (1.2s), as a value set in a sheet does.
- **From the Composition sheet of an Item that already exists,** tapping a Raga repicks, as
  today, and the sheet stays open, narrowed. The search is the same component there, so the box
  keeps its focus and the keyboard stays up.
- **A guard against the second tap.** For 500ms after the narrowed search appears, a tap on a
  result does nothing, so a double tap on "Kalyani" never picks what slid under it (the guard
  Manodharma's rows have, item-editor.md §4).

### The narrowed search

From the top down:

1. **The head:** the sheet's title "Composition" and its close.
2. **The pinned picks:** "Kalyani · Raga ✓", then "Tyagaraja · Composer ✓" once one is picked.
   - Each a List row (row.md), 48px: the name in body, the kind word in caption, muted, then the
     check, as What's on's picked names.
   - In the order picked, as on What's on, so an existing pin never moves when another arrives.
   - Unticked, the check goes and the kind word stays where it was, so the row doesn't shift.
   - A long name wraps; the kind word and check sit on its first line.
   - A picked Raga or Composer is not repeated in the results.
3. **"Use what I typed: “…”",** once something is typed, as today.
4. **The results panel**, once something is typed, then **the box**, as search.md places them.

**Before typing,** as today: the pinned rows and the box, nothing else. The sheet fits its
content.

**The box** reads "Song in Kalyani…" while the Raga is ticked, "Song by Tyagaraja…" with only a
Composer, and "Song in Kalyani by Tyagaraja…" with both. Plain, it reads "Song, Raga or
Composer…", since Composer rows now appear; its spoken label, "Search songs, Ragas and
Composers".

**The form chips and "? Don’t know" step aside** once a Raga or Composer is picked in this
opening of the search, until it closes. With the Raga just picked, "?" would erase it and a
form is a different kind of answer. A sheet opened from the title shows them as today, the
Item's Raga pinned under them (§2, "Closing"), so an RTP in Kalyani is always one reopening
away.

**Song rows are as today:** the title, then "Raga · Composer · Tala", even where the pins say
the same. A song filed under a Linked raga shows its own Raga: "Kamavardhini · Tyagaraja ·
Adi" under Pantuvarali.

**Linked ragas.** A Raga narrows to its songs and those of its Linked ragas (same `groupKey`;
GLOSSARY.md), so Pantuvarali finds the songs filed under Kamavardhini, as the Wrapped counts
them together.

### Typing in the narrowed search

- Typing searches only the narrowed songs, ranked as today, best match by the box, 12 at most.
- **One letter** gives, as today, the titles that start with it in catalog order, now only
  those in the filter. With a Raga and a Composer ticked (25 songs for Kalyani and Tyagaraja),
  a letter is a quick way to read through the titles.
- **Raga and Composer rows are never narrowed:** typing "bhairavi" still offers the Raga
  Bhairavi (tapping it replaces Kalyani, pin and saved Raga), and typing "dikshitar" offers the
  Composer row.
- **Composer rows rank with the rest:** uFuzzy ranks them as it ranks Raga rows, within the 12
  results, and Enter picks whichever is best, song, Raga or Composer.
- **A Composer row needs its name's word starts** (recommended): it shows only when each typed
  word starts a word of the Composer's name or an alias ("muth" finds Muthuswami Dikshitar,
  "venkata" Oothukkadu Venkata Subbaiyer). uFuzzy's looser match alone let half-typed titles
  reach Composers ("Eti Y" Tiruvottiyur Tyagayya, "Muthai Th" Muthuswami Dikshitar). Measured
  below (§7, "After the build").
- Typing a word of the first line works, as search reads first lines today.

### Picking

- **A song:** fills the Item (title, Raga, Tala, Composer and the rest from the catalog, as a
  repick does), and the sheet closes onto the edit page with the save highlight on the title. A
  ragamalika song brings its own Ragas, as today.
- **A Composer:** pins it, clears the box, and the list narrows. Nothing is saved: a Composer
  is only ever a filter here (the song brings its own).
- **Another Raga:** replaces the pin and the saved Raga (one write, as a repick), clears the
  box, and the list narrows to it.
- **"Use what I typed":** the title as typed (Unresolved), and the saved Raga stays, as a repick
  of typed text keeps a Raga-only Item's Raga today (`leaveComposition` changes nothing without
  a song).

### Unticking

- **Unticking the Raga** widens the search to every song (or to the Composer's, if ticked).
  The Raga stays saved. The row stays, unticked; tapping it ticks it again, with no write.
- **Unticking the Composer** widens to the Raga's songs.
- **With both unticked,** the search is today's Item search over everything, still without
  the form chips if they stepped aside (they come back on the next opening).

### Closing

Closing the sheet (its ×, a swipe down, Back) leaves the Item as saved: with the Raga only, if
no song was picked. The pins are forgotten, as filters don't last (DESIGN.md).

**Reopening a Raga-only Item** (recommended): its Composition sheet opens with the Item's Raga
pinned and ticked, under the form chips and "? Don’t know", since a rasika who taps the title
"Kalyani" is most likely back to find its song. This is read from the Item, not a filter kept.
Opened from the title, the sheet doesn't focus its box (no keyboard rises unasked, as built).
Any other Item's sheet opens plain, as today.

### A Composer with no Raga

**Recommended: yes, a Composer can be picked with no Raga.** Composer rows show in every Item
search once typing matches one, and picking one pins it and narrows the list to that Composer's
songs. It saves nothing.

- **In New Item,** no Item is made until a song, Raga, form, "?" or typed text is picked. The
  pin plays no save highlight, so it never looks logged. If a Raga is then picked, the Composer
  pin carries over to the Composition sheet (the history state above).
- **Why:** a rasika may know "it's a Dikshitar kriti" without the Raga, and it costs no screen:
  the Composer row appears only when its name is typed. Today typing "tyagaraja" lists his
  songs anyway; the row makes that a filter that holds while a word of the song is typed.
- **The cost:** in plain Item search, a Composer's name typed in full makes the Composer row
  the likely best match, so Enter pins it instead of picking a song. That is the useful reading
  of typing a Composer's name.
- **Not chosen:** Composer rows only once a Raga is pinned. One rule fewer to explain ("a
  Composer narrows, always"), and nothing to hide.

## 3. Proposed, with recommendations

### The no-match line

**Recommended:** "Nothing in Kalyani matches “zzqx”"; with a Composer ticked too, "Nothing in
Kalyani by Tyagaraja matches “zzqx”"; with only a Composer, "Nothing by Tyagaraja matches
“zzqx”".

- It names the filter, so the rasika sees why, and the ticked rows above are the way out.
- In search.md's place: one muted line in `sub` on the panel, next to the box, wrapping when
  long, with "Use what I typed" one row up.
- **A change to "the same words in every search"** (DESIGN.md, "Search states"): the words stay
  the same, with the filter named when one is on.
- Screen readers hear "No matches in Kalyani", or "No matches in Kalyani by Tyagaraja".
- **Not chosen:** offering the matches outside the filter on the same panel. It mixes two lists
  and crowds the screen; unticking is one tap.

### Screen readers

**Recommended:**

- **Each pin is a toggle button** with `aria-pressed`: "Kalyani, Raga, filter, on" (pressed),
  "Kalyani, Raga, filter, off" when unticked. Tapping says the new state, as any toggle.
- **The pins are a group** named "Filters", read before "Use what I typed" and the results, in
  screen order.
- **The results list** is labelled "Results in Kalyani, best match last" while narrowed (with a
  Composer, "Results in Kalyani by Tyagaraja, best match last"), since Raga and Composer rows
  share it.
- **After the Raga is picked,** one polite announcement: "Kalyani saved. Search its songs."
  After unticking: "Filter off. Kalyani is still saved." (the Raga) or "Filter off." (the
  Composer). The count of results is heard once typing pauses, as built.
- **Focus:** a pin tapped keeps the box focused, so the keyboard stays up, as What's on's pins
  do (search.md §9). Activated from a screen reader or a keyboard, focus stays on the pin.

### The 50 ms budget (SC-007)

The filtered search must keep "results within 50 ms of a keystroke for 95% of searches"
(`app/e2e/search-perf.spec.ts`, 4× CPU throttle, the full snapshot). The narrowed sets,
measured on the current snapshot (28,663 songs, 1,229 Ragas, 587 Composers):

| Narrowed to | Songs |
| --- | --- |
| Shankarabharana, the largest Raga | 966 |
| Kalyani | 787 |
| A Raga, median | 1 (p90: 52) |
| Kalyani and Tyagaraja | 25 |
| Annamacharya alone, the largest Composer | 4,706 |

How:

- **Lists built once, with the index:** for each Raga group (Linked ragas together) and each
  Composer, its songs' entry numbers, ascending, a ragamalika under each of its Ragas. Built in
  the same pass as the index: about 58k numbers in all, twice the songs.
- **The filter applies after the candidates, never in place of them.** `matching` finds the
  candidates for the typed text over the whole catalog as today, and stores a word's matches in
  the per-word cache (`search.ts`, `cachedWordMatches`). The filter is crossed with those
  candidates only after that, so the cache stays the whole catalog's and a pin change never
  poisons it. The set passed to uFuzzy's ranking (`search`'s fifth argument) is that
  intersection, plus every Raga and Composer entry among the candidates, so their rows are
  never narrowed. Ranking 966 songs at most (4,706 with only a large Composer) costs less than
  ranking today's catalog-wide candidates.
- **The keystroke reuse** (`last`) is keyed by the filter too, so a result is never reused
  across a change of pins.
- **The one-letter path** walks the narrowed list instead of the whole catalog.
- **The 587 Composers join the entries** (about 2% more), which the existing test measures.
- **The test grows:** `search-perf.spec.ts` adds the golden queries narrowed to
  Shankarabharana, to Annamacharya, and to Kalyani with Tyagaraja, and a pin change, each under
  the same 50 ms p95, keystroke to rendered rows. Index build time is reported as today.

## 4. Short screen

As decided (decision 5), the existing rule applies unchanged: once something is typed and the
best match would be cut or faded, every pinned row but "Use what I typed" steps aside, the Raga
and Composer pins included. They come back when the box is cleared or the room returns.

While the pins are aside, the filter is still on, and it stays in sight without a new row: the
song rows' second lines read "Kalyani · Tyagaraja · …", and the no-match line names the filter.
Screen readers hear the list's label, "Results in Kalyani, best match last", throughout.

## 5. When the song isn't found

The fallback, in the order a rasika would try it:

1. **The Raga stays saved.** The Item is already logged with its Raga; closing loses nothing.
2. **Type a word of the first line.** Search reads first lines, so the opening words heard
   find a song whose title is something else.
3. **Add the Composer.** Typing the Composer's name offers the Composer row; picking it narrows
   the list, often to a few dozen titles, and a single letter reads through them.
4. **Pick the closest song,** and say so in the Note if unsure.
5. **"Use what I typed"** keeps the typed text as the title, Unresolved, matched later in Tidy.
   The Raga stays.
6. **The Note** holds anything else ("the one with the long chittaswaram").
7. **Finish it later.** The Item is in the running order with its Raga, and the Diary opens it
   again: tap the title, and the Composition sheet opens with the Raga pinned (§2, "Closing").

## 6. States and edge cases

| State | What shows |
| --- | --- |
| Raga just picked | The edit page with the sheet up, keyboard down: pin "Kalyani · Raga ✓" (highlight once) and the box "Song in Kalyani…"; nothing else |
| Raga and Composer, before typing | Both pins, in the order picked, and the box |
| Typed, narrowed | Pins, "Use what I typed", the ranked results in the filter, best by the box |
| One letter typed, narrowed | The filter's titles starting with it, in catalog order, 12 at most |
| Typed, no match | Pins, "Use what I typed", "Nothing in Kalyani matches “…”" |
| A Raga typed while narrowed | The Raga row among the songs; tapping it replaces Kalyani |
| Raga unticked | "Kalyani · Raga" with no check, the kind word in place; the Raga still saved; widened |
| Both unticked | Today's search, without the form chips if they stepped aside |
| Composer only (no Raga) | "Tyagaraja · Composer ✓"; in New Item nothing is saved yet, and no highlight plays |
| A Linked raga | Pantuvarali also finds Kamavardhini's songs, each with its own Raga in the second line |
| Reopening a Raga-only Item | Form chips, "? Don’t know", the Raga pinned and ticked, the box; no keyboard |
| Room short, typed | The pins step aside; "Use what I typed" and the best match stay |
| Keyboard down | The sheet on the screen's foot |
| Catalog not on the phone | No Raga results, so no narrowing; as today |
| A long Raga or Composer name | Wraps in its pinned row; the kind word and check on the first line |
| 200% text | Everything above the box scrolls as one (the existing rule) |

## 7. Raised, not changed

- **A count outside the filter on no match:** "Nothing in Kalyani matches “nidhi” · 3 in other
  Ragas", tappable to untick the Raga. Mistaking the Raga (Kalyani for Mohana Kalyani) is the
  likeliest reason for no match. Worth trying if rasikas get stuck there.
- **A catalog popularity signal** (how often each song is sung, from the logger's concert
  lists) could one day give a list before typing a basis. It belongs to the catalog.
- **The same title twice in one Raga** (142 pairs in the snapshot, mostly different Composers):
  the second line tells them apart; the logger's duplicates are the logger's.
- **Saving a Composer from the pin,** for a rasika who knows the Composer but finds no song.
  Today the Composer cell holds it, one tap away; this spec keeps "a Composer only narrows".
- **Tala and Form filters** stay out, on purpose.

### After the build: does plain song search get worse?

The user's check (2026-11-25): most Item searches, 80 to 90%, are a song typed by its title.
Composer rows now share that list with songs and Ragas. Once built, the user uses Item search for
ordinary songs for a while and judges whether it has become noisier or slower to pick from.

Measured on last season's 100 typed titles (`tools/golden-set/golden.json`),
at the full title and at every keystroke from two letters (1,193 searches), with Composers
ranked as Raga rows are:

| | Composer row in the 12 | Composer row as best match |
| --- | --- | --- |
| The full title | 0 of 100 | 0 of 100 |
| Every keystroke, uFuzzy's match alone | 89 (7%) | 27 (2%) |
| Every keystroke, word starts only (§2), as built | 49 (4%) | 13 (1%) |
| Today, for comparison: a Raga row | 537 (45%) | 476 (40%) |

So no finished title changes its best match, and a Composer is the best match on about 1 keystroke
in 100, mostly while the first word is half typed ("Venk", "Jaya"). Raga rows already sit in
that list on almost half of all keystrokes.

**If it annoys,** in order of cost:

1. Composer rows only once three letters of a word are typed.
2. Composer rows only once a Raga is pinned (the option not chosen in §2).
3. Composer rows never best match: ranked last among the 12, so Enter always picks a song or
   Raga.

## 8. Proposed DESIGN.md change

With the build, not before:

- "The docked search": the Raga and Composer pins in Item search, in the order picked; the
  box's words while narrowed.
- "Search states": the no-match line naming the filter.
- "Item editor (DD4)": tapping a Raga opens the edit page with the Composition sheet narrowed;
  reopening a Raga-only Item narrowed.
- The Messages table: "Nothing in Kalyani matches “…”", "Song in Kalyani…", "Song, Raga or
  Composer…".
- The Decisions Log, with a row for 2026-11-25.

## 9. The council (2026-11-25)

One round, on the first draft and its mock:

| Reviewer | Lens | Score |
| --- | --- | --- |
| Claude | The rasika in a dark hall, one thumb | 7 |
| Claude | The design system and the code | 6.5 |
| Codex | The whole | 7 |

What changed from their fixes:

- **The keyboard after a Raga pick** (code): the first draft kept the box focused across the
  move to the edit page, which the code can't do (the search unmounts after an async write, and
  a sheet focuses itself). Now the keyboard falls, and no third autofocus exception is added.
  The narrowing crosses the route in the history state.
- **The 50 ms plan** (code, Codex): the filter is crossed with the candidates after the per-word
  cache, never passed in place of them; Raga and Composer entries stay in the ranked set; the
  one-letter path is narrowed; the sizes are corrected; the test measures rendering and a pin
  change.
- **Reopening a Raga-only Item** (all three): the first draft hid the form chips whenever a pin
  showed, so a Raga-only Item could never reach RTP again. Now they step aside only after a pick
  in that opening.
- **Pins in the order picked** (Codex): the first draft fixed Raga above Composer, which moved a
  Composer pin when a Raga arrived.
- **Linked ragas** (code): a Raga narrows to its group.
- **A guard of 500ms** after the narrowed search appears (rasika).
- **The box's words** (both Claude reviewers): "Song in Kalyani…" while narrowed.
- **Screen readers** (Codex): the list is "Results in …", since Raga and Composer rows share it;
  no-match names the Composer too; focus stays on a pin activated from a screen reader.
- **The mock:** the best match is whole in frame 1, and the no-match sheet fits its content.

The council also reviewed parts the user then cut (§1, "Cut by the user"): the list before
typing ("You've heard", A to Z, the count), song rows leaving out the pins' parts, and "Not
sure" for the composition with its data change (a `titleGuess` field, Dexie version 6, a
server migration raising `min_app_version`, and an ADR). Their fixes to those parts went with
them.

## 10. Build notes (2026-11-25)

Where the build goes past the words above, open to the user's veto:

- **A Composer's spellings count once.** Their aliases mostly fold to the name itself
  ("tyagaraja tyagaraja tyagaraja tyagaraja"), and so repeated, the Composer row ranked 15th
  for "tyagaraja", under every title starting with the word. Each spelling once, it is the best
  match for "tyagaraja", "purandara", "muthuswami" and "annamacharya", as §2 says it should be.
- **The guard arms whenever the filter changes,** a pin ticked or unticked included: the list
  changes under the thumb then too.
- **The pins carry their hairline,** as What's on's picks do.
- **Where it lives:** the search and its filter in `app/src/catalog/search.ts`; the pins in
  `app/src/screens/components/ItemSearch.tsx` and `item-search-pins.ts`; the hand-off from a new
  Item to its edit page in `app/src/screens/ItemEditor.tsx`.
- **Tests:** the narrowed search in `app/tests/catalog/search.test.ts` (each keystroke as a
  fresh search, pins coming and going); the flow in `app/e2e/item-search-filter.spec.ts`; and
  `app/e2e/search-perf.spec.ts` now times a quarter of its titles narrowed to Shankarabharana,
  Annamacharya, and Kalyani with Tyagaraja: p95 26 ms over 1,343 keystrokes at 4× slowdown,
  under the 50 ms budget.
- **Not yet checked on a phone:** the keyboard falling and rising on the Maintainer's iPhone,
  and the user's check that plain song search isn't noisier (§7).

## 11. Revived for release (2026-12-22)

Held after the release and never pushed, the build was brought back at the Maintainer's word in
the router ("It is extremely rare that a ragam can become an item onto itself so it is more
likely to be a filter. Though I like the current set up, since I like to put the ragam"; and
"Start both"). Rebased onto main as it stood, 49 commits on: the Item editor's Undo for whole
things only, Android's back closing sheets, the search's stepped-aside rows that no longer
shrink, and "Did you attend?". The spec still fits; nothing in it changed.

What changed in the code:

- **One letter, narrowed, lists titles only.** Ragas come first in catalog order, so with a
  Raga pinned the best match for "e" was the Raga Edaragaula, which Enter would have picked in
  place of the pinned Raga. As §2 says, a letter now reads through the narrowed songs.
- **A first pick being written holds the results** (Codex review). On a new Item, a song tapped
  while the Raga was still saving was dropped, and a Composer pinned then wasn't carried to the
  edit page.
- **Unticking the last pin arms the guard too** (Codex review): the list changes under the
  thumb then as well.
- **The pins take the hairline under "? Don't know"** (all three council reviewers): on a
  reopened Raga-only Item the two ran together.

The council's polish pass, on the real app at 390 × 844 in both themes: 8 (the rasika's view),
8.5 (the design system), 8 (Codex). Not taken, each an app-wide rule already signed off: the
fade over the panel's top row, "Use what I typed" in 600, the room under a sheet's title, and a
pinned row's kind word sitting a check's width left of a result's. Raised for the Maintainer: an
unticked pin looks like a ticked one but for the check, as What's on's picks do.

Codex found no fault in the narrowing or its caches.

The new matcher for Item search (`search-words.md`, built 23 Dec 2026 in place of uFuzzy) sits
under the filter: the filter narrows the candidates, the matcher ranks within them.
