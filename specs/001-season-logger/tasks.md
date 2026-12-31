---

description: "Task list for the Season Logger and Live Wrapped"
---

# Tasks: Season Logger and Live Wrapped

**Input**: Design documents from `specs/001-season-logger/`

**Prerequisites**: [plan.md](plan.md), [spec.md](spec.md), [research.md](research.md),
[data-model.md](data-model.md), [contracts/](contracts/), [quickstart.md](quickstart.md), and
ADRs 0001 to 0005 in `docs/adr/`.

**Tests**: test-first is not required (constitution IV). Tests are included only where the
constitution requires them, on the paths where a failure silently loses or corrupts the
season: offline capture, sync without duplicates, delete and reorder, restore, catalog
updates, export. The privacy and promotion checks from quickstart.md are included as well. They
are marked **(required)**.

**Organization**: one phase per user story. User Story 2 is split: part 1 (safe on the phone)
comes right after US1, and part 2 (server copy and restore) comes after Plan and Lecdem, ahead
of Cards and Tidy so sign-up is ready by 1 December. The server is built and tested locally and
deployed last, so it stays free until deploy (ADR 0001, eng review D12).

## Format: `[ID] [P?] [Story] Description`

- **[P]**: can run in parallel (different files, no dependency on an unfinished task)
- **[Story]**: the user story the task belongs to (US1 to US7)
- Paths follow plan.md: `app/` (the PWA, with record and sync types in `app/src/model/`), `supabase/` (server, local until deploy),
  `tools/`. Tasks marked **(logger repo)** run in `/opt/carnatic/logger`.

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: repository, tooling and the checks every change must pass (constitution,
quality gates).

- [X] T001 Create the npm workspace root with the workspace `app`, a strict `tsconfig.base.json` (`"strict": true`), and a `.gitignore` covering `node_modules`, `dist`, `.env*` and `supabase/.env` in `package.json`, `tsconfig.base.json`, `.gitignore`
- [X] T002 Scaffold the PWA with Vite, React 19 and TypeScript; add runtime dependencies `react@19`, `react-dom@19`, `wouter@3.13`, `dexie@4.4.x` (pin a version at or after 4.4.7), `dexie-react-hooks`, `@leeoniya/ufuzzy@1.0.x` in `app/package.json`, `app/vite.config.ts`, `app/index.html`, `app/src/main.tsx`
- [X] T003 [P] Create the model folder for record and sync types with a barrel `app/src/model/index.ts`. Files in `app/src/model/` import nothing from screens, the store or UI libraries, because supabase tests and tools import them too (eng review D1)
- [X] T004 [P] Configure ESLint (flat config) and Prettier for all workspaces in `eslint.config.js`, `.prettierrc`
- [X] T005 [P] Configure Vitest as a root workspace covering `app` and `tools`, with `fake-indexeddb` loaded in the app's setup file, and add `tsx` as a dev dependency for TypeScript scripts in `tools/`, in `vitest.config.ts` (Vitest 5 replaced the workspace file with `test.projects`), `app/vitest.config.ts`, `app/tests/setup.ts`
- [X] T006 [P] Configure Playwright with a phone viewport (iPhone 13) and `vite preview` as the web server in `app/playwright.config.ts`
- [X] T007 Write the size-budget check: brotli-compress every file in the first-phase precache list and fail above 2 MB, and every second-phase file and fail above a further 3 MB (constitution V, SC-009), in `tools/size-budget/check.mjs`
- [X] T008 Add the root `check` script running typecheck, lint, Vitest, Playwright and `tools/size-budget/check.mjs` in that order, as quickstart.md describes, in `package.json`. Also run `tools/size-budget/check.mjs` at the end of the app's `build` script, so every build fails when a budget is exceeded (constitution V), in `app/package.json`
- [X] T009 [P] Install the router's contingent skill `npx skills add antfu/skills@vitest -a claude-code -y --copy` after reading its SKILL.md, and record it in §2 of `docs/skills-router.md`
- [X] T010 Spike Google sign-in on the iPhone 16 (primary test phone) with the app installed to the home screen: Google's sign-in button with `supabase.auth.signInWithIdToken`, against a free throwaway Supabase project and a temporary HTTPS address. Record whether sign-in completes inside the installed app in `specs/001-season-logger/research.md` before Phase 3. If it fails, T077 uses Supabase's email one-time code instead (eng review D3). If the email code is needed: Supabase's built-in email sender is rate-limited and may send only to project members, so open sign-up would need a custom SMTP provider, and FR-021 and FR-047 (which assume a Google account and Google's name) would need a spec amendment with a name-entry step; both are decided then (outside voice 4)

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: the record types, the one storage module, the catalog and search, the offline
shell, and the design system. Every story builds on these.

**⚠️ CRITICAL**: no user story work can begin until this phase is complete. T027 is the
exception: it is deferred to the phonetic-search work and does not block Phase 3.

### Record types (shared)

- [X] T011 [P] Define the record types from data-model.md in `app/src/model/records.ts`: Event (`kind`: `concert` \| `lecdem`; `status`: `planned` \| `attended` \| `missed`; `source`: `schedule` \| `plan` \| `spot`; `cancelled`, `scheduleEntryId`, `scheduleVersionSeen`, `scheduleChanged`, `touched`, `title`, `note`, `createdAt`, `updatedAt`, `deletedAt`), Appearance (`role`: `vocal` \| `violin` \| `veena` \| `flute` \| `mridangam` \| `khanjira` \| `ghatam` \| `morsing` \| `other` \| `presenter` \| null; `colourPrimary`: Colour \| `unknown` \| null; `colourSecondary`; `billed`; `position`), Item, Artist, Sabha (`name`, `aliases`, `mergedIntoId`), Link (`ownTable`: `artist` \| `sabha` \| `event`), SharedArtist, SharedSabha (`listVersion`), ScheduleEntry, and the Colour palette (white, red, blue, orange, yellow, brown, pink, beige, green, purple, black, grey)
- [X] T012 [P] Define `DetailValue` and its validator in `app/src/model/detail-value.ts`: `state` is `catalog` \| `override` \| `unknown` \| `na` \| `unresolved`; "`DetailValue.key` is required for `catalog` and `override` and must be null otherwise"; `text` is `"?"` for `unknown` and `""` for `na`; `guess` is "Allowed with `catalog`, `override` and `unresolved`"
- [X] T013 [P] Add `newId()` returning `crypto.randomUUID()`, the one source of record and outbox ids, in `app/src/model/ids.ts` (eng review D2)
- [X] T014 [P] Define the push and pull payload types from contracts/sync-api.md (ops with `opId`, `table`, `row` and `baseSeq`, where a delete is the full row with `deletedAt` set; an `appVersion` sent with every sync request (eng review D14); responses `acked` with each record's new `seq`, `rejected` with codes `foreign_rasika`, `missing_event`, `conflict`; pull `changes`, `cursor`, `more`) in `app/src/model/sync-payloads.ts`

### The storage module (ADR 0002, ADR 0003)

- [X] T015 Create the Dexie database with the indexes in data-model.md ("events: id, status, date, sabhaId, scheduleEntryId"; "appearances: id, eventId, artistId"; "items: id, eventId, [eventId+position]"; "artists: id, name, mergedIntoId"; "sabhas: id, name, mergedIntoId"; "links: id, [ownTable+ownId]"; "sharedArtists: id, name"; "sharedSabhas: id, name"; "schedule: id, date"; "outbox: ++seq, opId, recordId"; "meta: key") in `app/src/store/db.ts`
- [X] T016 Implement the only write path in `app/src/store/mutate.ts`: `save(table, row)` and `remove(table, id)`. Each runs one Dexie read-write transaction that writes the record (a delete sets `deletedAt`, a tombstone) and an outbox entry (`opId` from `newId()`, `table`, `recordId`, `op`, `row`, `queuedAt`), then returns. Never `await fetch` inside a transaction, and never touch the network (constitution I). If the record already has an outbox entry that has never been sent, the save replaces that entry's row and keeps its place in the queue; an entry sent at least once, even if the reply was lost, is never changed, so the save adds a new entry (eng review D8). The sync loop claims a batch by setting `firstSentAt` in the same transaction that reads it and pushes exactly those rows, so a save after the claim adds a new entry (outside voice 1). Save transactions use Dexie's strict durability (`chromeTransactionDurability: 'strict'`), so a write is on disk before the save returns (FR-003, outside voice 12). `remove()` saves the full row with `deletedAt` set: a delete is an upsert (outside voice 8)
- [X] T017 Implement live-query hooks in `app/src/store/queries.ts` that hide tombstoned rows, follow `mergedIntoId` to the surviving Artist or Sabha, and resolve own Artists, Sabhas and Events through their Link (ADR 0005)
- [X] T018 [P] Request `navigator.storage.persist()` on first run and store the result and a quota estimate in `meta` (FR-023), in `app/src/store/persist.ts`
  - *Review of PR #3 (Maintainer, 2026-10-31):* also asked again on each later launch until granted, because browsers grant it more readily once the app is installed
- [X] T019 [P] **(required)** Offline-capture test in `app/tests/store/offline-capture.test.ts`: a save writes the record and its outbox entry together; a failed transaction writes neither; the data survives closing and reopening the database (a stand-in for a force-close); ten saves to one record leave one outbox entry; a save after a push whose reply was lost adds a second entry, and both reach the server (eng review D8); a save that lands between a batch claim and its acknowledgement still reaches the server (outside voice 1)

### Catalog snapshot and search (ADR 0004)

- [X] T020 **(logger repo)** Rebuild the logger's canonical tables locally from `pipeline/karnatik/extracted/`: `docker compose -f pipeline/karnatik/db/docker-compose.yml up -d`, then `bun run load.ts` and `bun run resolve.ts` with `DATABASE_URL=postgres://carnatik:carnatik@localhost:5434/carnatik`, and confirm 30,539 songs in `/opt/carnatic/logger/pipeline/karnatik/`
- [X] T021 **(logger repo)** Write the snapshot exporter producing format 1 of contracts/catalog-snapshot.md in `/opt/carnatic/logger/pipeline/karnatik/export-snapshot.ts`. It must: dictionary-encode strings; key only by natural keys (`kriti_id`, canonical raga name, composer `name_key`, tala, language, subject and form names); take `groupKey` from `raga-groups.json` and aliases from the normalize and alias maps; emit a cumulative `remap` against the previous snapshot; and name the file `catalog.<sha256>.json`
- [X] T022 [P] Create two handmade test snapshots of about 20 songs each in `app/tests/fixtures/catalog-v1.json` and `app/tests/fixtures/catalog-v2.json`. v2 must merge one raga key, retire one song, and link Pantuvarali with Kamavardhini, which are separate in v1
- [X] T023 Implement the snapshot loader in `app/src/catalog/load.ts`: read the precached `catalog.<hash>.json`, check its SHA-256 against the name, refuse a mismatched file and keep the previous version, and decode the column arrays into in-memory tables with lookup maps by key (`-1` means no value)
- [X] T024 [P] Implement the transliteration fold from §5 of docs/skills-router.md in `app/src/catalog/fold.ts`: NFD plus stripping combining marks, `aa→a`, `ee|ii→i`, `oo|uu→u`, `th→t`, `dh→d`, `bh→b`, `kh→k`, `gh→g`, `sh|ṣ|ś→s`, `zh→l`, `w→v`, collapsing doubled letters. Apply it to both index and query
- [X] T025 Implement catalog search with uFuzzy over the folded title, first line, raga names and aliases, composer names and aliases, and talas in `app/src/catalog/search.ts`. Gate or cap ranking for single-character queries (research.md)
- [X] T026 Implement text-to-catalog matching (exact folded name or Alias → key, else Unresolved with the text kept), shared by the editor and the reference import, in `app/src/catalog/match.ts`
- [ ] T027 [P] Build the golden set of about 100 variant spellings from last season's sheet plus hand-added cases, with a test asserting at least 95% return the intended entry in the top 3 (SC-010), in `tools/golden-set/golden.json` and `tools/golden-set/golden.test.ts`. The Maintainer reviews the set
  - *Drafted 2026-10-31:* 100 cases (63 sheet titles, 27 sheet raga spellings, 10 hand-added), each with `expect` left null for the Maintainer to fill in against the snapshot. The accuracy test skips until a snapshot is in `app/public/catalog/`
  - Deferred (Maintainer, 2026-10-31): finished together with phonetic search, which the Maintainer takes up later. The draft golden.json stays with its answers blank, and the accuracy test keeps skipping until then. This does not block Phase 3.

### Shell, reference data and design

- [X] T028 Configure vite-plugin-pwa with `injectManifest` in `app/vite.config.ts` and `app/src/sw.ts`:
  - phase-1 precache of the shell, catalog snapshot and reference JSON;
  - navigation fallback;
  - prompt-to-update with no silent `skipWaiting`;
  - a phase-2 cache (card renderer, fonts, xlsx writer) fetched right after install;
  - `meta.readyForOffline` set only when both phases are cached for the current catalog version (Edge Cases, "Partly downloaded app")
- [ ] T029 Write the reference seeding script in `tools/reference-seed/seed.py`, reading `docs/reference/wrapped-2024-25.xlsx` and run with `uv run --with openpyxl python -I`. It outputs:
  - `app/src/reference/shared-lists.seed.json`: the 11 Sabhas and the Artists in the sheet (FR-005);
  - `app/src/reference/composer-dates.json`: the 56 Composers from the Timelines sheet, keyed by composer `name_key` from the snapshot, with `born`, `died` and `approx`;
  - `app/src/reference/topics.json`: Subject → Topic from the Topic column;
  - `app/src/reference/forms.json`: the project-kept non-composition forms (RTP, viruttam, slokam, medley) that `form` uses when an Item has no Composition (data-model.md, Item).

  Names that don't match a catalog key are listed for the Maintainer, not guessed
  - *Partly done 2026-10-31:* shared lists and forms are written; `composer-dates.json` and `topics.json` stay empty until the snapshot exists (T021), and every composer and Topic is listed in `tools/reference-seed/unmatched.md`
  - *2026-12-26:* `composer-dates.json` is filled from published sources instead, approved by the Maintainer, and the script no longer writes it
- [ ] T030 Produce `DESIGN.md` with `/design-consultation` (pipeline step 6 in docs/skills-router.md), including the 12-colour swatch palette and phone-width layouts for Plan, Event, Item, Wrapped and Settings. Its brief includes the approved design decisions DD1 to DD7 in plan.md "Design decisions" and the deferred design findings listed there; run `/plan-design-review` again on the resulting DESIGN.md before T040 to T044
- [X] T031 Apply the mobile-native base rules in `app/src/styles/base.css`: 16px inputs, `dvh`, safe-area insets, no tap highlight, no sticky hover, and `touch-action` on controls
- [X] T032 Set up wouter routes for Plan (home), Event, Item, Tidy, Wrapped, Settings and `/admin`, opening to the home screen with no network wait, in `app/src/App.tsx` and `app/src/main.tsx`. Navigation per plan.md DD1: three bottom tabs (Season, Wrapped, Settings), Event and Item as pushed screens, tab bar hidden in the Item editor
- [ ] T033 At the end of Phase 2, on the Redmi Note 5 (where the budgets are judged) and the iPhone 16, with the app installed, measure cold start to the home screen in airplane mode and search p95 over the full catalog, and record both in `specs/001-season-logger/research.md`. If either misses its budget (1.5 s, 50 ms), decide the fix then from the numbers; T113 still re-measures before release (eng review D10)

**Checkpoint**: foundation ready. Saves are atomic and offline, the catalog loads and searches,
and the shell installs.

---

## Phase 3: User Story 1 - Log a Concert in the hall with no signal (Priority: P1) 🎯 MVP

**Goal**: create a Concert, add Appearances with Colours and Items in running order, pick
Compositions, and change any Detail in a tap, all offline, losing nothing on a force-close.

**Independent Test**: on the phone in airplane mode, log a full Concert (5 Appearances with
Colours, 8 Items, one Laya vinyasam, notes), force-close, reopen, and find every detail intact.

### Required tests for User Story 1

- [X] T034 [P] [US1] **(required)** End-to-end offline capture test (SC-001) in `app/e2e/offline-concert.spec.ts`: with `context.setOffline(true)`, log 5 Appearances with Colours, 8 Items, one Laya vinyasam and notes; close the browser context; reopen; assert every Detail
  - *Built 2026-11-01:* the screens (T040 to T044) are still being designed, so the test logs the Concert through the same store actions, bundled from `app/e2e/harness/` and injected into the installed app's page; the IndexedDB, service worker and offline state are the real browser's, and the force-close is a persistent browser profile closed and relaunched. Switch it to the screens once they exist
- [X] T035 [P] [US1] **(required)** Delete-and-reorder local test in `app/tests/store/reorder-delete.test.ts`: reordering renumbers the affected Items in one transaction with an outbox op each; deleting writes a tombstone and an op; "`position` is unique among an Event's live Items after each transaction"; both survive a reopen

### Implementation for User Story 1

- [X] T036 [P] [US1] Implement Event actions in `app/src/store/events.ts`:
  - create an Event: date defaults to today; a `spot` Event starts `attended`;
  - edit an Event: sets `touched` to true;
  - state transitions as in data-model.md: "`planned → attended` (logging it), `planned → missed` (rasika says so), `missed → planned` and `attended → planned` (undo)";
  - validation: "A Lecdem needs a `title`. A Concert's `title` is null"
  - *Built 2026-11-01:* `touched` is set only as data-model.md says (an edit, or becoming Attended), so a hand-made Planned Event starts untouched. Deleting an Event tombstones its Appearances and Items in the same transaction
- [X] T037 [P] [US1] Implement Artist, Sabha and Appearance actions in `app/src/store/people.ts`. Find own and shared entries by folded name and Alias as the rasika types; a new name creates an own Artist or Sabha (FR-005). Add Appearances with a role and Colours (FR-004), so a previously logged Artist gets a new Appearance for the same person (US1 scenario 6). Each own Artist and Sabha stores its folded name as `nameKey`, using `app/src/catalog/fold.ts` (outside voice 9)
  - *Built 2026-11-01:* the shared lists reach the phone only by pull (US2), so until sync exists `findArtists` and `findSabhas` offer own entries only on a fresh phone; seeding the phone from `shared-lists.seed.json` would be a separate decision
- [X] T038 [US1] Implement Item actions in `app/src/store/items.ts`, using `app/src/store/mutate.ts`:
  - **add**: at the end of the running order;
  - **reorder**: renumber in one transaction;
  - **delete**: a tombstone;
  - **pick a Composition**: fills `form`, `ragas`, `tala`, `composer`, `language` and `subject` as `catalog` DetailValues from the snapshot;
  - **edit a Detail**: becomes `override` when the Item has a Composition and the value differs, with no confirmation (FR-007);
  - **other values**: set Unknown, Not applicable, Guess or Unresolved, kept exactly as entered (FR-008);
  - **several Ragas**: in order (FR-009);
  - **no Composition**: an Item can have `compositionKey` null (FR-010)
  - *Built 2026-11-01:* a new Item's Details start as "?" (Unknown) and its Nadai as Not applicable, until a Composition is picked or a value set. Raga order and the Override check compare with the Composition's Raga in the same place
- [X] T039 [US1] Add the RTP and Laya vinyasam rules in `app/src/store/items.ts`:
  - an RTP has no Composition, one or more Ragas, a tala and Nadai, and a language and subject;
  - an RTP's `composer` defaults to `na`; filled in, it is whoever wrote the pallavi and counts like any Composer (FR-041);
  - `layaVinyasam` is `{ nadai, note }` on the Item it followed (FR-011)
- [X] T040 [P] [US1] Build the Detail input in `app/src/screens/components/DetailInput.tsx`: shows the value, its state and a not-sure mark; one or two taps to change it, mark "?", mark Not applicable, toggle not sure, or type freely; offers catalog search as the rasika types
  - *Built 2026-11-01:* the Detail input is a bottom sheet with the docked search scoped to the Detail and the three pinned chips; a Tala's sheet adds a second pinned row of Nadai chips, each saved on tap while the sheet stays open. Its search box does not autofocus (only the Item editor's does, DESIGN.md), so no keyboard rises for a two-tap state change. Detail results show no alias line, since the catalog's aliases include karnatik's coded spellings
