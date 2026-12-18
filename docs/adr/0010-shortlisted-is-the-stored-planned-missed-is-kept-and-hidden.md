---
status: accepted
---

# Shortlisted is the stored `planned`; Missed is kept and no longer shown

The Season spine ([docs/designs/season-spine.md](../designs/season-spine.md), Part 1) folds
Planned into one stage before logging, named **Shortlist** by the Maintainer on 2026-11-11
("Interested" in the design). A concert is Listed, then Shortlisted, then Heard. The design left
to this ADR whether the stored word changes, what stored Missed Events become, and what that
means for the schema and sync.

**Decision.** An Event's `status` keeps its three stored values, `planned`, `attended` and
`missed`. Only their meaning on screen changes: `planned` reads **Shortlisted**, `attended` is
**Heard**, and `missed` is kept but shown and counted nowhere. No stored Event is rewritten, on
the phone or the server. Decided by the builder on 2026-11-11, as the design asked of this ADR;
the Maintainer accepts or reverses it with the pull request that carries it.

## Why the stored word stays

Renaming `planned` to `shortlisted` would change no pixel and would rewrite a rasika's records
in every place they are kept:

- on the phone: `events`, and every copy of an Event row waiting or held in `outbox`,
  `attention`, `serverSeqs.held` and the deletion receipts;
- on the server: `data ->> 'status'` in `private.events`, either by a migration behind every
  phone's `serverSeqs` (so the next push of such an Event conflicts) or by one op per Event from
  a phone that may not be the writing device (ADR 0003);
- in every Export already handed over, which a later import must still read, so both spellings
  would be accepted for good.

It would also need the store's schema version bumped and `min_app_version` raised, so that a
0.2.0 build, whose rules refuse an unknown status, never meets the new word. All of that is
risk on the paths where a failure loses data (constitution II), for a word no rasika sees.

Kept, every Event stored as Planned is Shortlisted with the same id and source by being read:
on upgrade, through sync and after a restore (SF-D21), with nothing to migrate and nothing that
can half-finish.

**The cost** is that the code says `planned` where the screen says Shortlisted. It is held in
one place: GLOSSARY.md and the comment on `EventStatus` (`app/src/model/records.ts`) say so, and
the screens take their words from `MESSAGES`.

## What changes in the rules

- **`planned → attended`** no longer has a button ("Start logging" goes). It happens:
  - when the first Item is saved, inside that Item's own transaction, so an Event with an Item
    is never left Shortlisted (a Missed one that gains an Item becomes Heard the same way);
  - when the rasika says they were there on the lapse card (Items optional).
  Either marks the Event `touched` and clears a pending "schedule changed" hint, as today.
- **The listing's second button** (wording to be approved, "I'm here" in the design)
  Shortlists the concert if it isn't yet, through the same add, and opens the Event ready for
  its first Item; the status waits for that Item. So nothing is ever Heard that holds nothing,
  and the Diary and the Wrapped count only concerts with a log or the rasika's own word.
  - **Left with nothing logged, it stays Shortlisted**: a star the rasika can take off. The
    design asked for it to be taken back as an untouched Concert from the + is (R2-19). That
    take-back (`screens/new-concert.ts`, `discardUntouched`) is proven only for a bare Concert,
    with no Sabha, Stage or Schedule entry; widening it would delete, unasked, an Event that
    carries billed Artists. When unsure the app keeps, so it is left for the Maintainer to ask
    for.
- **Shortlist toggled off** deletes the Event as a tombstone that syncs, with Undo (SF-D22),
  through its own action (`removeShortlisted`): only while the Event is still `planned` and
  holds no Item, checked inside the delete's transaction. A sheet left open while the concert
  was logged elsewhere deletes nothing: taking a star off never deletes a log.
- **Lapse** (SF-D24, SF-D39; amended 2026-12-18, below). A `planned` Event has lapsed three
  hours after its start, when it stops being Now, or at the end of its day when it has no start
  time (`store/lapse.ts` `lapsesAt`). Its logging window still runs to four hours
  (`store/logging-note.ts`). A lapsed one is shown only on "Did you attend?".
  - Ticked there, it becomes `attended` (`answerAttended`): the rasika's word, which also wins
    over a `missed` set meanwhile. Nothing else is touched.
  - Let go when the rasika answers "Neither" (or "I didn't attend", "None of these"), each
    concert still on the card becomes `missed` (`answerMissed`).
  - One whose Schedule entry is cancelled is not asked about and not shown, and stays `planned`.
  - Nothing is inferred from times: a concert starting at the same time as one the rasika heard
    is asked about like any other.
  - One that holds a live Item reads as Heard, never as lapsed or Missed, however it came to
    hold one.
