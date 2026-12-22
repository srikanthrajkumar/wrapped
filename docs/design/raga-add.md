# Adding Ragas to a Manodharma part

A follow-up to [item-editor.md](item-editor.md) §4 (decision 3, Manodharma) and ADR 0012. One
decision.

**Status:** decided 21 Dec 2026: **A**. The Maintainer, through the router: "Yes, A looks good",
then "A" to build it. Built on branch `claude/raga-add-design-bd3f57`; B and the design-only
switch that drew both options in one build are gone. The shots below were taken with the
hill-climb rig at 390×844 and 393×852, light and dark, with the hill-climb seed: "Vatapi"
(Hamsadhvani) with Alapana and Tanam on, and the seed's RTP. Today beside A and B, step by step,
is on the Artifact page "Adding Ragas to a Manodharma part":
https://claude.ai/artifact/UGDRCDRxdb8itejf4bL5Gx

## The complaint

The Maintainer, 2026-12-20: "Very hard to add new ragas to an allapanai, tanam etc. Feels very
inobvious. The first discovery of the many ragas options needs a click, and I'm honestly fine
with that. It's adding a new ragam that doesn't feel very good."

The one tap that turns a part on stays. What changes is how a second, third or fourth Raga is
added once it is on. The Item's own Raga field, "Hamsadhvani +", is the one the Maintainer finds
obvious.

## Today, measured (main fc2608c)

Shots `today/ra-*`. Adding Kanada to a following Alapana takes: tap the row, tap "+ Another
Raga", tap the box, type, pick. The sheet then closes; a third Raga repeats all five.

1. **The sheet is built for changing.** Its box says "Change Raga…"; "+ Another Raga" is sub,
   muted, under "?" and "Not sure", the quietest control on the sheet. §4 set it so on
   2026-11-19 ("Changing comes before adding"); the complaint reverses that weighting.
2. **"+ Another Raga" barely changes anything.** It disappears and the placeholder becomes "Add
   Raga…". No slot appears for the new Raga. With two Ragas, "?" shows pressed while adding,
   since the blank being added is drawn as Unknown.
3. **One Raga per trip.** A pick closes the sheet (`DetailInput.choose`).
4. **The row hides what it holds.** While following, the row shows no Raga (the silent default,
   with its one-time hint), and never shows a "+", unlike the Item's Raga field.
5. **With two Ragas the sheet is heavy:** the Ragas line, Earlier / Later / Remove, "?" / "Not
   sure", "+ Another Raga", "Use the Item's Raga only" and the box: seven kinds of control.

## Option A: the row reads like the Item's Raga field

Shots `opt-a/ra-*`.

- **The row.** A part that is on shows its Ragas on a second line, each a 48px value target
  (faint underline), then the muted "+". While it follows, the Item's Raga shows muted: the
  default is shown, not hidden, so the one-time hint is no longer needed. Its own Ragas are in
  ink. The check stays the row's on/off control. A row that is on is 70px (today 48 following, 68
  with its own Ragas); two parts on make the page 44px taller than today.
- **"+" adds.** It opens a search for the next Raga, the box focused so the keyboard rises at
  once (the tap's only meaning is "type a name"). Under the title, the Ragas so far and the slot
  being filled, dashed: "Hamsadhvani, Kanada, **Raga 3**". "?" adds a Raga not named; "Not sure"
  is hidden (nothing to mark yet).
- **It stays open.** A pick fills the slot, the next dashed slot appears, the box clears and
  keeps focus, so the keyboard stays up. ✕, a swipe or back closes it. A four-Raga ragamalika is
  "+", then type and pick four times.
- **A Raga on the row changes it.** Its own sheet, as the Item's Raga has: title "Alapana · Raga
  2", Earlier / Later / Remove, "?" / "Not sure", the box "Change Kanada…". The Item's live slot
  alone says more: "Item's Raga: Hamsadhvani".
- **The row's name** is not a target: the Ragas, the "+" and the check are. Measured at 390px:
  each 48px tall, the "+" 48×48, the check 118px right of it. Remove on the last own
  Raga returns the part to following.
- **Gone:** the part's selection line, "+ Another Raga", the one-time hint, and "Use the Item's
  Raga only" (Remove does it a Raga at a time; a part rarely holds more than two of its own
  outside an RTP).
- **RTP:** unchanged in kind, since every part there already shows its Raga line; each gains its
  "+".

## Option B: the part's sheet opens on a new slot

Shots `opt-b/ra-*`.

- **The row** stays as today: silent while following, the hint once, the Ragas in ink once it
  has its own, the whole row one target.
- **The sheet opens adding.** Under the title, the Ragas then a dashed new slot, selected:
  "Hamsadhvani (Item's), **Raga 2**". The box reads "Add a Raga…". Nothing else: no move line,
  no "Use the Item's Raga only", no "Not sure".