- [X] T041 [P] [US1] Build the Artist and Sabha pickers in `app/src/screens/components/ArtistPicker.tsx` and `app/src/screens/components/SabhaPicker.tsx`
  - *Built 2026-11-01:* one `NamePicker` (`app/src/screens/components/NamePicker.tsx`) serves both, rather than two files. Recent names come from the latest Events and Appearances (`recentNames`), an Artist's usual Role from their Appearances (`usualRoles`). Changing a Role later, or removing an Artist, is a sheet opened from the Stage row (Role chips, Colours, Remove from Stage)
- [X] T042 [P] [US1] Build the Colour picker in `app/src/screens/components/ColourPicker.tsx`: the 12 swatches plus "?", and an optional second colour
- [X] T043 [US1] Build the Event screen in `app/src/screens/EventScreen.tsx`: date, start time, Sabha, kind, note, the Appearances list with Role and Colours, and the running order with move up, move down and delete. Layout per plan.md DD3: one-line header, Running order, Stage, fixed Add Item button, note last; Colours optional at any time, never before logging an Item
  - *Built 2026-11-01:* to DESIGN.md, which replaced DD3's one-line header with the concert as the first block. Tapping the block opens a "Concert" sheet with Sabha, date and start time; the running order is hidden until it has an Item; in "Edit order" each row also has a 48px delete (T043 asks for delete in the running order), and the Item editor's "⋯" holds "Delete Item". Stage has its own "Edit order" (`moveAppearance`). The note saves 0.8 s after typing pauses and on leaving the field
- [X] T044 [US1] Build the Item editor in `app/src/screens/ItemEditor.tsx`: Composition search, every Detail through DetailInput, the ragamalika raga list, tala with Nadai, and the Laya vinyasam section with its Nadai and note (open: the improvised Details, namely alapana, tanam, niraval and kalpana swaram, are recorded as heard, each with its own Raga when it differs from the Item's; their entry is designed here, kept out of the main logging path, per FR-051 and data-model.md Item `improvised`). Layout per plan.md DD4: one search box docked above the keyboard, fixed rows (use what I typed, ? Don't know, RTP, Viruttam/Slokam, Medley), Details grid after a pick, autosave, Done and Next Item
  - *Built 2026-11-01:* the improvised Details are a fold of four toggle chips (Alapana, Tanam, Niraval, Kalpana swaram), each, once heard, with a Raga that defaults to the Item's and opens the same Detail input. Tapping the title ("Item 8 · Kaddanuvariki") reopens the search to change the Composition. An Item started from its Raga shows that Raga as its title line. The "Viruttam / Slokam" chip starts a Viruttam; Slokam is then picked as its Form
  - *Confirmed by the Maintainer 2026-11-01:* home hides the "Lecdem" button until its screen exists (T063); the summary after a Concert reads "8 Items · 6 Ragas", then "What it added" with "First Raga: Todi" and "New Composer: Syama Sastri"; home's line to the Wrapped reads "Your Wrapped"; the "Viruttam / Slokam" chip starts a Viruttam, with Slokam picked as its Form
  - *Checked 2026-11-01* with Playwright screenshots of the whole flow (first launch, home, Event, both pickers, Colour sheet, Item search and Details, Detail input, Edit order, Undo) at 390px and 320px, 100% and 200% text, dark and light. Not yet done: VoiceOver and TalkBack passes, and the iPhone and Redmi checks (T033)
- [X] T045 [US1] Write the 2024-25 reference import in `tools/import-2024-25/import.ts`, reading the sheet with `read-excel-file` (dev dependency) and run with `tsx`. It matches every Item through `app/src/catalog/match.ts` (FR-039) and reports, out of 193, how many matched a Composition, were "?", were special forms with no Composition, or stayed Unresolved (SC-005). The sheet's Artist #1 and #2 become the first two Appearances with a blank Role, and its accompaniment columns give violin, mridangam, khanjira, ghatam and morsing. It writes `app/tests/fixtures/reference-2024-25.json` as a test fixture only, never into a rasika's log, lists or Wrapped (FR-040)
  - *Measured 2026-11-01 against snapshot 2026.11.01-1:* of 193 Items, 70 matched a Composition, 1 was "?", 10 were special forms and 112 stayed Unresolved: 42.0% resolved, against SC-005's 90%. Details and every Unresolved Item, with what search offers for it, are in `tools/import-2024-25/report.md`. Most misses are titles typed as their opening words or a spelling the fold doesn't bridge (89), and titles the catalog lists more than once with the same Raga and Composer (23); for 55 of the 112 the search top 3 holds a song in the logged Raga. Ragas and Composers with catalog near-duplicates ("Hamsadhvani" and "Hamsadvani", "Ragamalika?") never match by name. Closer matching belongs with the phonetic-search work (T027); the duplicates are the logger's. The sheet has no Concert dates (all set to 2024-12-01), and Concert 34 has Items but no row in Main
- [X] T046 [US1] Implement the catalog upgrade in `app/src/catalog/upgrade.ts`, run on the launch where the rasika accepts a new version (FR-038). In one transaction it:
  - rewrites merged keys on every Item `DetailValue` and `compositionKey`;
  - turns retired keys into `unresolved` with `text` kept;
  - leaves `state` alone;
  - queues each changed Item in the outbox;
  - separately, outside that transaction: the same remap is applied to every pulled row before it is stored, so rows restored under older keys keep their meaning (outside voice 6)
  - *Built 2026-11-01:* the transaction is `app/src/store/catalog-version.ts` (all Dexie access stays in the store) and records `catalogVersion` in `meta` with the rewritten Items, so a force-close leaves either version whole. `app/src/catalog/current.ts` opens the build's catalog after first render and runs the upgrade; `remapPulledRow` is ready for the pull (T078)
- [X] T047 [US1] **(required)** Catalog-update test using the v1 and v2 fixtures in `app/tests/catalog/upgrade.test.ts`: a merged key is rewritten; an Override keeps its state; a retired key becomes Unresolved with its text kept; a row pulled with a v1 key after v2 is installed is remapped (outside voice 6)
  - *Built 2026-11-01:* v1 gained the raga Jonpuri, which v2 retires, so a retired `DetailValue` is covered as well as the retired song c0021