- **The app never changes a status by itself.** Every write above is the rasika's own answer.
  Opening the hub writes nothing, so a phone that is not the writer (ADR 0003), one whose
  clock has jumped, or one still waiting on a pull never queues an edit of its own making.
  What nobody was asked about (a cancelled one) is hidden by the same rule on every phone, read
  from the rows as they are, and stays `planned` in storage for good (amended 2026-12-18: it was
  written `missed` when the rasika let a card go). (The first draft settled
  these as the hub opened; Codex's review of the data change, 2026-11-11, showed that an
  unasked write can hold back a newer server row, and cannot be taken back after a clock
  jump.) The first time a phone runs this, every Event that lapsed before is asked about once,
  newest day first.
- **A log is never hidden.** An Event that holds a live Item is shown as Heard on every
  screen whatever its stored status (`isHeard`, `screens/timeline.ts`): a build before this
  ADR, or a pull, can leave an Item on a `planned` or `missed` Event. Its status becomes
  `attended` the next time the rasika adds an Item to it, brings one back by Undo, or answers a
  lapse card. Until then only the Wrapped's count, which reads `attended` (FR-026), can differ.
- **`missed`** (SF-D38). Events stored as Missed stay exactly as they are and are shown and
  counted nowhere: not on Season, What's on, the Shortlist, the Diary or the hero, and never as
  Now. They stay in Export, sync and restore. One Event still holds its Schedule entry, so the
  entry reads as a plain listing again and its sheet acts on that Event: either button makes
  it Shortlisted again (`missed → planned`, as the rules already allowed), and a first Item
  then makes it Heard. No new transition is needed.
- **Unchanged:** only `attended` counts in the Wrapped (FR-026); the
  Schedule updates only a `planned` Event, and only a `planned` one carries the "schedule
  changed" hint; `attended → planned` stays in the rules, used only by the Undo of a tick on
  "Did you attend?" while the Event holds no Item (2026-12-18).

## Schema and sync consequences

- **No record changes shape and no new value is stored**, so the phone store's schema version
  stays 4 and the server's `min_app_version` stays `0.2.0` (CONTRIBUTING.md, "Deploying").
- **A 0.2.0 build on another device or in another tab** reads every row this build writes: it
  shows a Shortlisted Event as Planned with "Start logging", and still shows Missed ones. That
  is the old face on the same data, and loses nothing.
- **The server** keeps each row as sent and never reads `status`, so it needs no migration.
- The app's version becomes 0.3.0 for the new face alone.

## Considered options

- **Rename the stored value to `shortlisted`.** Rejected, for the reasons above.
- **Turn stored Missed Events into tombstones.** Rejected: it deletes the rasika's records
  (constitution II), and a restore from an older Export would bring them back.
- **Turn them into Shortlisted or Heard.** Rejected: the first brings each back as a lapse
  question, the second adds concerts the rasika did not hear to the Wrapped (FR-026).
- **A fourth status for "dropped".** Rejected: `missed` already means it, and a new stored value
  is the shape change this decision avoids.
- **Hide every lapsed Event by computing it, never writing `missed`.** Rejected: an Event the
  rasika was asked about and let go would read Shortlisted in every Export and on any other
  device for good, and would be asked about again after a restore. Their answer is a fact
  worth storing; only what nobody was asked about waits, hidden by rule, for the next answer.
- **Settle the unasked ones as the hub opens.** The first draft; rejected on Codex's review,
  for the reasons under "The app never changes a status by itself".

## Amendment, 2026-12-18: "Did you attend?"

The Maintainer approved the design in [docs/design/did-you-go.md](../design/did-you-go.md) one
decision at a time, on 17 and 18 Dec, and said "Yes, build it". It changes this ADR in four
places, all above:

- **The lapse moves to three hours** after the start (decision 2: "A"). It is when a concert
  stops reading as under way (`UNDER_WAY_MS`), so it goes from Now straight to the question.
  The four-hour logging window is unchanged.
- **Nothing is inferred from times.** In the Maintainer's words: "We should not do an exclusion
  engineering by time. If we are at one kutcheri at 1:00pm, and we go to another one that
  started at the same time, I therefore don't think we should automatically infer based on
  time." A concert in the slot of one the rasika heard is no longer hidden and written Missed;
  it is asked about. The 30-minute slot only puts concerts side by side.
- **No unasked Missed** (decision 6: "A"). A cancelled concert stays `planned` and hidden.
- **An answer has a 5-second Undo** (decision 4: "A"), through a deletion receipt of kind
  `answer`: a tick goes back to `planned` while the Event holds no Item, and "Neither" puts back
  the concerts it made `missed`. A concert answered again since is left alone.

No record changes shape and no stored value is new, so the schema version and
`min_app_version` stay as they are.