- **It stays open.** A pick fills the slot, a new dashed slot follows, selected.
- **A listed Raga selects it** to change, move or remove, as today, with "Use the Item's Raga
  only" under the chips; the dashed slot goes back to adding.
- **The keyboard** rises only when the box is tapped, as every sheet but the Item's search: the
  row's tap might be to change, not add.

## What both share

- The data model is unchanged (ADR 0012): a part's list, empty while it follows, `null` for the
  Item's live slot.
- A pick no longer closes the sheet while adding (`DetailInput` `keepOpen`); "?" is never
  pressed while adding (`blank`).
- Screen readers: adding announces "Kanada added, Raga 2 of 2".

## Weighed

| | Today | A | B |
| --- | --- | --- | --- |
| Taps to add 1 Raga to a following part | 5 | 3 (+, type, pick) | 4 (row, box, type, pick) |
| Each further Raga | 5 | type, pick | type, pick |
| The way to add, before the first tap | hidden | "+" on the row, as the Item's field | hidden (one tap) |
| Row height, a part on and following | 48 | 70 | 48 |
| One-time hint | needed | not needed | needed |
| Like the Item's Raga field | no | yes | no |

## The council

Run as `docs/feedback/ui-hill-climb.md` asks: two Claude reviewers and Codex
(`codex exec -s read-only`), each fresh every round, shown both options beside today's, told
neither a target nor what changed.

**Round 1** (overall): A 8 / 8 / 8, B 7 / 6 / 6. All three picked A: "it repeats the familiar
'Raga +' interaction exactly where the extra Raga belongs" (Codex); B "leaves the row silent, so
adding a Raga stays hidden behind a tap on the row".

Built after round 1:

- "Not sure" is hidden while adding, not dimmed (two reviewers: "reads as broken in a dim hall").
- A's one-Raga sheet drops "Now: Kanada", which repeated "Change Kanada…" (two reviewers).
- B's line has a comma before the dashed slot, as between Ragas (two reviewers).
- A's add sheet shows the Item's Raga muted while the part follows, as its row does (Codex asked
  for "(Item's)" back; a Claude reviewer called "(Item's)" extra copy; the row's rule settles it
  with no words).
- The rig no longer scrolls the editor, so every option's frame starts at the top bar (two
  reviewers thought A had lost it; it was the capture's scroll).

Measured, not built:

- A's row targets (all three feared mis-taps): each Raga and the "+" is 48px tall, the "+"
  48×48, the check 118px to its right. The "+" overlaps the last Raga's box by 6px, exactly as on
  the Item's own Raga field, which the Maintainer finds obvious.

Rejected:

