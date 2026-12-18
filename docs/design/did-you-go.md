# Did you go? Turning a Shortlisted concert into a Diary entry

**Status:** draft for the Maintainer, 2026-12-16. No app code has changed. Nothing is built
until the Maintainer approves it, one decision at a time. Decision 1 was approved on 17 Dec,
decision 5's button and question on 18 Dec (a tick; "Did you attend?"), decision 2 on 18 Dec
(ask at 3 h), decision 3 on 18 Dec (a day from first shown, no age limit), and decision 4 on
18 Dec (Undo for both answers), the rest of decision 5's words on 18 Dec, and decision 6 on
18 Dec (no unasked Missed for cancelled concerts). Every decision is now made; nothing is built
until the Maintainer says to build.

**Rule from the Maintainer, 18 Dec:** never infer anything from times. "We should not do an
exclusion engineering by time. If we are at one kutcheri at 1:00pm, and we go to another one
that started at the same time, I therefore don't think we should automatically infer based on
time." A rasika can attend two concerts that start at the same time. A tick on one concert
never marks, hides or skips another. The design below follows this rule (see "Several passed
concerts").

**Why now:** the server's counts on 16 Dec show 62 Events Shortlisted (`planned`), 6 Heard
(`attended`) and 33 Items in all. 13 people have ever saved anything, and 5 came back on a
second day. People pick concerts but rarely turn them into Diary entries, and the season's peak
(to 1 Jan) is ahead.

## Part 1: what happens today

### The question already exists

ADR 0010 built a "Did you go?" step on 2026-11-11 (SF-D24, SF-D39). It is the hub's **lapse
card** (`LapseCard`, `app/src/screens/HubScreen.tsx:413`; rules in `app/src/store/lapse.ts`).

- **When it shows:** once a Shortlisted concert's logging window has ended with nothing logged.
  That is four hours after its start, or the end of its day if it has no time
  (`windowEnd`, `app/src/store/logging-note.ts`).
- **Where it shows:** on the Season hub only, above Today. The header reads "Were you at any of
  these?", and the concerts are grouped by day, newest first.
- **"Yes" on a row** runs `wasThere`, which sets the Event to `attended`. Items are optional.
  **Nothing opens**, so the rasika is left on the hub with an empty Diary entry.
- **"None of these"** runs `letGo` on each concert shown, which sets it to `missed`. Then
  `settleLapsed` writes `missed` on the ones that were never shown: cancelled concerts, and
  concerts in the same slot as one the rasika heard.
- **Tapping the row itself** opens the Schedule listing's sheet, not the concert. Once the
  concert has lapsed, that sheet shows it as a plain listing with no star, and offers
  "I was there".
- **Not asked about:**
  - a concert that already holds an Item (it reads as Heard);
  - a cancelled one;
  - one starting within 30 minutes of a concert the rasika heard that day. This is the time
    inference the Maintainer ruled out on 18 Dec; the design drops it.

### How an Event changes status

| From → to | How |
| --- | --- |
| `planned → attended` | The first Item saved (`markHeard`, `store/items.ts:57`), in the Item's own transaction. Or "Yes" on the lapse card (`wasThere`). |
| `planned → missed` | "None of these" on the lapse card (`letGo`, then `settleLapsed`). |
| `missed → planned` | Shortlisting its listing again (`addFromSchedule`, `store/schedule.ts:409`). |
| `missed → attended` | A first Item, or "Yes" on the card. |

The app never changes a status on its own. Opening a screen writes nothing.

### What happens when a concert's time passes

| Time after start | Hero | Today | Hub's Shortlist line | Shortlist tab | What's on | Diary |
| --- | --- | --- | --- | --- | --- | --- |
| 1 h before to start | **Next** | row | "in N min" | shown | row, starred | no |
| 0 to 2½ h | **Now** (tap opens the concert) | — | "On now" | shown | row, starred | no |
| **2½ to 4 h** | **nothing** (falls back to the title or the next concert) | not a row, not counted | **wrongly "1 at 6:30 pm"** | shown | under "Earlier today" | no |
| after 4 h (lapsed) | nothing | nothing | nothing | **gone** | a plain listing, **no star** | no |
| after 4 h | **the lapse card** on the hub | | | | | |

References: `hubHero` (`screens/spine.ts:275`), `isShown` (`screens/timeline.ts:47`), the
hub's Shortlist line (`HubScreen.tsx:632-650`), `today-folds.ts:34`.

The concert summary (`store/concert-summary.ts`; `e2e/concert-summary.spec.ts`) shows only for
an Event that is already Heard, has Items logged on this phone, and is past its window. A
Shortlisted concert with nothing logged never gets one. The e2e test covers only a blank
Concert started from "Log a Concert".

### What a rasika does today to log a Shortlisted concert they went to

**From the lapse card (4 hours on):**

1. Tap the row (not "Yes"). The listing sheet opens, now without its star.
2. Tap "I was there". The concert opens, still Shortlisted.
3. Tap "Add Item".
4. Pick a song, or "? Don't know". The concert becomes Heard and goes into the Diary.

The other way, tapping "Yes" first, makes it Heard but leaves the rasika on the hub. They then
have to find it in the Diary (1 or 2 taps), tap "Add Item", and pick.

**Without the card:**

- In its first 2½ hours: tap the hero, then "Add Item", then pick (3 taps).
- Between 4 hours and the card being answered, from What's on: tap +, open "Earlier today", tap
  the row, tap "I was there", tap "Add Item", then pick (6 taps). An earlier day takes one more.

### Gaps that likely cost Diary entries

1. **"Yes" is a dead end.** It makes an empty Diary entry and opens nothing. The 6 Heard
   concerts may hold none of the 33 Items.
2. **A 90-minute dead zone.** From 2½ to 4 hours after the start (9:00 to 10:30 pm for a
   6:30 pm concert), the concert leaves the hero and Today, and it isn't asked about yet. This
   is the walk home, which is likely the best moment to ask.
3. **The question waits on the hub alone, after 4 hours.** Someone who opens the Diary or
   Shortlist tab never sees it. Someone who doesn't come back never sees it either.
4. **Tapping the row lands on the listing sheet, not the concert.** The star is gone, and the
   rasika needs one more tap ("I was there").
5. **A cancelled Shortlisted concert can't be logged.** Its sheet offers no "I'm here". This is
   rare, and the right answer anyway.
6. **A bug:** the hub's Shortlist line counts a concert in the dead zone as still to come
   ("1 at 6:30 pm").

### Do specs or ADRs already describe a prompt?

Yes. The specs and design notes describe it:

- `specs/001-season-logger/plan.md:296` (a "Did you go?" group on home);
- `reviews.md:1011` and `DESIGN.md:1570` (deferred to T056);
- `docs/designs/season-spine.md:145` (SF-D24, SF-D39: the lapse card replaces T056);
- ADR 0010 (the rules above);
- DESIGN.md "The question about lapsed concerts".

None of them says that "Yes" should lead into logging.

## Part 2: the draft

The mocks, the options set aside and the council's scores are on the Artifact page
"Did you go?" (https://claude.ai/artifact/JKCTChLJnr1TALatrmecc5). It took six council rounds,
each scored by two Claude reviewers and Codex:

| Round | Claude 1 | Claude 2 | Codex | Lowest | What changed |
| --- | --- | --- | --- | --- | --- |
| 1 | 8 | 7 | 8 | 7 | Options A, B and C; all three chose B with the concert page as the landing |
| 2 | 6.5 | 6.5 | 6.5 | 6.5 | The landing lost its invitation to the first song |
| 3 | 7 | 7 | 7 | 7 | "I went", "Add the first song", time order |
| 4 | 7.5 | 6.5 | 8 | 6.5 | 3 h; Undo on the Heard line; a queued question could expire unseen |
| 5 | 7.5 | 7 | 8 | 7 | The house Undo bar; the next question in place at once |
| 6 | 8 | 7 | 8.3 | 7 | "I went" filled; "Neither" its own size; nothing hidden under the bar |

The climb stopped after round 6. The lowest score held at 7 while the others rose, and the
reviewers' remaining disagreements are rules that belong to the Maintainer (decisions 2
and 3). After round 6, two fixes that all three reviewers agreed on were drawn but not
re-scored: the Undo bar reads "Missed · 2 concerts", and a one-concert question keeps "I went"
on its row.

### What it looks like

- **Where:** on the hub, in the lapse card's place. It sits under the curtain and the status
  rows, above Today, in the section pattern.
  - The header is "Did you attend?". Under it is the slot: "Today, 6:15 and 6:30 pm".
- **What it asks:** one slot at a time, newest first. Each concert on it is answered on its
  own; the slot only puts concerts at about the same time side by side.
  - Each Shortlisted concert in the slot is a Concert row, in time order, with a 48px
    **tick** at its right: a 48px round button, filled one step above the panel
    (`surface-raised`, no rose), with Tabler's check at 22px. Screen readers hear "I attended"
    and the concert's name, for example "I attended Ranjani & Gayatri". That is the lapse row
    as built today, with its "Yes" changed to the tick (decision 5).
  - The rows here show the name and "time · Sabha" only. The accompanists are left out, so
    the rows match in height and the answers line up.
  - Under the rows, an outline pill sized to its word, on the text column: **"Neither"**, or
    **"I didn't attend"** when the slot holds one concert. The tick stays on the row in both cases,
    so it never changes place from one question to the next.
- **The row itself** opens the concert's own page, not the listing sheet (gap 4). It writes
  nothing.
- **After the tick:** the concert's page opens, which is the landing. It shows:
  - under the date, a line "Heard · in your Diary";
  - the house Undo bar ("Deleting", DESIGN.md), above the bottom action, for 5 s;
  - Items first, empty: its label and "None yet", with no panel (foundations);
  - then Stage, filled from the Schedule;
  - the bottom button, which reads **"Add the first song"** until there is an Item, and
    "Add Item" after that.
- **After "Neither":** the next waiting question cross-fades into its place at once
  (`motion-state`, 150 ms), and the house Undo bar reads "Missed · 2 concerts" for 5 s.
  - The block keeps its height through the fade, and a tap during it is ignored. A reviewer
    feared that a second tap would land on the new question.

### When

- **Asked from 3 hours after the slot's last start.** At the same moment, the hero stops
  showing the concert as Now: `UNDER_WAY_MS` goes from 2½ h to 3 h. The concert goes from Now
  straight to the question, with no dead zone (gap 2). It leaves the Shortlist tab and line
  then too, which fixes gap 6.
  - A 6:30 pm concert is asked about at 9:30 pm.
  - One with no start time is asked about from the end of its day, as today.
  - Logging is unaffected. A concert being logged stays the hero, and its 4-hour logging
    window and the concert summary don't change.
- **Asked for one day from the first time it is shown.** Then it leaves the hub quietly, and
  nothing is written. It stays `planned` and hidden, and can still be logged from What's on
  ("I was there").
  - The time it was first shown is a note kept on this phone only, like "Later" on the update
    row. It is never synced and never a status. Counting from the concert's date instead let a
    queued question expire before anyone saw it (round 4).
  - Several are asked newest first, one at a time.
  - No age limit (decision 3, 18 Dec). One reviewer wanted one (about 48 h after the
    concert), but it would ask nothing of someone who comes back after a weekend.
- **This needs an amendment to ADR 0010.** The lapse moves from the window's end to the end of
  Now, for showing and asking only. `windowEnd` stays the logging window. The same amendment
  drops ADR 0010's "starts within 30 minutes of an Attended Event … is not asked about and not
  shown", and DESIGN.md's matching line under the lapse card.

### What each answer writes

| Answer | Writes | Then |
| --- | --- | --- |
| **The tick** on a concert | That Event to `attended`, through `wasThere`, as "Yes" does today. | Opens its page, with the Undo bar for 5 s. |
| Undo of the tick | `attended → planned`, only while the Event holds no Item | Back to the hub, with the slot's question as it was. |
| **"Neither"**, **"None of these"** or **"I didn't attend"** | Each concert still on the card to `missed`, through `letGo`. One already ticked is untouched. | An Undo bar for 5 s. |
| Undo of "Neither" | `missed → planned` for those concerts | The question comes back. |
| **Nothing** | Nothing. | The question stays for a day from when it was first shown, then leaves the hub. Nothing is written. |

The answer for one slot never touches another slot or another day. Today's "None of these"
answered for every day at once, which every reviewer marked severity 3 in round 1.

**Both Undos are a new kind:** an Undo of a status, where today's Undo is only for a whole
thing (the Maintainer, 2026-11-25). Approved on 18 Dec (decision 4). They are offered because a wrong tap would otherwise hide a
concert or fill the Diary, and nothing else on screen takes it back.

**As built (18 Dec), after Codex's review of the store and Undo:**

- An Undo puts back only a concert exactly as the answer left it. One changed since in any way
  (edited, answered again, deleted, or pulled from another phone) is left alone, and the rest
  of the answer is still put back.
- An answer's receipt goes when its bar does: replaced by the next answer's bar, or dismissed.
- Each concert is asked for a day from when it was first shown, so one new to a slot whose day
  is over is asked on its own. The note of when it was first shown stays while the concert is
  still unanswered, however old.
- A new question takes no tap for its first 300 ms, so the second tap of a double tap never
  answers the next question.
- The tick opens the page as the landing ("Heard · in your Diary", "Add the first song") only
  when it came from the tick. Any other concert with nothing logged keeps its usual page.

### Several passed concerts

- **The same slot** (starting within 30 minutes of each other): one card, with each concert
  answered on its own. The rasika may have attended more than one (the Maintainer, 18 Dec).
  - The tick marks only its own concert Heard and opens it. Back on the Season screen, the card
    still asks about the rest of the slot, and its slot line lists only their times.
  - The answer under the rows covers only the concerts still on the card: "Neither" for two,
    "None of these" for three or more, and "I didn't attend" for the last one.
  - Nothing is ever inferred from times: no concert is marked, hidden or skipped because
    another one at the same time was heard. Today's `sameSlot` rule in `lapseVerdict` goes,
    so `lapsedToAsk` asks about every lapsed concert that isn't Heard or cancelled.
  - `sameSlot` stays only to put concerts side by side, here and in the Shortlist's slot
    lines, and for the hero's choice before a concert starts. Neither changes a status.
- **Several slots or days:** one question at a time, newest first, each for a day from when it
  was first shown.

### Cancelled by the Schedule

- **Not asked about**, as today (`lapseVerdict`). Before its time it shows as "Cancelled" on
  the Shortlist.
- **If the cancellation arrives after the rasika answered**, nothing changes. The Schedule never
  touches an `attended` or `missed` Event.
- **Same-slot writes go (the Maintainer's rule, 18 Dec):** today every "None of these" tap
  also writes `missed` on every hidden concert in the slot of one the rasika heard. That
  inference is removed; those concerts are asked about like any other.
- **Approved change (decision 6, 18 Dec):** stop the remaining unasked write. Today "None of these"
  also writes `missed` on every hidden cancelled concert. From now on those stay
  `planned` and hidden. Nothing is lost and nothing is shown, and no status changes without
  the rasika's tap on that concert's own question.

### Offline and other phones

- Everything is read from the phone's own rows and clock. Every answer and Undo is an ordinary
  local save with an outbox entry, so no network is needed.
- Opening the hub writes nothing, and that includes the question leaving it after a day
  (ADR 0010, unchanged). A clock jump can show a question early or late, but cannot answer one.
- **Answered on another phone:** the question goes at the next pull. The tick wins over a
  `missed` set elsewhere (`wasThere`, unchanged).
- **A phone that is not the writer (ADR 0003):** the save is kept locally, as every save there
  is.

### Phones

- **360 wide (Android):**
  - The row's text column is about 240 px: 360, less the two 24px text edges, less the 64px
    button and its 8px gap (`controlWidth`, as the lapse row has it).
  - Names wrap and are never cut. With no accompanist line, the rows are 68px, or 92px for a
    name on two lines.
  - The landing fits on one screen above the 56px button. A longer Stage scrolls clear of it,
    since the page fades out over 24px above it.
- **390 (iPhone):** the same layout, with fewer wraps.
- **Both:** the curtain keeps Next, the question sits above the fold, and Today's or Tomorrow's
  first rows stay in view under it.

### Decisions for the Maintainer, one at a time

1. **B:** one question per slot, on the hub, landing on the concert's own page. The
   alternatives were A (today's card, with a "Yes" that opens logging) and C (the curtain
   asks). **Approved, 17 Dec.** The Maintainer, through the router: "Yes, design B".
2. **When:** 3 h after the start (the council's choice), or 4 h as today.
   **Approved, 18 Dec: 3 h.** The Maintainer, through the router: "A". The concert stays as
   Now until 3 h, then the question takes its place. ADR 0010 is to be amended; the 4-hour
   logging window is unchanged.
3. **How long:** one day from when a question is first shown, as drawn, or with an age limit
   of about 48 h after the concert as well. The council split on this. Today's rule is until
   answered.
   **Approved, 18 Dec: one day from first shown, no age limit.** The Maintainer, through the
   router: "A". Unanswered, older questions follow one a day, newest first.
4. **Undo for an answer:** a new kind of Undo, for a status.
   **Approved, 18 Dec: Undo for both answers.** The Maintainer, through the router: "A". The
   tick's Undo works only while the concert has no Item. DESIGN.md's "Undo only for whole
   things" line gains this case, beside the listing fill.
5. **Words:** "Did you go?", "I went", "Neither" / "I didn't go", "Add the first song",
   "Heard · in your Diary", "Missed · 2 concerts".
   - **The Maintainer, 17 Dec, through the router:** "Just that the words "I went" has
     unwanted connotations". Design B stands; the button's words change. Asked ahead of
     decision 2. Pill widths at 15px in the house font (text plus 32px padding):
     | Words | Pill |
     | --- | --- |
     | "I went" (as drawn) | 71px |
     | "I was there" | 102px |
     | "Heard it" | 84px |
     | "Attended" | 90px |
     | "Yes" | 53px |
     | "I wasn't there" (on its own line, under the rows) | 119px |
     | "Missed it" | 87px |
   - **Recommended:** "I was there", the words the app already uses for the same act on What's
     on (`wasThere`). The question becomes "Were you there?". "Neither" stays for two
     concerts, and "I wasn't there" replaces "I didn't go" for one. At 360 the name column
     narrows from about 240px to about 209px, so more names take two lines (92px rows).
     Nothing else in the layout moves.
   - **Decided, 18 Dec.** After seeing the frames on the design page, the Maintainer, through
     the router: "Yes the did you go B looks good, but did you go again comes with weird
     connotitions. Did you atttend maybe?"
     - The button is **a tick**: 48px round, no word. Its screen-reader name is "I attended"
       and the concert's name, matching the question. It needs an exception to DESIGN.md's
       rule that icons sit next to a word, as the mridangam mark has (FB-27).
     - The question is **"Did you attend?"**.
     - No rasika-facing text uses "go". "Did you go?" stays only as this design's working
       name.
     - The one-concert partner is **"I didn't attend"**, as drawn. "No" is drawn beside it
       as an alternative; still open.
     - "Neither" stays for two concerts. The landing's "Heard · in your Diary" and the bar's
       "Missed · 2 concerts" don't change.
   - **The rest, sent to the router on 18 Dec as one set** (frames on the design page):
     - two concerts: "Neither"; three or more in one slot (rare): "None of these";
     - one concert: "I didn't attend" (recommended) or "No";
     - the slot line: "Today, 6:15 and 6:30 pm", "Tue 15 Dec, 4:00 pm", never "Yesterday";
     - the landing: "Heard · in your Diary", Items "None yet", "Add the first song";
     - the bars: "Heard · Ranjani & Gayatri", "Missed · 2 concerts", and for one concert
       "Missed · Sikkil Gurucharan";
     - for screen readers: the tick "I attended Ranjani & Gayatri"; the bars "Heard: Ranjani &
       Gayatri. Undo available." and "Missed: 2 concerts. Undo available."
   - **Approved, 18 Dec, with "I didn't attend".** The Maintainer, through the router: "Yes
     sounds good." They added that the feature could be annoying, and asked that nothing be
     done about that.
6. **`settleLapsed`'s unasked writes for cancelled concerts:** stop them (recommended), or keep
   them. The same-slot writes go anyway, under the 18 Dec rule.
   **Approved, 18 Dec: stop them.** The Maintainer, through the router: "A". A cancelled
   concert is never marked Missed without the rasika's own tap; it stays Shortlisted and
   hidden.

### Rejected and parked

- **Rejected:**
  - "Later" (Codex, round 1): doing nothing already defers the question, and a stored "later"
    is a write nobody asked for.
  - Landing 2, straight into the song search: all three found the keyboard too much for the
    walk home.
  - C: the curtain guesses one concert of a clash and hides Next.
  - "Yesterday": the hub never says it (the hub spec's decision 2).
  - A "From Schedule" line on Stage: copy growth.
- **Rejected, against a house rule:**
  - A longer Undo window: Undo lasts 5 s (`undo-window`).
  - 16px corners on the row buttons: the app's row controls are pills.
  - "Add artist": Artist is a glossary term.
  - A panel for empty Items: an empty section has no panel.
- **Parked:**
  - Making the empty Items section itself the "Add the first song" action (Codex, round 3).
  - Codex wants the empty Items line "Start with the first song you remember." back; the
    Claude reviewers found it repeated the button.
  - Saying "Are you at one of these?" while a concert may still be on (one reviewer).
  - A lasting way to change Heard after the Undo has gone, such as a tappable status line
    (two reviewers). `attended → planned` is in the rules, but no screen uses it.

### Out of scope, noted

- **Someone who doesn't come back never sees the question.** Only a notification could reach
  them. That needs Web Push (on an iPhone, only for an installed app) and a design of its own.
- **The counts:** how many of the 62 Shortlisted concerts are dated before 16 Dec, and how many
  are `missed`, would show how much of the gap is the question's and how much is concerts yet
  to come. The server can answer that, with no client analytics.