- [X] T048 [P] [US1] Search latency test in `app/e2e/search-perf.spec.ts`: 4× CPU throttle via CDP, p95 from keystroke to results under 50 ms over the full snapshot (SC-007)
  - *Measured 2026-11-01 (Playwright Chromium, 4x CPU slowdown, snapshot 2026.11.01-1, 1,343 keystrokes from the golden set's spellings, on a loaded 2-core dev box):* before, p95 115 ms and 120 ms, p50 45 ms, worst 310 ms. Nearly all of it was uFuzzy's regex pass over every song's whole text (about 5 MB, half of it raga and composer names repeated by their aliases' folds), run again on every keystroke
  - *Fixed 2026-11-01:* p95 46 ms and 49 ms, p50 12-14 ms, worst 168-188 ms; under budget, with little margin on this box. Search keeps its matching and order exactly: on 11,443 keystrokes (the golden set, the 2024-25 titles, titles with their raga, typed letter by letter with backspaces), every full ranked list equals the old search's; so does every one of 14,570 keystrokes from random queries built from the catalog (three seeds: titles, first lines, raga and composer words in either order, joined spellings, one-letter typos, backspaces and pastes), none of which was used while tuning. In `app/src/catalog/search.ts`: a keystroke searches only the previous one's matches where that provably gives the same answer; a single word is first looked for in a compact text (each song's own joined spellings, and each raga, composer and tala text once), about an eighth of the haystack; a multi-word query starts from the songs matching each word, cached per word. The slowest left are a repeated word typed in order ("Bhaja Bhaja Manasa Sind", 1.7 s in Node, 1.4 s before), and ranking several hundred matches for a raga name

From the design and eng reviews of 2026-11-01 (`DESIGN.md`; [reviews.md](reviews.md), D1 to D8 of the eng review). The screens T040 to T044 are built to `DESIGN.md`.

- [X] T048a [US1] **(required)** Undo restore in `app/src/store/items.ts`, `events.ts` and `people.ts`: `restoreItem` and `restoreAppearance` re-insert at the old place and renumber in one transaction; `deleteEvent` and each remove write a receipt (ids and `deletedAt`) to `db.meta` in the same transaction, and restore checks it, consumes it and passes Items through the current catalog remap; a stale receipt restores nothing. Tests in `app/tests/store/reorder-delete.test.ts`: delete, add, Undo keeps places unique; Undo after a restart; a replayed Undo; two tabs; delete, catalog upgrade, restore; a failure part-way leaves everything unchanged (eng D1, D7)
  - *Built 2026-11-01:* receipts live in `app/src/store/receipts.ts` (`db.meta` key `receipt:<id>`); `removeItem`, `removeAppearance` and `deleteEvent` now return `{ tombstone, receipt }`. An Item receipt whose Event is itself deleted is kept, for after the Event's own Undo. Receipts are cleared when the location leaves the Event, an Event's own receipt when its Undo bar ends, and any left by a crash after a day
- [X] T048b [US1] `addItemFrom(eventId, pick)` in `app/src/store/items.ts`: one transaction for a song, a Raga, a special form, Unknown or typed text, consuming the editor's persisted draft by a stable id. Tests extend `app/tests/store/logging.test.ts`, including a restart before and after a pick (eng D3, design D12)
  - *Built 2026-11-01:* the draft is `db.meta` `itemDraft:<eventId>`, and its id becomes the Item's id, so a replayed pick returns the Item already made. A Viruttam or Slokam starts with its Tala Not applicable (sung without one); an RTP as `addRtp` does; "? Don't know" gives the title "?"
- [X] T048c [US1] The per-phone logging note and the Now selector in `app/src/store/logging-note.ts`: the note (last logging time, Done time) is written inside each logging action's transaction and never synced; `nowEvent` excludes ended Events from both paths and treats a note time in the future as now. Tests: overlapping windows, Done, logging again after Done, a catalog upgrade not making an Event Now (eng D2, design D3 and D17)
  - *Built 2026-11-01:* every Item action in `items.ts` (add, change, move, delete, restore) writes the note in its own transaction; the catalog upgrade writes Items without it. An Event with no start time is taken to be in its window all day on its date (DD2 defines the window only from a start time)
- [X] T048d [US1] **(required)** Save feedback in one framework-free module (`app/src/screens/save-feedback.ts`), tracked per record, field and edit: highlight only after a successful write; a failed edit stays "Not saved on this phone" across navigation until a retry succeeds; its Export adds the `notSaved` section (contracts/season-export.md). Unit tests against a rejecting store, including overlapping success and failure, and one Playwright test that makes IndexedDB writes fail and checks the screen and the exported file (eng D5, D6, design D15)
  - *Built 2026-11-01:* the rescue Export needed the export itself, so `app/src/store/export.ts` (T050) and its required test (T049) were built here too. `e2e/save-failure.spec.ts` makes IndexedDB `put` and `add` throw in the page
- [X] T048e [US1] First-launch readiness in `app/src/sw.ts` and `app/src/pwa.ts`: the controlling service worker reports first-phase install progress and answers a status request by checking its precache for every first-phase file of its build; `db.meta` keeps only the last answer; 15 s without progress asks again, then "The download stopped" with Try again. Tests: an interrupted install, a replacement worker, a missed message, cache removal (eng D4, D8, design D10)
  - *Built 2026-11-01:* the page side is a framework-free tracker, `app/src/readiness.ts`, driven by `app/src/pwa.ts`; the service worker posts `INSTALL_PROGRESS` from a precache plugin and answers `READY_STATUS` by matching every first-phase cache key. `db.meta` `readyToLog` holds the last answer. Unit tests in `app/tests/readiness.test.ts` cover the four cases with a stand-in worker; `app/e2e/first-launch.spec.ts` runs the real worker: progress to ready, an install interrupted by aborting one first-phase file (Playwright routes service-worker requests in Chromium) and finished by Try again, and a cleared cache found on the next launch. Readiness also tells the home's update row whether the waiting version brings a new catalog ("An updated song catalog is ready.") or only a new app ("A new version is ready.", T028's wording)
- [X] T048f [US1] One `app/src/screens/messages.ts` holding every string in `DESIGN.md`'s Messages table, with a test that each table row appears there (design D28)
- *Fixed 2026-11-02 after the `/review` of PR #5* (the Maintainer approved all items). Each nothing-lost fix has a regression test that failed on the code before it:
  - Item creation: the new-Item editor moves on whenever an Item with the draft id exists (a "Try again" included); `saveItemDraft` never writes back a consumed draft and `readItemDraft` discards one; `addItemFrom` replays only onto a live Item of the same Event. Changing an Item's pick is one transaction, `repickItem`, which clears the old Composition and the Details it filled (keeping what the rasika changed) and makes RTP work. Tests in `app/tests/store/logging.test.ts` and `app/e2e/nothing-lost.spec.ts` (A1)
  - Failed saves: each new Concert, Appearance, Artist and Sabha attempt has its own id, so retries never duplicate; moves, Start logging, Done with this Concert, Delete Event and the Nadai are tracked; a failure no field on screen shows (screens register what they show) is counted at the top of every screen: "2 changes not saved on this phone." with Try again and Export. Failed values are also copied to `localStorage` (`wrapped.notSaved`), so after a relaunch they can still be exported. Pending values are shown on the Event screen for Colours, Role and the note. The highlight restarts without remounting, so typing keeps focus. The update prompt waits while anything is unsaved. The Laya note and the Event note save on pause, blur, pagehide and hidden, and resync from the store
  - Rescue Export: `exportOrRescue` writes a file with `notSaved` and a `storeUnreadable` marker when the database can't be read (contracts/season-export.md); a file that can't be made at all says "The Export couldn't be made on this phone." with Try again
  - Undo: the offer goes only after the restore succeeded; a failed Undo keeps its bar ("Concert deleted. Not saved on this phone." with Try again), from the "⋯" menu too; Undo waits for the opened catalog; restoring a 7th Lecdem presenter is refused with the receipt kept
  - Readiness: Try again asks the worker to refetch first-phase files missing from its precache (`REPAIR`); the worker posts `INSTALL_BYTES` as bytes arrive, so one slow file is not a stall; with no service worker, first launch says "Offline logging isn't available in this browser. You can still log while you have signal." and lets the rasika in
  - Also: the Nadai takes "?", "Not sure" and free text everywhere; Linked ragas count once in the Concert summary; Role chips show the current Role; folds close once filled; 48px Sabha and title targets; the best match stands out inside sheets; the progress bar scales instead of resizing; "Edit order" sits on its heading's line; at 150% text the Item search's form chips scroll in one row; NamePicker, Detail search, Item search and home summaries do less work per keystroke or render
  - Tests added: the Appearance and Event replay and stale-Undo rows, Appearance Undo around its Event's delete and Undo, an Event receipt surviving leave-event, pruning, and a failed Undo keeping its offer (`app/tests/screens/undo.test.ts`); `app/tests/store/summary.test.ts`; `app/tests/screens/update-offer.test.ts`; readiness rows for a slow file and no worker; e2e rows for an evicted file and a browser with no service worker
  - *Checked 2026-11-02* with the same Playwright screenshot run (390px and 320px, 100% and 200% text, dark and light), plus the Artist sheet with its Role and the season-wide line