- "Make following and own Ragas differ more on A's row" (two reviewers, from one misreading:
  both thought the Alapana's "Hamsadhvani, Kanada" was muted; it is in ink). Muted for a part
  that follows is the RTP rule already signed off.
- "The first search result is clipped" (Codex): the results show only rows that fit whole, by
  design; the taller sheet header leaves room for one fewer.

Parked for the Maintainer (they are the decision itself):

- B opens adding even when the rasika came to change a Raga (all three): with two Ragas, the row
  opens on "Raga 3", and changing Kanada is a tap on it first. Fixing it the way reviewers
  suggest (select the last Raga, or put a "+" on the row) turns B into today's sheet or into A.
- B's row says nothing about adding (two reviewers). Showing the Raga with a "+" on it is A.

**Round 2** (fresh reviewers): A 8 / 8 / 8, B 7 / 6 / 6. All three again picked A. Codex: "B
improves consecutive additions equally well, but its silent following rows still conceal the
capability, and reopening an existing part defaults to adding instead of editing."

Built after round 2:

- A's Raga line sits 14px higher, under the name as today's second line does: the row is 70px,
  not 76 (two reviewers: the taller rows push the Layavinyasam under Next Item / Done).

Rejected in round 2:

- "A's own Ragas have no underline, and Hamsadhvani is dimmer than Kanada" (two reviewers): at
  full size both are in ink with the faint value underline; the council sheets are downscaled.
- "Give the '+' a 48px box" (all three, again): it has one; measured above.
- "Put '?' on the slot line, not alone above the box" (two reviewers): the chips are pinned above
  the keyboard on every Detail input (DESIGN.md "Detail input"); moving one for this sheet only
  breaks the pattern. Logged for the build's own polish.
- "Title the one-Raga sheet 'Alapana · Kanada'" (Codex): the box already names it, and the
  Item's own sheet is titled by place ("Raga 2").
- "Make Enter on an empty box close the sheet" (one reviewer, confidence 1): logged for the build.

Not run: a third round after the row's 6px. The stop rule (9+ twice) was not reached; the
build's own hill-climb continues it once an option is chosen.

### The build's council

Three rounds on the built A, the same council fresh each round, shown the editor before this
change beside the build where a view existed before, and full-size crops of the rows from round 2.

| Round | Codex | Claude 1 | Claude 2 |
| --- | --- | --- | --- |
| 1 | 8.5 | 7.5 | 7 |
| 2 | 8 | 7.5 | 8 |
| 3 | 8.3 | 8 | 8 |

Built:

- Round 1: the add sheet's line is a line of text, not 48px, so "?" sits 24px higher and the sheet
  is 24px shorter (two reviewers: "the '?' chip sits alone"; measured: the line was `min-h-12`
  with no target on it).
- Round 2: the Item's Raga, live, stays muted inside a list of its own (all three: "the live Item
  Raga loses its inherited appearance"). Every part sheet shows the part's line under its title,
  the Raga it acts on marked, in place of "Alapana · Raga 2" and "Item’s Raga: …" (all three,
  two rounds running: "the sheet never names Kanada"). The Raga line grows in again as a part
  turns on (one reviewer, and the house rule the first build had dropped: rows grow over
  `motion-grow`).
- Round 3: a marked live slot keeps its regular weight, so it still reads as following (two:
  "Kharaharapriya is muted on the row but bold in the sheet").

Rejected, with the measurement or the rule:

- Own Ragas "the same grey" as a followed one (two, round 1): at full size they are in ink; the
  sheets were scaled down. Round 2 added full-size crops.
- The row's targets "under 48px" (two, every round): each Raga and the "+" are 48px tall, the "+"
  48×48 (measured, as in the design rounds).
- The gap after a comma (one per round): the Item's Raga line spaces them the same (`w-2`).
- Titling a Raga's sheet by its name (Codex, rounds 1 and 2): the line under the title names it.
- "Not sure" back beside "?" while adding, or "?" on the line (two, round 3): the design rounds
  hid "Not sure" because dimmed it "reads as broken", and moving "?" breaks the Detail input
  pattern. The lone "?" stays.

Out of scope, parked:

- The search list's top fade hiding its first result (all three, rounds 1 to 3): the docked
  search, shared by every sheet.
- The Layavinyasam under the bottom bar's fade at the page's first scroll (Codex, every round):
  the taller rows push it down; the page scrolls it clear.
- The faint underline under a muted value in light (two, round 3): the value underline is the
  app's, for the contrast pass already logged in DESIGN.md.

Stopped after round 3: the scores held at 8 for three rounds and what was left is rejected or
out of scope, short of the 9-twice stop rule.

## Decision: A

Chosen by the Maintainer on 21 Dec 2026 ("Yes, A looks good"), as recommended. The case, as
it was put:

- It is the field the Maintainer already finds obvious, "Hamsadhvani +", on every part that is
  on. The way to add is on the screen before the first tap, which no sheet can give.
- Adding is three taps for one Raga and two for each one after; today it is five every time.
- It is lighter: one sheet per Raga, no selection line, no one-time hint. Changing a Raga is a
  tap on that Raga, as at the top of the editor.
- Its cost: a part that is on and following is 70px, not 48, and shows the Item's Raga muted.
  §4's "silent default" goes; in an RTP that is already how it looks.

B keeps today's quiet rows and fixes the round trip, but changing a Raga lands on "Raga 3"
first, and nothing on the row says a Raga can be added.

## What the build changed

- `ManodharmaRows`: a part that is on is drawn as above, its Ragas and "+" opening `PartSheet`
  at a slot or at 'add'. `PartSheet` is the add sheet and the one-Raga sheet. The hint, its
  stored mark, `partRagasText`, and the sheet's "+ Another Raga" and "Use the Item's Raga only"
  are gone. B's sheet and its dashed slot on `PickLine` were never kept.
- `DetailInput` gains `keepOpen` (a pick clears and refocuses the box instead of closing),
  `blank` ("?" not pressed, no "Not sure") and `focusBox` (the keyboard rises as it opens).
- item-editor.md §4, DESIGN.md "Item editor (DD4)" and row.md say it as built.
- Tests: `e2e/manodharma-ragas.spec.ts` (several Ragas on one trip, each stored as picked and
  holding after a reload; Remove back to following; changing a followed Raga), on the phone and
  Android projects. `item-removals.spec.ts` opens Tanam's Raga from its row.
- The rig's `ra-*` views shoot the flow; `item-hint` went with the hint.
- No data change: ADR 0012 stands, and the store is as it was. Every save is still the part's
  whole list through `setImprovised`, cut back to following by `settlePartRagas`, and every
  removal still goes through `removePartRagas` with the value seen in its place.