- *Fixed 2026-11-02 after the second `/review` of PR #5* (the Maintainer approved all items, and chose the wording and layout of each new message). Each data-safety fix has a test that failed on the code before it:
  - Save feedback (`app/src/screens/save-feedback.ts`): values are copied to `localStorage` one key per field (`wrapped.notSaved.v1:…`) from the moment they are typed or their write starts until it succeeds, so a force-close during a retry or the autosave's pause loses nothing; copies are checked one by one, the old single key is moved, and two tabs hear each other through `storage` events. Attempts of one intent (two taps of "Log a Concert now", one Artist added twice) are one change: a success supersedes the failed others, and Try again replays only the latest. A write refused by a rule is not offered again. Values Try again can't save get "Clear" once an Export holding them was handed over. A retry is told which fields were saved since it failed. After a relaunch, copies the store already holds are dropped. A just-saved value stays on screen until the stored one catches up, so the note never flips back
  - The update prompt waits only for failures Try again can still save, and failed Undos; copied-back values no longer hold it back for good (`app/src/screens/update-offer.ts`)
  - A store that won't open shows a rescue screen with Try again and Export (`app/src/screens/RescueScreen.tsx`); a plain Export of an unreadable store fails visibly, a rescue one is named `-store-unreadable` and says it holds only the changes not saved; an Export gives up after 10 s
  - Undo: its 5 seconds stop while it is written; a failed Undo keeps its own bar with Try again and Dismiss, stacked above a newer one, across leaving the Event, with its receipt kept; a rule's refusal is shown as the rule ("Artist removed. Can't undo: a Lecdem has at most 6 presenters."), other failures are logged; each failure mounts a fresh alert
  - Readiness: Try again runs under the 15 s stall rule, with bytes re-arming it, and its request is bounded; the worker stores a missing file only while the server still serves its build, and otherwise the page installs the new build whole (`repairMissing` in `app/src/precache-phases.ts`)
  - Screens: a failed date, start time or Sabha shows as entered in the header and when the facts sheet reopens; Item and Artist deletes go through save feedback, and removing an Artist closes its sheet only once it worked; a failed add of an Artist or a new name shows in its sheet; moves are replayed from where the record is now; a retried repick keeps the Details saved since; the new-Item editor survives an unreadable draft and an id held by a deleted Item, and a create never hands back a deleted record
  - Also: the season-wide line sits under the top bar (under the title on home and Settings); the light `destructive` passes AA on surface-raised (4.6:1); the form chips scroll whenever they don't fit; home summaries resolve names once and only the first-billed Artist; name search reads its tables once; Undo opens the catalog without building the search index; Event screen rows read save feedback themselves; `pickComposition` is gone (its tests call `repickItem`); `offline-concert.spec.ts` has a measured 60 s limit
  - Tests: `app/tests/screens/save-feedback.test.ts` (A1, A2, A4, A8, B1, B3, B4), `app/tests/screens/undo.test.ts` (A6), `app/tests/store/export.test.ts` (A5), `app/tests/readiness.test.ts` and `app/tests/precache-repair.test.ts` (A7), `app/tests/store/logging.test.ts` (A9's repick transaction test, B3, B5), `app/tests/store/reorder-delete.test.ts` (B3), and in `app/e2e/nothing-lost.spec.ts` A2 (force-close during a retry), A3 (rescue screen), A4 (one Concert from two failed taps), A6 (pagehide with the clock paused) and two A8 rows
  - *Checked 2026-11-02* with the Playwright screenshot run (390px and 320px, 100% and 200% text, dark and light), adding a stacked failed Undo, a failed Add Artist in its sheet, Clear after an Export, and the rescue screen before and after its Export; the failed Undo bar's buttons now wrap at 320px and 200%
- *Simplified 2026-11-02 after the third `/review` of PR #5* (the Maintainer chose to simplify the rescue model first, approved icon-led rows, and approved every wording and icon). The rescue contract is ADR 0007, `docs/adr/0007-one-journal-for-values-not-saved.md`. Each data-safety change started from a test that failed on the code before it:
  - One journal (`app/src/screens/save-feedback.ts`): every value is journalled in `localStorage` the moment it is entered (typed, being written, failed, written and not yet read back) and leaves only when the store is read back holding it, through a per-field projection (`app/src/store/journal-check.ts`: an emptied note is null, a Sabha keeps its name, Colours are two columns, an Override is the catalog value picked, "Done with this Concert" is the logging note). Try again writes the value as entered, one entry at a time in the order entered. Moves and repicks are never retried ("Not moved", "Not changed"); a failed repick stays for Export, a move isn't journalled. Each new record is its own entry; "Log a Concert now" ignores a second tap while one is being written. Export carries the whole journal. Clear asks "Is the Export saved where you can find it?" and removes only what that handover held, matched by value and time entered. The journal is read again on `pageshow`. Gone: intent keys, merged retries, delta replays, export marking by field, two-tab sync, the legacy key, `hasFailures`, `currentUndo`
  - Failed Undo bars are kept in `localStorage` across reloads, with their receipts (`pruneReceipts` and `clearReceipts` keep them); an Undo blocked by its deleted Concert says "Can't undo: its Concert is deleted" (`restoreItem`, `restoreAppearance` refuse with `EVENT_DELETED`). The update prompt waits for retryable failures and failed Undos; Try again's request to apply a newer build lasts one attempt and applies only while first launch is unfinished (`appliesWaitingUpdate`)
  - Icon-led rows: the alert mark, a short label and icon buttons (Try again, Export, Clear, Dismiss) whose names carry the sentence; only the newest failed Undo bar, with "+1"; the rescue screen "Can't open your season" with a check on Export once handed over; a slow open keeps the screens under "Still opening your season…" with Export; a crash's Try again goes back to the app's start
  - The worker's repair checks every missing file against the server's sw.js before fetching, checks each body against its MD5 revision (or a hashed file's Content-Type, so a host serving the app page for unknown paths is caught), and reads sw.js again after the fetches (`app/src/md5.ts`, `repairMissing`)
  - Also: home summaries read the Appearances and Items in one query each and resolve only the Artists and Sabhas named; the Undo in-flight test now runs past the 5 seconds (it failed with the in-flight check removed from `arm()`); the force-close test and the catalog keystroke test have measured limits, and the keystroke test builds each fresh answer once; the form chips' focus rings are no longer clipped; review codes in comments replaced by what they stand for
  - Tests: `app/tests/screens/save-feedback.test.ts`, `app/tests/store/journal-check.test.ts`, `app/tests/store/health.test.ts`, `app/tests/screens/undo.test.ts`, `app/tests/screens/update-offer.test.ts`, `app/tests/store/reorder-delete.test.ts`, `app/tests/precache-repair.test.ts`, and in `app/e2e/nothing-lost.spec.ts` a failed Concert staying listed, the double tap, Clear asking first, and the rescue screen
  - *After the round-3 screenshots* (the Maintainer's answers): a failed Undo bar reads "Undo failed · Item 2" ("· Artist", "· Concert"; a refusal adds its rule), and the page keeps the docked footer's height as scroll padding so a field moved to behind the bars scrolls above them (`app/src/App.tsx`; the browser test "a failed Undo bar never covers a field the rasika moves to" failed without it); "Still opening your season…" is muted with a spinner; after an Export the download icon stays the button, with a check badge, on the rows and the rescue screen
- *Fixed by class 2026-11-02 after the fourth `/review` of PR #5* (the Maintainer chose to fix by class, "Not deleted" for a failed delete, all small items now, and the round-3 test time limits kept). Each data-loss change started from a test that failed on 34a0d96:
  - Composite values and `shown()`: a saved value stays shown until the screen reads the store back holding it, by the journal's own projections (`storedHolds` in `app/src/store/journal-check.ts`), not for a fixed second; the Laya vinyasam's note has its own target and write (`setLayaNote`, apart from `setLayaNadai`); text typed back to the stored value while its write runs is still written (`release` answers false)
  - Deletes are their own kind (`app/src/screens/deletes.ts`): "Not deleted · Concert, Mon 2 Nov", whose Try again, from any row, deletes, offers Undo and leaves the deleted record's screen; a row shows one kind of failure; Dismiss acts only on moves and repicks
  - One at a time: a new Item's first pick (and `'*'` for an Item is held only with its own pick), a line's Try again (which also stops at the first failure), and a failed Undo's Try again (a Dismiss meanwhile holds)
  - Export and Clear: every Export carries the journal; Clear removes only its row's entries; the rescue screen shows "Export failed"; a failed Export takes an earlier check badge away; an Export from "Still opening" that times out is `-not-saved`, marked `storeTimedOut`, with no badge
  - Order and relaunch: entries keep the order entered across retries and relaunches, and their journalled state; failed-Undo copies are read one by one; an Undo being written is kept too; `pageshow` and a slow store opening re-run the store check
  - Repick: Details set while a repick is written wait for it (`app/src/screens/write-gate.ts`); `readyCatalog` gives up after 10 s, and an Artist's Undo doesn't wait for the catalog
  - Small items: an Undo refused for a deleted Concert can be tried again once the Concert is back; any Undo bar holds the update back; "Not kept on this phone" when the journal can't be written (a failed copy also removes the older one); the store check defaults to "not held"; a new Item's search text is journalled; the live region is the sentence only; focus goes to the heading after Clear or Dismiss; one background behind stacked Undo bars; the Export arrow at 20 px; no second top inset under "Still opening"; `countItems` and the `create` kind removed; one storage helper (`app/src/browser-storage.ts`)
  - Not done, recorded: replacing `md5.ts` with Workbox `integrity` was optional and is left; for T054, a host that rewrites HTML (an injected script) would make index.html's revision never match, so the repair would always install the new build. localStorage durability on a real kill needs the T033 device check. ADR 0007's two-tab note is corrected: for one field, one tab confirming removes the other's copy
  - Tests: `app/tests/screens/save-feedback.test.ts` (fourth review block), `app/tests/store/journal-check.test.ts` (each writer, the draft), `app/tests/screens/undo.test.ts` (fourth review block), `app/tests/screens/export-file.test.ts`, `app/tests/store/export.test.ts` (timed out), `app/tests/catalog/ready.test.ts`, `app/tests/screens/write-gate.test.ts`, and in `app/e2e/nothing-lost.spec.ts` "a failed Concert delete reads Not deleted…", "Dismiss on a failed move leaves a failed delete…", "a Laya note typed over a failed Nadai…" and "a second first pick…"

**Checkpoint**: a full Concert logs offline and survives a force-close. The reference import
reports its four rates. This is the MVP.

---

## Phase 4: User Story 2, part 1 - Safe on the phone (Priority: P2)

**Goal**: the rasika always sees what is not yet on the server, and can export the whole
season at any time, offline. This is the design doc's fallback if the server is late.

**Independent Test**: log three Events offline, see the unsynced count rise, export, and
find every record in the file.

- [X] T049 [P] [US2] **(required)** Export test in `app/tests/store/export.test.ts`: an export taken offline, with unsynced ops, "contains every live and tombstoned record in the store" and `unsyncedOps`
  - *Built 2026-11-01 with T048d*
- [X] T050 [US2] Implement the JSON export in format 1 of contracts/season-export.md in `app/src/store/export.ts`: `format`, `exportedAt`, `appVersion`, `catalogVersion`, `unsyncedOps`, `events`, `appearances`, `items`, `artists`, `sabhas`, `links`, tombstones included, no account details
  - *Built 2026-11-01 with T048d*, for the rescue Export from a "Not saved" line. The Export action itself (T051) is still open: today it is reached from the Event's "⋯" menu and the "Not saved" line
- [X] T051 [US2] Add an Export action reachable from every screen that holds data, offering the file through `navigator.share({ files })` with a download fallback (FR-019), in `app/src/screens/components/ExportAction.tsx`
  - *Narrowed by the Maintainer 2026-11-03:* Export lives in Settings (T053), with the date of the last Export; the Event's "⋯" loses its Export. The safety rows keep theirs (docs/adr/0007). FR-019 still holds: Settings can always be reached, offline too
  - *Built 2026-11-03* as the Export row of `app/src/screens/SettingsScreen.tsx` (no separate `ExportAction.tsx`): it calls `exportSeason` in `app/src/screens/components/export-file.ts`, which offers the file through `navigator.share({ files })` or a download. Once a file holding the season (plain, or a rescue one from a readable store) is handed over, its `exportedAt` is kept in `db.meta` `lastExport` for "Last: 2 Nov", never waited for, so a store that can't write it never holds back a handover. The row's download icon takes the check badge after a handover on this page. Tests: `app/tests/screens/export-file.test.ts` ("the last Export"), and the required `app/e2e/settings.spec.ts` "Export from Settings carries every record and the values not saved, and keeps its day"
- [X] T052 [P] [US2] Show the unsynced count (outbox length, FR-016) and the "ready for offline" state on every screen in `app/src/screens/components/SyncStatus.tsx`. On a phone running in a browser tab rather than as an installed app, every screen also shows a persistent banner suggesting Add to Home Screen, with the steps for iPhone (Safari Share menu) and Android (the browser's install prompt); the tab keeps working fully, and desktop browsers show no banner (eng review D15)
  - *Narrowed by the Maintainer 2026-11-03 (DESIGN.md "Status", "Install"):* the unsynced count (FR-016) waits for sync in Phase 7, and home shows no status line until then. Offline readiness shows in Settings, and on home only as "Getting ready for offline…" while not ready. The install row is persistent, Safari's marks on iPhone and an Install button on Android
  - *Built 2026-11-03* without `SyncStatus.tsx`, which waits for sync: home reads `useOfflineState` (`app/src/pwa.ts`, from `db.meta` `readyForOffline` for this build's catalog). The install row is `app/src/screens/components/InstallRow.tsx`, under the title of every tab screen and the top bar of every pushed one; `app/src/install.ts` tells iPhone (and iPad) from Android, keeps Chrome's `beforeinstallprompt` for the Install button, and shows nothing when installed (`display-mode: standalone`, `navigator.standalone`) or on a desktop. Tests in `app/e2e/settings.spec.ts`
- [X] T053 [P] [US2] Build the Settings screen with storage-persisted state, Export, and the app and catalog versions in `app/src/screens/SettingsScreen.tsx`
  - *Laid out by the Maintainer 2026-11-03 (DESIGN.md "Settings"):* the season first (Ready offline, Storage protected, Export with its last date), then the theme, then the app and catalog versions
  - *Built 2026-11-03:* storage asks `navigator.storage.persisted()` when Settings opens (`storagePersisted`, `app/src/store/persist.ts`); amber is a new `--warning` token in `app/src/styles/app.css`. Tests in `app/e2e/settings.spec.ts`
- [X] T054 [US2] The Maintainer decides where the PWA's static files are hosted, needed before the phone-only fallback can ship (ADR 0001 covers sign-in and the database, not the static site; research.md notes free static hosting on Cloudflare Workers Static Assets). Record it in `docs/adr/0008-static-hosting.md` (0007 is the one journal)
  - *Decided by the Maintainer 2026-11-03 (ADR 0008):* Cloudflare Workers Static Assets; a `workers.dev` test address for the Maintainer's phones now, the real domain once the name is settled (T088a) and before any rasika installs; deploys run from the Maintainer's machine, not CI
- [ ] T054a [US2] Set up the deploy to the test address (ADR 0008): the Workers Static Assets config in `app/wrangler.jsonc`; cache rules in `app/public/_headers` (the service worker and `index.html` always revalidated, content-hashed files including the snapshot kept for a year); and one script, `tools/deploy/deploy.sh`, that builds with the real snapshot, runs the full-catalog checks (the size budget with the snapshot in, and the golden set once T027 exists), and deploys only if they pass. The Maintainer runs `wrangler login` in their own terminal; no Cloudflare token goes in the repository or CI. Then install from the test address on the Redmi Note 5 and the iPhone 16, check logging in airplane mode, and run T033
  - *Built 2026-11-03:* `app/wrangler.jsonc` (Worker `wrapped`, files only, the single-page fallback, `workers_dev`); `app/public/_headers` (`/`, `/index.html`, `/sw.js` and the web manifest `no-cache`; `/assets/*` and `/catalog/*` a year, `immutable`); `app/public/.assetsignore` keeps `precache-phases.json` off the site. `_headers` and `.assetsignore` are left out of the precache (`globIgnores`, since Cloudflare answers them with the app page) and out of the size budget (`tools/size-budget/check.mjs`, tested in `check.test.ts`). `tools/deploy/deploy.sh <snapshot>` prints the snapshot and its version, copies it in, builds with the size budget, runs the golden set (stopping if it skipped) and `npm run check`, then deploys; `--dry-run` stops before the upload. The golden set fails until T027 is reviewed, so deploys pass `--without-golden-set` until then. CONTRIBUTING.md has a "Deploying" section
  - *Deployed 2026-11-03* to `https://wrapped.srikanthrajkumar26.workers.dev`, snapshot 2026.11.01-1 (`catalog.b680de2c…`, from logger commit `00156e4`), with `--without-golden-set`. Checked on the live address: every header as in `_headers`; the snapshot served byte for byte; in Playwright (Chromium, iPhone 13 size) ready for offline in 2.2 s, then a reload, Settings, a new Concert and a search ("ninnukori", 12 results) in airplane mode. Cloudflare compresses less than the size check assumes: the snapshot downloads at 651 KB (the check counts 497 KB) and the first install at about 910 KB (the check counts 721 KB), still under 2 MB. Not yet done: the phone install, the airplane-mode check on the phones and T033
- [ ] T054b [US2] Before sign-up opens on 1 December and before any rasika installs: the Maintainer chooses the real domain once the name is settled (T088a); add it to the Worker, and to Google sign-in's allowed origins and Supabase's redirect URLs (ADR 0008, "A test address first")

**Checkpoint**: logging plus export can ship alone if the server is late.

---

## Phase 5: User Story 3 - Arrive with the Concert already filled in (Priority: P3)

**Goal**: enter Plan entries ahead of time, or pick them from the Schedule, and log a planned
Event without typing date, Sabha or billed Artists.

**Independent Test**: enter 10 Plan entries. In airplane mode on one of those dates, open a
planned Concert and log it without typing date, Sabha or any billed Artist.

- [ ] T055 [P] [US3] Implement Plan actions in `app/src/store/plan.ts`:
  - **create a Plan entry** with date, start time, Sabha, kind, billed Artists in Roles and a Lecdem title (FR-024). It is saved as an Event with `status` `planned` and `source` `plan`, and Appearances with `billed` true;
  - **view or edit a Planned Event**: viewing changes nothing; editing sets `touched` (FR-027) but leaves it Planned;
  - **Start logging**: the explicit action that sets `attended` and `touched` (plan.md DD7);
  - **mark Missed**: Missed Events no longer show as upcoming (FR-026)
- [ ] T056 [US3] Build the Plan (home) screen in `app/src/screens/PlanScreen.tsx`: upcoming Planned Events by date and time, today first; add a Plan entry; mark Missed; open a planned Event to view it, with an explicit "Start logging" that marks it Attended and opens it for logging with everything filled in (SC-004, plan.md DD7). Layout per plan.md DD2: Now, Next, Season so far
  - *Superseded 2026-11-11* by the Season spine (docs/designs/season-spine.md, ADR 0010), built as one change: the Plan is the **Shortlist** tab (`app/src/screens/ShortlistScreen.tsx`), a concert is Shortlisted from its listing's sheet, "Start logging" is gone (the first Item makes it Heard), and Missed is set by the rasika's answer on the hub's lapse card (`app/src/screens/HubScreen.tsx`, `app/src/store/lapse.ts`), never by a button on a row. Season is the hub, What's on the full list, and the Diary every concert heard. Left open here: a Plan entry made by hand.
- [X] T057 [US3] Get the logger project's agreement on contracts/schedule-feed.md, which is "proposed": who assigns `id`s, whether Lecdems are included, and where the file is published. Update the contract's status in `specs/001-season-logger/contracts/schedule-feed.md`
  - *Agreed 2026-11-06* with the logger project's router; the Maintainer decided publishing, Roles, group names and kinds the same day. Ids are the logger's, kept by its ledger and opaque to the phone; Lecdems are in the same feed; the file goes to a private Supabase Storage bucket and is served at `GET /v1/schedule/{season}` with its sha256 as the `ETag`. Added: the optional `billed[].group`, the kinds `dance` and `harikatha`, and eight Roles; `format` stays 1 (the contract says why). Still open: the musicians at a Dance, the upload credential, and how the server finds the newest file (settled 2026-11-09: a `{season}/current.json` pointer the logger writes after the file, T124). The app work it creates is T119 to T125
- [X] T058 [US3] Implement applying a Schedule version in `app/src/store/schedule.ts`:
  - `touched` false: "copy the new date, time, Sabha and billed Artists; set `cancelled`";
  - `touched` true: "change nothing; set `scheduleChanged` so the hint shows";
  - "Either way, record `scheduleVersionSeen`" (FR-027); the entry's integer `version` is kept in that string field, so compare it as a number;
  - match Sabha and billed names to shared or own entries by name or Alias
  - (T057) copy `kind`, `title` and each billed `group` with the Roles; read a Role it doesn't know as null and skip an entry of a kind it doesn't know; accept `billed: []` and a null `startTime`; never read anything from an `id`; and never change or remove an Event because its entry is missing from a newer file (contracts/schedule-feed.md)
  - *Built 2026-11-07*: a change to an Event's Stage (an Appearance added, edited, removed or restored) now marks a Planned Event `touched`, so the Schedule never replaces an Artist, Role or Colour the rasika changed; an untouched Event's billed Stage is matched place by place, in billing order; a version that breaks a rule is refused whole and not recorded. The 2024-25 import's group (tools/reference-seed/unmatched.md) is left for when that import is next run
- [X] T059 [P] [US3] **(required: an overwrite would corrupt the season)** Schedule protection test in `app/tests/store/schedule-apply.test.ts`: an edited or Attended Event is never changed and gets the hint; an untouched Planned Event updates; a cancellation marks only untouched Events; an entry missing from a newer file leaves its Event as it was; an untouched Event takes a changed `group` and kind; an entry of an unknown kind changes nothing (T057)
- [X] T060 [US3] Fetch the Schedule when online with `ETag`, storing entries locally, from a configurable URL (a static file until the server serves `GET /v1/schedule/{season}`), in `app/src/store/schedule-fetch.ts`
  - (T057) The server's `ETag` is the file's sha256 and a match gets `304`; a failed fetch keeps the last stored copy (T124)
  - *Built 2026-11-07*: the URL is the build's `VITE_SCHEDULE_URL` (none: no fetch); fetched at launch and on each return online, after the stored copy is applied; a file of another format, or published before the stored one for the same Season, keeps the stored copy
  - *Changed 2026-11-09 (T124, ADR 0009)*: `VITE_SCHEDULE_URL` is gone. The phone asks the public-data project, `{VITE_PUBLIC_DATA_URL}/functions/v1/schedule/{season}`, for the Season of the day (from 1 July, the one starting that year). Only `tools/deploy/deploy.sh` sets that URL, and stops without it; a build with none fetches nothing, and unit tests, the e2e and the hill-climb rig always build with none
- [X] T061 [US3] Build the Schedule screen that adds entries to the Plan with `source` `schedule`, opened from a calendar button beside Season's "Next", and show "schedule changed" and "cancelled" on Next's Planned Events, in `app/src/screens/ScheduleScreen.tsx` and `app/src/screens/HomeScreen.tsx`
  - (T057) The Schedule card shows a Group by its name (T121) and a Dance's or Harikatha's printed title; an entry with no billed Artists leads with its Sabha
  - *Built 2026-11-07* as `app/src/screens/ScheduleScreen.tsx`, pushed from a calendar button beside Season's "Next" in `app/src/screens/HomeScreen.tsx` (no Plan screen yet, T056), per the Maintainer's answers that day: a cancelled entry stays on its day, dimmed and marked, with no add button; a cancelled Planned Event stays in Next, marked, until the rasika removes it. The hint opens a sheet of what changed, old beside new, with "take it" and "keep mine" (`app/src/screens/components/ScheduleChanged.tsx`, `takeSchedule` and `keepMine` in `app/src/store/schedule.ts`; required tests in `app/tests/store/schedule-answer.test.ts`). The fetch is one seam, `app/src/store/schedule-fetch.ts`, for T124 to swap

### From the schedule-feed decisions (T057, 2026-11-06)

New kinds, Roles and group names, and the Artist seed fixes the logger found. T119 comes first: T058 and T061 need its types. The server needs no change for them: `supabase/migrations/0002_season.sql` and `0004_sync.sql` keep each record's `data` as sent and check only its id, owner and parent Event, never a `kind` or `role` (eng review D7).

- [X] T119 [US3] **(required: a save refused for a new kind or Role, or a dropped `group`, would lose what the rasika logged)** Add the kinds and Roles to the model and every place that checks them (data-model.md, "Event" and "Appearance"):
  - `app/src/model/records.ts`: Event `kind` gains `dance` and `harikatha` (as a list, like `ROLES`); `ROLES` gains `support`, `chitravina`, `nagaswaram`, `saxophone`, `mandolin`, `thavil`, `dancer` and `nattuvangam`; Appearance gains `group: string | null`; the sync payload types in `app/src/model/sync-payloads.ts` follow;
  - `app/src/store/rules.ts`: `eventProblems` checks `kind` against the list, not two literals, and lets a Dance's or Harikatha's `title` be a name or null; `appearanceProblems` checks `group` is null or a non-empty name;
  - `app/src/store/stage.ts`: the new Roles in `STAGE_ORDER` (DESIGN.md, "Stage order") and `KNOWN_BY` for the new kinds (a Dance by its dancers, a Harikatha by its presenters, a Concert by its lead melodic Roles). Make the compiler or a test check that `STAGE_ORDER` lists every Role: `satisfies readonly Role[]` doesn't, and a Role left out ranks −1 and jumps to the top of Stage;
  - `app/src/store/events.ts` (the title as entered, by kind) and `app/src/screens/format.ts` (`roleName`: "Vocal support", "Nattuvangam");
  - tests in `app/tests/store/`: a Dance and a Harikatha with titles, an Appearance in each new Role and one with a `group` save, survive a reopen, appear in the Export (contracts/season-export.md; extend T049's test) and pass the journal check unchanged; and in `supabase/tests/sync.test.ts`, the same rows push and pull back unchanged
  - *Built 2026-11-06:* `EVENT_KINDS` beside `ROLES`. A row stored or synced before `group` existed has no such field: it reads as null, and the rule accepts it, so no Dexie upgrade rewrites rows or queues them. `STAGE_ORDER` fails to compile while a Role is missing from it. Tests in `app/tests/store/kinds-roles.test.ts` and `supabase/tests/sync.test.ts`
- [X] T120 [US3] Role chips with the common Roles first and the rest behind "More" (DESIGN.md, "Artist and Sabha pickers"), in `app/src/screens/components/NamePicker.tsx`: the ten current Roles, then More opening the eight new ones; Dancer and Nattuvangam in the first row at a Dance; a current or usual Role behind More shows pressed with More open. The Artist picker's distinguishing line shows the new Roles too
  - *Built 2026-11-06:* More opens in place, the chips it held following the common ones, and stays open while the sheet is
- [X] T121 [US3] Show a Group by its name (data-model.md, "Appearance"; DESIGN.md, "Event"): where an Event's known-by Artists share a `group`, `knownBy` and `joinNames` give the group's name once in their place ("Malladi Brothers"), in `app/src/store/stage.ts`, `app/src/store/queries.ts` and the Season rows, the Event heading and the Concert summary. Stage still lists each member. A member removed from the Event leaves the others' `group` as it is. A plan entry typed by hand has no `group`
  - *Built 2026-11-06:* `knownNames` in `app/src/store/stage.ts` shows a group's name when two or more of the known-by Artists share it; a member left alone shows by their own name
- [X] T122 [US3] Dance and Harikatha on the phone, designed with the Lecdem variant (T063), in `app/src/screens/HomeScreen.tsx`, `app/src/screens/EventScreen.tsx` and `app/src/store/events.ts`:
  - the Season rows (Now, Next, Season so far) and the Event heading follow T121's known-by, with the kind shown as a mark rather than a word where a Concert would show none;
  - the Event's facts let the kind be changed among the four, with a title field for a Lecdem, a Dance or a Harikatha; Items work as for a Concert;
  - **(required: a kind change must not half-save)** a change to Concert, whose title is null, takes the title away in one transaction with its outbox op, with no Undo; test in `app/tests/store/kind-change.test.ts`
  - *Changed 2026-11-25:* Undo only for whole things: Concert, Item, Artist, Shortlist (the Maintainer, 2026-11-25). The title taken by a change to Concert, from the facts sheet or "Take it", goes at once with no Undo bar; `restoreTitle` and the `title` receipt are gone, and one left on a phone by an earlier build is dropped quietly (`app/src/store/receipts.ts`, `app/src/screens/undo.ts`)
  - *Built 2026-11-06:* the kind is chips at the top of the Event's facts sheet, with the title field under them; a Lecdem picked without a title waits for one to be typed before it is saved. The marks are Tabler's Presentation (Lecdem), Stretching (Dance) and Book (Harikatha). The title Undo is a `title` receipt (`changeKind`, `restoreTitle`), offered on the Undo bar and kept under "Recently deleted" until the rasika leaves the Event; it restores only while the Event still has no title. Test in `app/tests/store/kind-change.test.ts`. The rest of the Lecdem variant (T063) is still to design
- [X] T123 [US3] Fix the three Artist seed entries the logger found, in `app/src/reference/shared-lists.seed.json`, then regenerate `supabase/seed.sql` with `tools/server-seed/seed-sql.mjs` and rebuild `app/tests/fixtures/reference-2024-25.json` with `tools/import-2024-25/`:
  - "Anantha R Krishnana" is a typo of "Anantha R Krishnan": keep the latter, with the typo as its Alias;
  - "Charumati Raghuram" duplicates "Charumati Raghuraman": keep the latter, with the other as its Alias;
  - "Leela Samson & Spanda Dance Company" is an institution, not an Artist: remove it (whether Leela Samson joins as a dancer is the Maintainer's call);
  - **(data-loss path once phones hold the shared lists)** do it before T111 loads the seed onto the hosted database and before T078 pulls it onto any phone. After that, removing a shared id would leave Appearances pointing at nothing, and shared records have no `mergedIntoId` (data-model.md); a later fix needs a shared merge designed first

**Checkpoint**: P3 works from hand-entered Plan entries alone (FR-025); the Schedule adds to it
when the feed exists.

---

## Phase 6: User Story 4 - Log a Lecdem (Priority: P4)

**Goal**: record a Lecdem with a title, up to 6 presenters and a Sabha, with optional Colours,
Items and notes.

**Independent Test**: log a Lecdem offline with 2 presenters, one of whom performed at an
earlier Concert, and confirm both Appearances belong to the same Artist.

  - *Built 2026-11-06:* the corrections live in `tools/reference-seed/seed.py` (`ARTIST_ALIASES`, `NOT_ARTISTS`), so a re-run keeps them. The rebuilt fixture also took the capitalised Form text the matcher has given since T045 ("Kriti" for "kriti"); Leela Samson & Spanda Dance Company is now an own Artist there, as any unlisted name is
- [ ] T062 [US4] Enforce the Lecdem rules in `app/src/store/events.ts` and `app/src/store/people.ts`: a `title` is required, and "A Lecdem has at most 6 Appearances with role `presenter`" (FR-013)
- [ ] T063 [US4] Add the Lecdem mode to the Event screen in `app/src/screens/EventScreen.tsx`: title, up to 6 presenters through ArtistPicker, optional Colours, optional Items, note

**Checkpoint**: Concerts and Lecdems both log offline.

---

## Phase 7: User Story 2, part 2 - Server copy and restore (Priority: P2; built locally after the phone stories, deployed last, eng review D12)

**Goal**: sign in with Google, push the outbox without duplicates, pull by cursor, restore an
emptied phone, and keep each rasika's season private. Development runs on a local Supabase,
at no cost.

**Independent Test**: log three Events offline. Reconnect with the app open and confirm all
three reach the server with no duplicates. Clear the app's storage, reopen, sign in, and
confirm the full season is back before logging resumes.

### Setup for the server

- [X] T064 [US2] Install the Supabase CLI, run `supabase init`, and configure Google sign-in for the local stack, with secrets in `supabase/.env` only (never committed), in `supabase/config.toml`
  - *Built 2026-11-06:* Supabase CLI 2.122.1 pinned as a dev dependency (the `v2.stable` line; 3.0.0 was a four-day-old major). `config.toml` exposes only `public`, needs explicit grants for new tables, turns off realtime, storage, edge runtime and analytics, and reads Google's client id and secret by env name from `supabase/.env`; `supabase/.env.example` lists the names
- [X] T065 [P] [US2] Install the router's contingent skill `npx skills add supabase/agent-skills@supabase -a claude-code -y --copy` after reading its SKILL.md, and record it in §2 of `docs/skills-router.md`
  - *Built 2026-11-06:* SKILL.md (v0.1.2) read in full before the install; the Maintainer installed it, and the installed file is byte-for-byte the one read. `skills-lock.json` pins it (hash 211141fd…). Recorded in §2 of `docs/skills-router.md`
- [X] T066 [US2] The Maintainer decides whether push and pull run as Postgres functions or as Edge Functions (ADR 0001, "Still open"). The decision includes how errors map to the contract's responses (401, `409 not_writer`, `rejected` codes), since Postgres functions return them through Supabase's API, not as hand-written HTTP. Record it in `docs/adr/0001-supabase-for-sign-in-and-server-store.md`
  - *Decided 2026-11-06:* Postgres functions called through Supabase's API. A 401 comes from the API itself; a 409 and a 426 are raised with PostgREST's custom error (`RAISE SQLSTATE 'PGRST'`), the 426 from one pre-request function reading `X-App-Version`; `rejected` is the normal 200 body. The first server test confirms the hosted PostgREST honours the custom error

### Required tests for the server

- [X] T067 [P] [US2] **(required)** Sync tests against the local stack in `supabase/tests/sync.test.ts`:
  - the same push sent twice stores each op once (FR-015);
  - an offline delete and a reorder come back identical on pull;
  - a pull from an empty cursor returns the full season;
  - a non-writer device gets `409 not_writer`
  - *Built 2026-11-06:* also covers a repeat inside one push, a repeated rejection, an Item deleted with its Event, paging at `limit=7`, a Link, the incremental pull, `conflict`, `missing_event`, `invalid_op` and the 200-op cap. `supabase/tests/errors.test.ts` keeps the custom-error check (409 and 426 bodies, the version header, 401), so a PostgREST upgrade that changes it fails `npm run test:server`, which the CI job runs
- [X] T068 [P] [US2] **(required, privacy)** Row-level security tests in `supabase/tests/privacy.test.ts`: rasika A cannot read or write rasika B's rows through any table or function, and a pushed row for another rasika is rejected `foreign_rasika` (SC-015); also, as an ordinary rasika, the private-schema views are unreachable and every Maintainer function refuses the call; and an anonymous caller can execute no function (eng review D5, outside voice 10)
  - *Built 2026-11-06:* checks through the functions, as rasika B inside the database (role and JWT claims set) and through the API. No table or view is exposed at all; every private table and view answers PGRST106. There are no Maintainer functions yet (Phase 8), so the test lists every exposed function and fails on any it doesn't know
- [X] T069 [P] [US2] **(required)** Sync client tests in `app/tests/store/sync-client.test.ts`: a 401 and a network error both leave the outbox and local data intact; a 409 stops pushing and keeps the outbox; rejected ops are kept locally and listed as needing attention; a row edited while a pull is in flight keeps the edit, and the edit reaches the server (eng review D4); after a 409, re-claiming pushes every queued op and the server ends with all of them (eng review D6); an iPad edits Event E as writer, the phone re-claims with an older E queued: the phone's op is rejected `conflict`, the iPad's edit stays, and "keep mine" then pushes the phone's version (eng review D11); a `426 update_required` stops syncing and leaves the outbox and local data intact (eng review D14); after a lost reply, the retried batch starts at the same head and is at least as long, and a later edit of a record in it is acked, not `conflict`; a `400` stops the loop, keeps the outbox and shows "needs attention"
  - *Built 2026-11-24:* most cases were already in `app/tests/store/sync-client.test.ts` (scripted server) and `supabase/tests/sync-client.test.ts` (the re-claim, the iPad conflict, the lost reply, against the local stack). Added `app/tests/store/account.test.ts`: a claim goes before the push, a failed claim pushes nothing and keeps the claim and the outbox, and after a 409 "Make this the writing device again" pushes every queued op

### Implementation for the server

Use the `supabase-postgres-best-practices` skill for every migration.

- [X] T070 [US2] Write the accounts migration in `supabase/migrations/0001_accounts.sql`:
  - `rasika`: `id`, `auth_user_id`, `email`, `name`, `share_additions` and `season_reports` ("Null until answered; nothing pre-selected"), `writer_device_id`, `created_at`, `deidentified_at`;
  - append-only `consent_event`;
  - `device`;
  - `processed_op` with a primary key on (`rasika_id`, `op_id`);
  - a trigger creating the Rasika row on the first Supabase Auth sign-in;
  - row-level security on every table
  - *Built 2026-11-06:* every table is in the unexposed `private` schema, reached only through the functions in `0004_sync.sql`. `processed_op` also keeps each op's answer (`seq`, or `code` and `message`), so a retried push gets the same reply. A rasika may update only their consents and writer (column grants)
- [X] T071 [US2] Write the season migration in `supabase/migrations/0002_season.sql`: tables for events, appearances, items, artists and sabhas, each with `id`, `rasika_id`, `seq` (bigint from one shared sequence), `deleted_at`, `received_at`, the parent id where there is one (`event_id` for appearances and items), and a `data` jsonb column holding the record exactly as the phone sent it; the record's fields are defined only in `app/src/model/records.ts` (eng review D7); indexes on (`rasika_id`, `seq`); row-level security limited to `(select auth.uid())`'s own rows
  - *Built 2026-11-06:* the tables are named as the contract's tables (`events`, `items`, …) so an op's `table` maps straight to one. An Appearance's or Item's (`rasika_id`, `event_id`) is a foreign key to its owner's Events. No delete grant: a delete is a tombstone
- [X] T072 [US2] Write the shared migration in `supabase/migrations/0003_shared.sql`: `shared_artist` and `shared_sabha` with `list_version`, `link`, and a `maintainer` allowlist table; plus `supabase/seed.sql` loading `app/src/reference/shared-lists.seed.json`
  - *Built 2026-11-06:* `list_version` is one counter across both shared tables, paged by (`list_version`, `id`). `supabase/seed.sql` is generated by `tools/server-seed/seed-sql.mjs`, and a test fails if it drifts from the JSON. It runs on the local stack only; loading the lists onto the hosted database is a deploy step
- [X] T073 [US2] Implement push as a Postgres function (T066), in `supabase/migrations/0004_sync.sql`. Per contracts/sync-api.md:
  - at most 200 ops, applied in order in one transaction under a per-rasika advisory lock;
  - writer check returning `409 not_writer`;
  - a repeated `opId` is acknowledged without reapplying;
  - each op is an upsert that replaces the row and stamps a new `seq`; a delete is the full row with `deletedAt` set (outside voice 8);
  - invalid ops are recorded as processed and returned in `rejected` with a specific code;
  - push is one generic upsert shared by all five tables, writing the record into `data` (eng review D7);
  - push rejects an upsert whose `id` already belongs to another rasika (`foreign_rasika`);
  - push, pull and the account functions revoke EXECUTE from PUBLIC and anon and grant it only to signed-in users (outside voice 10);
  - each op's `baseSeq` must equal the record's current `seq` (0 for a new record), else the op is rejected `conflict`; each ack returns the record's new `seq` (eng review D11);
  - a request whose app version is below the server's minimum gets `426 update_required` (eng review D14)
  - *Built 2026-11-06:* the functions run as the caller, so row-level security applies inside them; only `private.owned_by_another` (yes or no, for `foreign_rasika`) runs as the owner. The body is the function's one unnamed jsonb argument, so `rpc('sync_push', { deviceId, ops })` sends the contract's body. Two ops on one record in one push may both carry the seq from before the push, and so may a new op after a replayed ack whose reply was lost, while nothing has written the record since (keyed by table and id). An unreadable op is rejected `invalid_op`. A 409 for a rasika who never claimed a device has `details` null. The minimum version lives in `private.server_config`
- [X] T074 [US2] Implement pull alongside push. The two-part cursor holds the rasika's own rows and Links by `seq`, and the shared lists by `list_version`. Pages are capped at `limit=500` with `more`; an empty cursor returns everything. Pull is one generic select shared by all five tables, returning `data` with `deleted_at` (eng review D7)
  - *Built 2026-11-06:* the cursor is `1:<seq>:<list version>:<shared id>`, opaque to the phone. Own rows and Links come first, each as `{ table, seq, row }` so a restored phone has the baseSeq for its next edit; then the shared lists fill the page as `{ table, row }`
- [X] T075 [US2] Implement the account operations: `GET /v1/me` (including `deletionContact`), `PUT /v1/me/consent` (each change appends a `consent_event`), and `POST /v1/devices/claim` (makes this device the writer, FR-022), in the same place as push
  - *Built 2026-11-06:* consent appends an event only when a value changes. `deletionContact` comes from `private.server_config` and is null until the Maintainer gives the email; it must be set before the hosted deploy. Claim and consent take the rasika's lock
- [X] T076 [US2] Implement de-identification for a deletion request in `supabase/migrations/0005_deletion.sql`, following data-model.md "Deletion". In one transaction, holding the rasika's advisory lock (eng review R7):
  - delete the Supabase Auth user;
  - null `authUserId`, `email` and `name`, set `deidentifiedAt`, delete devices;
  - null every `note`, including each Item's `layaVinyasam.note` (outside voice 9);
  - if `seasonReports` is not true, delete the season (FR-047);
  - keep the `consent_event` rows, which point only at the opaque rasika id, for at least one year (DPDP Rules; data-model.md, "Consent event")
  - *Built 2026-11-06:* the Maintainer calls `admin_deletion` (`POST /v1/admin/deletion`) with the rasika's email, matched without regard to case or spacing; it answers only `{ deidentified }`, false when no account matched, so a repeat is harmless. The allowlist is checked first, before the body, in both the API function and the definer that does the work. The writer is cleared along with the devices. The old access token stays signed until it expires, but every function then answers 403 `no_account`, and its refresh token is gone. The Maintainer's answers (2026-11-06): Supabase Auth's `auth.audit_log_entries` rows for the user go too, matched on exact fields so a similar email is never caught; the processed ops go; a kept season keeps own names, titles and typed Detail values, and still counts in promotion candidates if `shareAdditions` is true; the reply stays `{ deidentified }`. Review (2026-11-06): the rasika is matched by the auth user's current email, and the row's email only once the auth user is gone; a trigger keeps the row's email current; audit entries found by email alone go only if they name no other user; sign-in flow states go with the user; every leading and trailing whitespace, no-break space included, is trimmed; a test proves the rasika lock by a consent change in flight. Accounts are deleted only through `admin_deletion`. Before the hosted deploy, check that the hosted database lets the migration's owner delete from `auth.audit_log_entries`, and time that delete, a full scan, under the authenticated role's statement timeout; the platform's own auth logs, outside the database, keep their retention. Tests in `supabase/tests/deletion.test.ts`
- [X] T124 [US2] Serve the Schedule at `GET /v1/schedule/{season}` (contracts/schedule-feed.md, "Delivery"): read the Season's newest file from the private Supabase Storage bucket and answer with the file's sha256 as the `ETag`, `304` on a matching `If-None-Match`, and `404` for a Season with no file. The bucket gets no public or anonymous read; the logger's upload credential is the Maintainer's setup, not in the repository. Push and pull are Postgres functions (T066), which can't stream a Storage object, so record how this one is served (an Edge Function, or a Postgres function returning a short-lived signed URL) in `docs/adr/0001-supabase-for-sign-in-and-server-store.md`, and whether it needs a signed-in rasika. Settle with the logger project how the newest file is found. Tests against the local stack in `supabase/tests/schedule.test.ts`
  - *Built 2026-11-09*, with the delivery the Maintainer settled with the logger project that day: files at `{season}/schedule.{season}.{sha256}.json`, written once, and a pointer, `{season}/current.json`, naming the current one and its sha256; no sign-in to read the Schedule; no Storage policy for `anon` or `authenticated`. Per the Maintainer's hosting split the same day (ADR 0009), it lives in the logger's existing Supabase project beside the catalog, never in the personal-data one, so its pieces are in `supabase-public/`, apart from `supabase/`. The bucket is `supabase-public/supabase/migrations/0001_schedule_bucket.sql`, with a restrictive policy keeping client roles off it. The endpoint is the Edge Function `supabase-public/supabase/functions/schedule/index.ts`, reading the bucket with the runtime's secret key (`SUPABASE_SECRET_KEYS`, `default`), or the legacy service key while the project has one, so the legacy keys' retirement at the end of 2026 doesn't stop it (ADR 0001, "Which key the function reads with"): it checks the file's sha256 against the pointer and its own `season` against the one asked for, answers `304` on a matching `If-None-Match`, `404` with no pointer, and `502` for a pointer it can't use or a missing, mismatched or other Season's file; the phone also refuses a file of a Season it didn't ask for (Codex, T124 review). Recorded in ADR 0001, "The Schedule as an Edge Function". The phone's side replaces `VITE_SCHEDULE_URL` with `VITE_PUBLIC_DATA_URL` in `app/src/store/schedule-fetch.ts` (T060). Tests in `supabase-public/tests/schedule.test.ts` (a second local stack, run by `npm run test:server`) and `app/tests/store/schedule-fetch.test.ts`. The hosted steps, on the catalog's project (free plan) and apart from T111, are in `docs/setup/schedule-hosting.md`: the bucket migration in the dashboard's SQL Editor and the function in its editor, with the CLI as the alternative. The logger's two conditions (no `ALTER DEFAULT PRIVILEGES`, nothing in `public`) are checked by `supabase-public/tests/migrations.test.ts`
- [ ] T077 [US2] Implement sign-in on the phone in `app/src/store/auth.ts`:
  - the method proven by the Phase 1 iPhone spike (eng review D3): Google's sign-in button with `supabase.auth.signInWithIdToken`, or, if that failed, Supabase's email one-time code;
  - the app keeps its own cached identity in `meta`;
  - a token is requested only when syncing; logging never checks the session (ADR 0001);
  - a 401 or an ended session shows a non-blocking "sign in again" prompt;
  - no inactivity timeout and no "single session per user";
  - supabase-js is created with `autoRefreshToken: false`; the sync loop refreshes the session itself just before it syncs (ADR 0001, outside voice 5)
- [ ] T078 [US2] Implement the sync loop in `app/src/store/sync.ts`:
  - single-flight, triggered on start, `online`, `visibilitychange` to visible, and after each save (FR-014);
  - push FIFO batches of up to 200 with exponential backoff and jitter on 5xx or network errors;
  - after a lost reply, retry from the same head: the oldest op not yet acked or rejected starts the batch, and the retry holds at least as many ops as the push it repeats (the cap stays 200). Ops leave the outbox only when acked or rejected. The server's lost-reply rule relies on it (contracts/sync-api.md, "Push"); a shorter retry could get a false `conflict`;
  - on `400`, stop pushing, keep the outbox and list the batch in "needs attention"; never retry a 400 with backoff, which would block the outbox behind one bad batch (contracts/sync-api.md, "Push");
  - send each op with `baseSeq`, the last server `seq` known for its record, updated from every ack so the phone never conflicts with its own writes; list `conflict` rejections in "needs attention" with "keep mine" (re-push with the new `baseSeq`) and "keep the server's" (drop the op and pull) (eng review D11);
  - send the app version with every request; on `426 update_required`, stop syncing, keep logging and the outbox, and show a non-blocking "Update the app to keep syncing" prompt (eng review D14);
  - handle 401, 409 and `rejected` as in the contract; a rejected op leaves the outbox, but its record stays in the unsynced count and in "needs attention" until the rasika fixes or discards it (constitution II, outside voice 7);
  - pull until `more` is false, applying each page in one transaction, then storing the cursor;
  - skip any pulled row whose record still has a pending outbox op, so the local row wins until its op is acknowledged (eng review D4)
- [X] T079 [US2] Implement restore in `app/src/store/restore.ts`. On an empty store after sign-in: claim the device, push any local outbox, then pull from an empty cursor before the logging screen shows the season (FR-017). With no signal, logging works on the empty phone and restore runs when signal returns (FR-018). If the pull has not finished within 10 seconds, the logging screen opens anyway and restore continues in the background (constitution I, outside voice 13)
  - *Built 2026-11-24:* `app/src/store/restore.ts`. A sign-in records a pending claim (`claimPending` in `meta`, `app/src/store/account.ts`), and every sync sends it before its push (`settleAccount`, called first in `syncOnce`), so a restore cut short by no signal or a relaunch still claims before it pushes, and runs on `online`. First launch's "Getting ready" waits for that sync, at most 10 s (`RESTORE_WAIT_MS`), then shows Start while it carries on
- [X] T080 [US2] **(required)** End-to-end restore test against the local stack in `app/e2e/restore.spec.ts`, using a password test user enabled only in the local config:
  - sync a season;
  - clear storage;
  - offline, log one Item;
  - go online and sign in;
  - assert the new Item is kept and the full season returns, Unresolved values included (SC-003)
  - *Built 2026-11-24:* `app/e2e/restore.spec.ts`, run by its own config, `app/playwright.server.config.ts`: a build on port 4329 pointed at the local stack with `VITE_TEST_PASSWORD_SIGNIN=1` (a branch every other build drops), into its own folder. `npm run test:server` runs it last; `npm run e2e` ignores it. The store is wiped with CDP's `Storage.clearDataForOrigin` (IndexedDB only, so the service worker can still open the app offline). Logging goes through the harness, as in offline-concert.spec.ts
- [X] T081 [US2] Build sign-up and consent in `app/src/screens/SignInScreen.tsx` and `app/src/screens/ConsentScreen.tsx`. Ask two separate explicit yes/no questions with nothing pre-selected: sharing hand-created entries with the Maintainer (FR-042), and inclusion in season reports with a one-line reason (FR-049). Sign-up is required once, at first launch, before logging (FR-050). After that, logging never waits on sign-in: an ended session shows only a non-blocking prompt, and an emptied phone with no signal still logs and asks for sign-in when signal returns (FR-018). If the phone-only fallback ships before the server, first launch skips sign-in and the outbox waits until the server is live
  - *Built 2026-11-24:* in `app/src/screens/FirstLaunch.tsx` (not separate SignIn and Consent files), with `app/src/store/sign-in-flow.ts`. "Continue with Google" is Google's own button (`app/src/screens/components/GoogleButton.tsx`, Google's script loaded only while a sign-in is on screen), and its credential goes through `signInWithGoogle` (`signInWithIdToken`), never Supabase's redirect, whose Google screen shows the supabase.co address (the Maintainer, 2026-11-24, ADR 0001). The build reads `VITE_GOOGLE_CLIENT_ID`. The step shown is read from the store (identity, then each answer), so it survives the trip to Google. Answers are kept on the phone at once and sent with the next sync. With no server config, Welcome leads straight to the download as before. On the no-signal failure, an app already stored for offline also offers Start (FR-018), and the consent steps then follow its later sign-in (`useConsentOwed`)
  - *Hardened 2026-11-25 (Codex review):* Google's script and the token exchange each have a deadline (8 s, 10 s) that fails as "No signal", so Try again and Start show; a token answer after its deadline is never kept and its session is revoked. Every consent send holds the sync lock and checks the account is unchanged, and `online` or the app shown again sends a waiting answer even while sync is stopped. Another account signing in first sends the last one's waiting answer with its own session, and is refused (`ConsentWaitingError`, draft line `MESSAGES.account.consentWaiting`) if that can't be sent
- [X] T082 [US2] Extend Settings in `app/src/screens/SettingsScreen.tsx` (how consent toggles behave offline is settled in the design, T030; outside voice 16):
  - both consents, changeable at any time, with turning one off taking effect from then on;
  - "Sign out other devices" (Supabase `others` scope, FR-021);
  - the deletion contact (FR-046);
  - sign-in state
  - *Built 2026-11-24:* backup count in the season's panel ("All backed up" / "Saved on this phone · 4 changes not yet backed up"); an Account group after the theme: "Signed in as …", "Sign out other devices" (by the session's own token, so a missing session or a refused call is reported, not shown as done), the deletion contact from `GET /v1/me` once known, and both consents as Yes/No tracks with neither picked until answered. A consent changed offline is kept on the phone and sent with the next sync. Settings asks `GET /v1/me` each time it opens; the phone's answers stand while one is waiting to be sent
- [X] T083 [US2] Show the "not the writer" state when a push returns 409: stop pushing, keep the unsynced changes, and offer Export and "Make this the writing device again", which calls `POST /v1/devices/claim` and then pushes the queued ops, last write wins per record (FR-022, Edge Cases "Second device", eng review D6), in `app/src/screens/components/SyncStatus.tsx`
  - *Built 2026-11-24:* `app/src/screens/components/SyncStatus.tsx`, a strip in the shell's bottom stack above the install strip, shown only while sync is stopped for the rasika: session ended (Sign in), another phone writes (Details → Export, "Make this the writing device again"), update required. The words not in DESIGN.md's Messages table are drafts in `MESSAGES.account`

**Checkpoint**: the season survives a wiped phone. Sign-up, consent and privacy are in place.

---

## Phase 8: User Story 7 - Promote what rasikas had to type (Priority: P7)

**Goal**: the Maintainer sees hand-created Artists, Sabhas and Events from consenting rasikas
and promotes them. Each rasika's own entry then links to the shared one.

**Independent Test**: two consenting rasikas each create an Artist "Anirudh Athreya"; the
Maintainer promotes it. Both rasikas' Appearances now point to the shared Artist with their
text kept, and a third rasika is offered him from the start.

- [ ] T084 [US7] Write the promotion migration in `supabase/migrations/0006_promotion.sql`:
  - **candidates view**: own Artists, Sabhas and hand-typed Events from rasikas whose `share_additions` is true, grouped by folded name, "only as the entry itself with a count of rasikas, never with the rasika's identity or other log details" (FR-042);
  - **create shared entry**: adds a shared Artist or Sabha and bumps `list_version` under the shared-lists lock;
  - **promote**: writes a Link for each matching own record of consenting rasikas (FR-044), taking each affected rasika's advisory lock so the Link commits in `seq` order for that rasika (contracts/sync-api.md "Pull"; eng review R7). For an Event, `sharedId` is the id of the Schedule entry the Maintainer added in the logger project (FR-043); this project never writes to the Schedule;
  - all three are callable only by the `maintainer` allowlist, with EXECUTE revoked from PUBLIC and anon (outside voice 10);
  - Artists and Sabhas are grouped by the folded `nameKey` the phone stores in each own record, so SQL never re-implements the fold (outside voice 9); how hand-typed Events are grouped is not yet defined: the schedule-feed decisions (T057, 2026-11-06) did not settle it, so it is settled before this task is built;
  - the candidates view lives in a private schema that Supabase's API doesn't expose, with no grant for anonymous users or rasikas; the Maintainer reads it only through these functions, which check the allowlist first (eng review D5)
- [ ] T085 [P] [US7] **(required, privacy)** Promotion tests in `supabase/tests/promotion.test.ts`: two consenting rasikas' entries appear with count 2; a non-consenting rasika's never appear; after promotion both pulls include Links; a new rasika's pull includes the shared Artist (SC-016)
- [ ] T086 [US7] Check, and fix where needed, that pulled Links make Appearances follow the shared Artist without rewriting them, and that an Event Link sets `scheduleEntryId` without overwriting a `touched` Event (FR-044), in `app/src/store/queries.ts` and `app/src/store/sync.ts`
- [ ] T087 [US7] Build the Maintainer review screen at `/admin`, visible only to the allowlisted user, in `app/src/screens/admin/ReviewScreen.tsx`: candidates with rasika counts, create a shared entry, promote

**Checkpoint**: promotion is ready by 15 December (eng review D13). Cards and Tidy follow.

---

## Phase 9: User Story 5 - Watch the Wrapped grow and share Cards (Priority: P5)

**Goal**: the Wrapped is computed on the phone from Attended Events in a Wrapped range, and
any Card shares as an Instagram-story image, offline. Colours, top Ragas and the Composer
timeline are due by 20 December.

**Independent Test**: from the reference fixture, reproduce last season's colours chart and
composer timeline as Cards offline and share one. The reference data never shows in the
rasika's own Wrapped.

- [ ] T088a [US5] The Maintainer settles the motif (DESIGN.md, "The motif") before the Card template is designed, with `/design-consultation` and `/design-shotgun`. Settle:
  - how a Concert's instruments, its number of percussionists and perhaps its Ragas map to form and movement;
  - the rose range in both themes;
  - which Concerts show it, and where;
  - the logo, drawn from the motif, with the product name (DESIGN.md, "Still open");
  - its accessible name.

  Record the result in DESIGN.md. This blocks T116. The Cards (T094 to T096) were built without it
- [X] T088 [US5] The Maintainer decides the card renderer (Satori + resvg-wasm, Takumi, or Canvas 2D; research.md, "Share-card rendering"). Record the decision in `specs/001-season-logger/research.md`, with an ADR in `docs/adr/` if it carries lock-in. This blocks T093
  - *Decided by the Maintainer 2026-12-26:* Canvas 2D (ADR 0016)
- [X] T089 [P] [US5] Suggest a Wrapped range covering the Concerts heard in the latest season, adjustable at both ends (FR-029), in `app/src/recap/range.ts`
- [X] T090 [US5] Implement the aggregations in `app/src/recap/figures.ts`, from the log as `app/src/recap/log.ts` reads it:
  - count only Concerts, Dances and Harikathas heard within the range;
  - Linked ragas count together through the current snapshot's `groupKey`, the name logged most often leading and any other kept beside it (T131);
  - Unknown and Not applicable count nowhere; Guesses and Overrides count as their values; Unresolved counts under its text (FR-030);
  - an Item in one Raga counts it, an RTP each of its own, and any other Item in several none of them (FR-030a, 2026-12-29; until then each Raga of a ragamalika counted once);
  - merged Artists and Links are resolved
- [X] T125 [US5] Count Dances and Harikathas in the Wrapped (T057): their Items count like a Concert's (a varnam at a Dance counts its Raga); they count together with the Concerts, a mixed season reading "17 events" and one of Concerts alone "14 concerts"; each member of a Group counts as their own Artist, never the Group. Extend T091's required test with a Dance, a Harikatha and a Group
  - *2026-12-26:* the Maintainer chose "Count all three", and on 2026-12-29 "B, events" for the words. This task first had the headline count each kind on its own
- [X] T091 [US5] **(required, catalog updates)** Aggregation test in `app/tests/recap/aggregate.test.ts`: with Items logged under v1, loading v2 (Pantuvarali linked to Kamavardhini) changes the top-ragas result; plus Unknown, Not applicable, Guess and Override counting; plus a merged Artist and an own Artist linked to a shared one each counting as one person (FR-036, FR-044; eng review test gap)
- [X] T092 [P] [US5] Reference reproduction test in `app/tests/recap/reference-cards.test.ts`: from `app/tests/fixtures/reference-2024-25.json`, colour counts match the sheet (white 23, red 15, blue 15), and the composer timeline matches the Timelines sheet (SC-012)
  - *2026-12-26:* the counts match the sheet. The years are the project's own table's, which corrects some of the sheet's
- [X] T093 [US5] Implement rendering a Card to a 1080×1920 PNG offline, bundling the Tamil and Devanagari Noto fonts in the phase-2 cache within the 3 MB budget, in `app/src/recap/picture.ts`. Each is ready before a swipe reaches it (plan.md DD5)
- [X] T094 [P] [US5] Build the Colours Card in `app/src/recap/cards/colours.ts`, counting a two-tone outfit once, by its main colour
  - *Decided by the Maintainer 2026-12-29:* "main colour only". This task first said both colours
- [X] T095 [P] [US5] Build the top-Ragas Card, with Linked ragas counted together, in `app/src/recap/cards/ragas.ts`
- [X] T096 [P] [US5] Build the composers Card and the listening age from `app/src/reference/composer-dates.json`, a Composer without dates keeping their row and count (FR-033), in `app/src/recap/cards/composers.ts` and `age.ts`
  - *2026-12-26:* the Maintainer approved the table of dates
- [X] T097 [US5] Share a Card through `navigator.share({ files })`, offline included, with a download fallback (FR-032), in `app/src/screens/components/hand-over.ts`, which Export uses too
- [X] T098 [US5] Build the Recap page: its frame in `app/src/screens/RecapScreen.tsx`, the rest in `app/src/recap/phase2-recap.tsx`, in the second download. The Diary's Recap card opens it from five Concerts heard. Layout per plan.md DD5
- [X] T100 [P] [US5] Build the Card of who the songs were about, rolling Subjects up through `app/src/recap/forms.ts` and showing unmapped Subjects under their own name (FR-034), in `app/src/recap/cards/topics.ts`
- [X] T101 [P] [US5] Build the most-seen Artists Card in `app/src/recap/cards/artists.ts`
- [X] T102 [P] [US5] Build the Sabhas Card in `app/src/recap/cards/sabhas.ts`
- [X] T103 [P] [US5] Build the rarest-Raga Card, using a Raga's songs in the catalog, in `app/src/recap/cards/rare.ts`
  - *Decided by the Maintainer 2026-12-29:* it waits for a catalog that marks its doubtful names (T130)
- [X] T128 [US5] Show each Card only with enough to say and enough of it known, in `app/src/recap/gates.ts` (FR-031a). With none, My season stands alone (2026-12-30). Each limit is tested from both sides in `app/tests/recap/gates.test.ts`
- [X] T129 [US5] Count a Raga heard by one rule on Recap and the Concert summary (FR-030a), under its name in the catalog in use (FR-030b), in `app/src/catalog/heard-ragas.ts`. Every kind of Item is tested through both in `app/tests/recap/heard-ragas.test.ts`
- [X] T130 [US5] Read `ragas.kind` and `ragas.unsure` where a snapshot has them, and hold the rarest-Raga Card until one has both (contracts/catalog-snapshot.md), in `app/src/catalog/load.ts` and `app/src/recap/figures.ts`
- [X] T131 [US5] Show both names of a Linked pair logged under both, on the top-ragas Card and in its text for screen readers (FR-030), in `app/src/recap/cards/ragas.ts`. The two longest pairs in the catalog are tested in every place a Raga can stand
- [X] T132 [US5] Show the Cards as a pile on the whole screen (the Maintainer, 2026-12-30; plan.md DD5, DESIGN.md "Recap"), in `app/src/recap/Pile.tsx` and `pile-layout.ts`, with My season first, in `app/src/recap/cards/season.ts`. Tested in `app/e2e/recap-pile.spec.ts`, on the iPhone's engine too, and the making of the pictures in `app/tests/recap/picture.test.ts`

T099, the season's fabric as a cover Card of its own, was dropped: every Card carries the season's
cloth (the Maintainer, 2026-12-25).

**Checkpoint**: the Cards render and share offline.

---

## Phase 10: User Story 6 - Tidy up the log (Priority: P6)

**Goal**: match Unresolved values, confirm Guesses, and merge duplicate Artists and Sabhas.

**Independent Test**: create two Artists who are the same person and one Unresolved raga.
Merge the Artists, match the raga, and confirm all Appearances and the Wrapped update.

- [ ] T104 [P] [US6] Implement matching and confirming in `app/src/store/resolve.ts`. Matching an Unresolved text to a catalog key rewrites `state` and `key` on every Detail of an Item whose `text` matches, each as its own outbox change (FR-035). Confirming a Guess clears its flag
- [ ] T105 [P] [US6] Implement merging in `app/src/store/merge.ts`. Merging two Artists or Sabhas sets `mergedIntoId` on the merged-away record and adds its name to the survivor's `aliases` (FR-036); Appearances are not rewritten
- [ ] T106 [US6] Build the Tidy screen in `app/src/screens/TidyScreen.tsx`: Unresolved values and Guesses grouped by text with counts, matching through catalog search, and merging duplicate Artists and Sabhas

**Checkpoint**: every user story is done. Deploy and launch work follows.

---

## Phase 11: Polish, launch and cross-cutting concerns

- [ ] T107 [P] (stretch) Spreadsheet export shaped like last season's sheet (Main, Lecdems, Colours, Compositions) with write-excel-file, lazy-loaded from the phase-2 cache, in `app/src/store/export-xlsx.ts`
- [ ] T108 [P] Run `/review` on the full change set and fix its findings
- [x] T109 [P] Run `/cso` on the row-level security, the functions and the Maintainer allowlist, and fix its findings, including a size limit on pushed rows (outside voice 18)
- [ ] T110 [P] Run the `accessibility` and `web-design-guidelines` skills on `app/src/screens/` (target size, focus not obscured, `inputmode`, no mobile `autoFocus`) and fix the findings. Except the Item editor's search box, which opens focused (plan.md DD4)
- [ ] T111 Create the Supabase project in Mumbai, on the Free plan in its own organization (ADR 0014), set up Google OAuth credentials, and apply `supabase/migrations/` and `supabase/seed.sql` before rasikas sign up (ADR 0001). Before anyone is invited, the nightly encrypted backup from the private `carnatic-backups` repository has run and been restored once. Steps in `docs/setup/production.md`. The Schedule is not here: it is set up on the logger's project (ADR 0009, `docs/setup/schedule-hosting.md`). Record the project ref, but no secrets, in `docs/adr/0001-supabase-for-sign-in-and-server-store.md`
- [ ] T112 Get the DPDP legal check of consent, withdrawal, erasure and the one-year log retention before public launch (constitution, Privacy), and record the outcome in `specs/001-season-logger/research.md`
- [ ] T113 On the Redmi Note 5 (budgets) and the iPhone 16 (sign-in), installed to the home screen, measure:
  - cold start to the logging screen in airplane mode under 1.5 s (SC-006);
  - save under 100 ms with no indicator (SC-008);
  - Google sign-in from the installed iOS PWA works (ADR 0001, "Not yet tested").

  Record the results in `specs/001-season-logger/research.md`
- [ ] T114 Run every scenario in `specs/001-season-logger/quickstart.md` and record the results there
- [ ] T116 [P] Build the motif generator in `app/src/motif/` per T088a:
  - drawn in code (SVG or canvas), a few KB, offline;
  - deterministic: the same Concert always draws the same mark;
  - it has an accessible name;
  - it appears where T088a placed it (the logo, a Concert's strip or profile mark, the Cards' ground) and never on the logging surfaces.

  Measure its first-install cost against the size budget
- [ ] T117 [P] Copy pass, "Prefer a mark to a sentence" (DESIGN.md, "Do's and Don'ts"): cut on-screen words wherever an icon, the motif or a familiar shape already says it, keeping the words in accessible names. Then update the Messages table and `app/src/screens/messages.ts` together
- [ ] T118 More outfit colours (Maintainer, 2026-11-05, after FB-13): the 12 swatches may prove too few. Explore a fuller picker, a shade square under a hue strip, with the 12 kept as quick picks. It changes what a Colour is (`data-model.md`, the store, sync and the Wrapped's colour counts, which would group shades back to a named colour), so it needs its own design and an ADR before it is built
- [X] T126 Item search by Raga, per `docs/design/item-search-filter.md` (decided with the user, 2026-11-25): tapping a Raga saves it and keeps the search open, narrowed to its songs; a Raga and a Composer pinned as What's on's picks, a Composer row in the results; before typing and the song rows as today; the no-match line naming the filter; and the filtered cases added to `app/e2e/search-perf.spec.ts` under the 50 ms budget (SC-007). No data model change. After the build, the Maintainer checks that plain song search (80-90% of searches) is not noisier now that Composer rows share it (the spec's §7, "After the build"). Built after 28 Nov, with the DESIGN.md change in the spec's §8
  - *Built 2026-11-25,* at the user's word, ahead of the release: see the spec's §10 for where it goes past the spec. The Maintainer's checks on the iPhone remain (the keyboard after a Raga tap; plain song search not noisier)
- [X] T127 Item search by an index of the catalog's words, per `docs/design/search-words.md` and ADR 0015 (decided with the Maintainer, 2026-12-22 and 23), in place of uFuzzy in `app/src/catalog/search.ts`: words in any order, whole or in pieces, from the title, first line, Raga, Composer or Form; three spellings and one slip, the exact one first; songs lacking one word as plain rows when none has them all; the index built in a Web Worker (`search-worker.ts`), with the titles starting with what is typed until it arrives (`early-search.ts`) and a build on the page when the worker fails (`open-search.ts`). Same interface and Raga and Composer filter (T126). `@leeoniya/ufuzzy` removed. Rows laid out within 50 ms of 95% of keystrokes (SC-007), checked in `app/e2e/search-perf.spec.ts`
  - *Built 2026-12-23:* 40 ms at 4x slowdown (the middle of five rounds), against 49 with uFuzzy; the page is blocked for 0.3 to 0.4 s at launch, against 1.7 to 1.9. See the design's §11 for where it goes past the design. The golden set's expected answers (T027) remain the Maintainer's, and so does a check on the phone (T113)
- [ ] T115 Create the read-only view for season reports in `supabase/migrations/0007_report_view.sql`. It includes only seasons whose `season_reports` is true, has no rasika id, name, email or notes, and is the only thing the end-of-season DuckDB report reads (FR-048). The report never breaks down Items or their Details by Artist (FR-052). The view lives in the same private schema as the candidates view, with no grant for anonymous users or rasikas (eng review D5). The end-of-season DuckDB report connects as a role that can read only this view (outside voice 10)

---

## Dependencies & Execution Order

### Phase dependencies

- **Setup (Phase 1)**: none. T010 (the iPhone sign-in spike) runs on the iPhone 16 and must finish
  before Phase 3.
- **Foundational (Phase 2)**: depends on Setup and blocks every story.
  - T020 and T021 are in the logger repo, and T021 needs T020.
  - T023 and later catalog tasks can use the T022 fixtures until the real snapshot exists.
  - T029 needs the real snapshot to key composer dates.
  - T027 (the golden set) is deferred to the phonetic-search work and does not block Phase 3.
  - T033 (on-device timing) needs the Redmi Note 5, the iPhone 16 and the real snapshot.
- **US1 (Phase 3)**: after Foundational.
- **US2 part 1 (Phase 4)**: after Foundational; it exports whatever exists. T054 (static
  hosting) is decided (ADR 0008); T054a puts the app on the test address for the device
  check, and T054b, the real domain, waits on T088a and must land before any rasika installs.
- **US3 (Phase 5)**: after US1, since it opens planned Events into the Event screen. T057, the
  logger project's agreement, is done (2026-11-06). T119 comes before T058 and T061; T122
  goes with T063; T123 lands before T078 and T111; T124 is in Phase 7 and T125 in Phase 9.
- **US4 (Phase 6)**: after US1, since it extends the Event screen.
- **US2 part 2 (Phase 7)**: after US1 and US2 part 1; built and tested locally, deployed last
  (ADR 0001, eng review D12). T073 to T075 wait on T066.
- **US7 (Phase 8)**: after Phase 7, because it needs the server.
- **US5 (Phase 9)**: after US1. T088, the card renderer, is decided (ADR 0016). The Cards (T094 to T096) are built. T116 waits on T088a, the motif, and is built last as polish.
- **US6 (Phase 10)**: after US1.
- **Polish (Phase 11)**: T111 before rasikas sign up; T112 before public launch.

### Maintainer decisions inside the task list

- T030: the design system.
- T054: static hosting (decided 2026-11-03, ADR 0008).
- T054b: the real domain, once the name is settled.
- T057: the schedule feed, with the logger project (decided 2026-11-06).
- T066: where push and pull run (decided 2026-11-06: Postgres functions, ADR 0001).
- T088a: the motif and the logo.
- T088: the card renderer (decided 2026-12-26, ADR 0016).

None of these is decided by the implementer (constitution VI).

### Within each story

The required tests sit next to the code they protect. Store actions come before the screens
that call them.

---

## Parallel Example: Foundational

```text
Task: "T011 Define the record types in app/src/model/records.ts"
Task: "T012 Define DetailValue and its validator in app/src/model/detail-value.ts"
Task: "T013 Add newId() in app/src/model/ids.ts"
Task: "T014 Define the push and pull payload types in app/src/model/sync-payloads.ts"
Task: "T024 Implement the transliteration fold in app/src/catalog/fold.ts"
```

## Parallel Example: User Story 1

```text
Task: "T034 End-to-end offline capture test in app/e2e/offline-concert.spec.ts"
Task: "T035 Delete-and-reorder local test in app/tests/store/reorder-delete.test.ts"
Task: "T036 Event actions in app/src/store/events.ts"
Task: "T037 Artist, Sabha and Appearance actions in app/src/store/people.ts"
Task: "T040 Detail input in app/src/screens/components/DetailInput.tsx"
Task: "T042 Colour picker in app/src/screens/components/ColourPicker.tsx"
```

## Parallel Example: User Story 5

```text
Task: "T094 Colours Card in app/src/recap/cards/colours.ts"
Task: "T095 Top-Ragas Card in app/src/recap/cards/ragas.ts"
Task: "T096 Composers Card in app/src/recap/cards/composers.ts"
```

## Parallel Example: Server (Phase 7)

```text
Task: "T067 Sync tests in supabase/tests/sync.test.ts"
Task: "T068 Row-level security tests in supabase/tests/privacy.test.ts"
Task: "T069 Sync client tests in app/tests/store/sync-client.test.ts"
```

---

## Implementation Strategy

### MVP first

1. Setup and Foundational.
2. US1: offline Concert logging.
3. US2 part 1: unsynced count and export.
4. **Stop and validate** on the primary device in airplane mode. This MVP is also the design
   doc's fallback: it can ship alone if the server is late.

### Incremental delivery

1. US3 (Plan) and US4 (Lecdem).
2. US2 part 2 (the server, local) and US7 (promotion), so sign-up is ready for 1 December
   (eng review D12).
3. US5 (Cards, due 20 December) and US6 (Tidy).
4. Deploy: Supabase in Mumbai (Free, with our own backups; Pro when use calls for it, ADR 0014)
   and static hosting, then open sign-up.

### Deadline tension to watch

Open sign-up on 1 December needs Phase 7 by then (spec Clarifications); promotion (Phase 8)
follows by 15 December (eng review D13), and the Cards (Phase 9) by 20 December. If November runs short, the cut line in the design doc
applies:

- the Schedule feed (T057 to T061), xlsx export (T107) and the stretch Cards drop first;
- if the server is not ready, the phone-only fallback ships (Phases 1 to 6 with export).

The required tests are never cut (constitution VI).

---

## Notes

- [P] tasks touch different files and depend on no unfinished task.
- Commit after each task or logical group; every change passes `npm run check` and `/review`.
- UI changes are checked at phone width, and the logging path in airplane mode.
- Domain words in code and UI follow `GLOSSARY.md`.
