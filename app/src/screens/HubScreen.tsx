// Season, the hub (docs/designs/season-spine.md Parts 2 and 7; the Maintainer's mockups, accepted
// 2026-11-11 and 2026-11-13; DESIGN.md "Season, the hub"). It answers "what can I still catch" on
// open: the hero on the curtain (the rasika's concert on now or next, or a choice between two
// they Shortlisted in one slot, with the + at its right), then three sections in one pattern
// (DESIGN.md "The section pattern"): Today, or the next day once nothing is left today;
// Shortlist; Diary. Each has a header that opens its page, with one chevron, and its concerts
// below on a panel. Above them, when a Shortlisted concert's time has passed, the question about
// it, in the same pattern. The bottom stack holds no search bar: that is What's on's.

import { IconArrowRight, IconCheck, IconLoader2, IconMoon, IconPlus } from '@tabler/icons-react';
import {
  Fragment,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from 'react';
import { Link, useLocation } from 'wouter';
import { Button } from '@/components/ui/button';
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@/components/ui/empty';
import { cn } from '@/lib/utils';
import { useCatalog } from '../catalog/use-catalog';
import { Motif } from '../motif/Motif';
import { ragaSeeds } from '../motif/ragas';
import { updateNow, useOfflineState, useUpdate } from '../pwa';
import { answerAttended, answerMissed, type Answer } from '../store/lapse';
import { isBeingLogged } from '../store/logging-note';
import { useSeasonRagaKeys, type EventSummary } from '../store/queries';
import { ConcertRow, MoreNames } from './components/ConcertRow';
import { saveWith, SeasonFeedback, useSaveFeedback } from './components/feedback';
import { KindMark } from './components/kind-mark';
import { Curtain, Panel, Screen, SectionHeader, useKeptScroll } from './components/layout';
import { useReloadGuard } from './components/reload-guard';
import { dayText, itemCount, nameBreaks, timeText, typeName } from './format';
import { keepShown, markLanded, noteShown, shownAt } from './did-you-attend';
import { MESSAGES } from './messages';
import { WHATS_ON } from './nav';
import { dayName, tomorrowOf } from './day-words';
import { saveFeedback } from './save-feedback';
import { sweepNewConcerts } from './new-concert';
import {
  askNow,
  diary,
  hubHero,
  isoDay,
  lapsedToAsk,
  questionSlots,
  minutesTo,
  owned,
  shortlist,
  shortlistDays,
  slotName,
  startingSoon,
  underWay,
  type Concert,
  type Hero,
  type Notes,
  type QuestionSlot,
} from './spine';
import { offerUndo, subscribeUndo, undoOffers } from './undo';
import { offersUpdate } from './update-offer';
import { useConcertSheets, useSeason, useTabSwitched } from './use-season';
import { startWhatsOnAt } from './WhatsOnScreen';

/** The season so far as one field (DESIGN.md "The motif"), drawn once its Ragas are known. */
function SeasonArt() {
  const keys = useSeasonRagaKeys(useTabSwitched());
  const catalog = useCatalog();
  // It fades in when it comes after the page; back on the tab it is there from the first frame.
  const [fade] = useState(() => keys === undefined || catalog.status === 'loading');
  if (keys === undefined || catalog.status === 'loading') return null;
  const ragas = ragaSeeds(keys, catalog.status === 'ready' ? catalog.catalog : null);
  return (
    <Motif
      seed={{ kind: 'season', ragas }}
      className={cn(
        'size-full',
        fade && 'animate-in duration-300 fade-in motion-reduce:animate-none',
      )}
    />
  );
}

// "Later" hides the catalog row until the next launch (design D29): kept for this page's life.
let updateLater = false;

/** The Events the hero shows: its one, or a choice's two or more. */
const heroIdsOf = (hero: Hero | null) =>
  hero === null
    ? []
    : hero.kind === 'pick'
      ? hero.summaries.map((s) => s.event.id)
      : [hero.summary.event.id];

export function HubScreen() {
  return (
    <Screen>
      <HubView />
    </Screen>
  );
}

/**
 * The Artists an Event is known by, else its Sabha (walkthrough S2), as a row names it (the hub
 * spec's decision 3): the name on the column, its kind's mark and instrument word after it, kept
 * with its last word so neither starts a line alone. The word is Sub, not the row's Caption,
 * beside a 24px name.
 */
function Title({ summary }: { summary: EventSummary }) {
  // 4 or more presenters: 2 whole names, then "+N", as on a row (ADR 0013).
  const { lead: name, more } = owned(summary);
  const lead = summary.knownBy ? nameBreaks(name) : name;
  const last = lead.lastIndexOf(' ') + 1;
  return (
    <>
      {lead.slice(0, last)}
      <span className="whitespace-nowrap">
        {lead.slice(last)}
        {more > 0 && <MoreNames count={more} />}
        <KindMark kind={summary.event.kind} className="ml-2" />
        {summary.type && (
          <span className="ml-2 text-sub font-normal opacity-80">{typeName(summary.type)}</span>
        )}
      </span>
    </>
  );
}

/**
 * The hero's line under a name, time first as a row's (the hub spec's decision 3): inside the hour
 * "in 20 min", leading in 600 at full ink (the council, 2026-11-13: the most urgent fact on the
 * screen had the least weight); else the day unless it is on now, and the time; then the Sabha,
 * then the Items, once any. Under way it is the start time with no dot: the hero's word says
 * "Now" (a named exception to "On now is a dot").
 */
function HeroLine({
  summary,
  now,
  on,
  choice = false,
}: {
  summary: EventSummary;
  now: Date;
  on: boolean;
  choice?: boolean;
}) {
  const { event } = summary;
  const near = on ? null : minutesTo(event, now);
  const day =
    near === null && !on && !(choice && event.date === isoDay(now)) && dayName(event.date, now);
  const time = near === null && event.startTime && timeText(event.startTime);
  const sabha = summary.knownBy && summary.sabha?.name;
  const items =
    event.status === 'attended' && summary.itemCount > 0 && itemCount(summary.itemCount);
  const rest = [day, time, sabha, items].filter(Boolean).join(' · ');
  return (
    <span className="text-sub text-foreground">
      {/* Live, in 600 (foundations' emphasis rule). */}
      {near !== null && <span className="font-semibold">{MESSAGES.spine.inMinutes(near)}</span>}
      <span className="opacity-80">
        {near !== null && rest && ' · '}
        {rest}
      </span>
    </span>
  );
}

function HubView() {
  const data = useSeason();
  const offline = useOfflineState();
  const update = useUpdate();
  const [later, setLater] = useState(updateLater);
  const feedback = useSaveFeedback();
  // Update reloads the page: while a value lives only in memory, it asks to Export first.
  const updating = useReloadGuard(updateNow);
  const undos = useSyncExternalStore(subscribeUndo, undoOffers);
  const { open, hint, sheets } = useConcertSheets(data);
  useKeptScroll(data !== undefined);
  // A new Concert left untouched, whose take-back hasn't happened yet, goes now.
  useEffect(() => {
    void sweepNewConcerts();
  }, []);

  const hero = useMemo(() => (data ? hubHero(data.summaries, data.notes, data.now) : null), [data]);
  // The one question asked now: a slot of lapsed Shortlisted concerts, newest first, each asked
  // for a day from when it was first shown (docs/design/did-you-go.md). Nothing is written until
  // the rasika answers (store/lapse.ts): the hub opening never changes a status by itself.
  const question = useMemo(
    () => (data ? askNow(questionSlots(data.summaries, data.now), shownAt, data.now) : null),
    [data],
  );
  // The notes of when each was first shown are kept while it would still be asked about.
  useEffect(() => {
    if (data) keepShown(new Set(lapsedToAsk(data.summaries, data.now).map((s) => s.event.id)));
  }, [data]);

  // The +, larger (the Maintainer, 2026-11-13): a 28px mark in its 48px target. It opens What's
  // on at today (the Maintainer, 2026-12-03), where a concert is picked, or started beside the
  // search when it isn't listed. Settings is a tab now.
  const actions = (
    <Button asChild variant="ghost" size="icon">
      <Link href={WHATS_ON} aria-label={MESSAGES.spine.logConcert}>
        <IconPlus aria-hidden className="size-7" />
      </Link>
    </Button>
  );

  if (!data) {
    // The curtain is the one block in every state, so the + is in view from the first paint.
    return (
      <Curtain art={<SeasonArt />}>
        <HubHero hero={null} now={new Date()} actions={actions} loading />
      </Curtain>
    );
  }

  const logging =
    hero?.kind === 'now' &&
    isBeingLogged(hero.summary.event, data.notes.get(hero.summary.event.id), data.now);
  // The hero's concerts are never shown twice: not under Today or another day, not as the Diary's
  // row (the hub spec's decision 1, the user, 2026-11-21).
  const heroIds = heroIdsOf(hero);
  const soon = startingSoon(data.all, data.notes, data.now, heroIds);
  const mine = shortlist(data.all);
  const allHeard = diary(data.summaries);
  const heard = allHeard.find((summary) => !heroIds.includes(summary.event.id));
  const showUpdate = offersUpdate({
    available: update.available,
    later,
    logging,
    unsaved: feedback.hasRetryableFailures() || undos.length > 0,
  });

  return (
    <>
      <Curtain art={<SeasonArt />}>
        <HubHero hero={hero} now={data.now} actions={actions} />
      </Curtain>

      {offline === 'getting-ready' && (
        <p
          role="status"
          className="flex min-h-12 items-center gap-2 text-sub text-muted-foreground"
        >
          <IconLoader2
            aria-hidden
            className="size-5 shrink-0 animate-spin motion-reduce:animate-none"
          />
          {MESSAGES.offline.gettingReady}
        </p>
      )}
      <SeasonFeedback />
      {showUpdate && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-y border-border py-1">
          {/* Sub, as every feedback row (foundations U45). */}
          <span className="py-2 text-sub">
            {update.newCatalog ? MESSAGES.newCatalog : MESSAGES.appUpdate}
          </span>
          {updating.asking && (
            <p role="alert" className="w-full text-sub text-destructive">
              {MESSAGES.reloadLoses}
            </p>
          )}
          <span className="flex gap-1">
            <Button variant="ghost" onClick={updating.tap}>
              {updating.asking ? MESSAGES.actions.updateAnyway : MESSAGES.actions.update}
            </Button>
            <Button
              variant="ghost"
              className="text-muted-foreground"
              onClick={() => {
                updateLater = true;
                setLater(true);
              }}
            >
              {MESSAGES.actions.later}
            </Button>
          </span>
        </div>
      )}

      {/* One rhythm (foundations, 2026-11-16): the first section 16px under the curtain's
          foot, then 32px between sections. */}
      <div className="flex flex-col [&>section]:mt-8 [&>section:first-child]:mt-4">
        {question && <DidYouAttend key={slotKey(question)} slot={question} now={data.now} />}

        <FirstSection
          soon={soon}
          bare={data.all.length === 0}
          afterHero={hero !== null}
          notes={data.notes}
          now={data.now}
          onOpen={open}
          onHint={hint}
        />

        <ShortlistSection shortlisted={mine} notes={data.notes} now={data.now} />

        {/* Always there, so the hub is the same three sections on day one (the council,
            2026-11-13); with nothing heard it says so on its line. */}
        <section aria-labelledby="hub-diary">
          <SectionHeader
            id="hub-diary"
            label={MESSAGES.tabs.diary}
            href="/diary"
            count={allHeard.length}
            line={allHeard.length === 0 ? MESSAGES.spine.empty.diary.title : undefined}
          />
          {heard && (
            <Panel>
              {/* A Concert row, heard, as the Diary page draws it (the row spec, 2026-11-16). */}
              <ConcertRow concert={owned(heard)} day={dayName(heard.event.date, data.now)} />
            </Panel>
          )}
        </section>
      </div>
      {sheets}
    </>
  );
}

/**
 * The hero (Part 7), on the curtain: its word and, at the right, the +; then the rasika's
 * concert, large, the whole of it opening its Event with no chevron; or, for Shortlisted
 * concerts in one slot, each as its own way in, so the hero never picks for them. With no
 * concert of theirs on now or ahead it is the tab's title.
 */
function HubHero({
  hero,
  now,
  actions,
  loading = false,
}: {
  hero: Hero | null;
  now: Date;
  actions: ReactNode;
  /** The Season is still being read: the title waits unseen, so no word flashes and changes. */
  loading?: boolean;
}) {
  const word =
    hero === null
      ? null
      : hero.kind === 'pick'
        ? MESSAGES.spine.pick(slotName(hero.summaries[0]!.event.startTime))
        : hero.kind === 'now'
          ? MESSAGES.season.now
          : MESSAGES.season.next;
  return (
    <div className="relative">
      {/* The +'s 48px at the row's right, its mark ending on the hub's column. Outside the
          hero's own region, which holds the concert alone. */}
      <div className="absolute top-0 right-0 z-10 -mr-[15px] flex">{actions}</div>
      {word ? (
        <h1 className="sr-only">{MESSAGES.tabs.season}</h1>
      ) : (
        <h1
          className={cn(
            'flex min-h-12 items-center pr-12 text-heading font-bold',
            loading && 'invisible',
          )}
        >
          {MESSAGES.tabs.season}
        </h1>
      )}
      {hero && <HeroConcert hero={hero} word={word!} now={now} />}
    </div>
  );
}

function HeroConcert({ hero, word, now }: { hero: Hero; word: string; now: Date }) {
  return (
    // 24px from its last line to the first section, as the title has.
    <section aria-label={word} className="pb-2">
      <p className="flex min-h-12 items-center pr-12 text-sub font-semibold text-foreground">
        {word}
      </p>
      {hero.kind !== 'pick' && (
        <Link href={`/event/${hero.summary.event.id}`} className="flex flex-col gap-1">
          {/* A long name wraps at the same size, never cut (DESIGN.md "Larger text"), its lines
              balanced and never broken after an "&" or an initial. */}
          <span className="text-heading font-bold break-words text-balance text-foreground">
            <Title summary={hero.summary} />
          </span>
          <HeroLine summary={hero.summary} now={now} on={hero.kind === 'now'} />
        </Link>
      )}
      {hero.kind === 'pick' && (
        <ul className="flex flex-col gap-3">
          {hero.summaries.map((summary) => (
            <li key={summary.event.id}>
              <Link href={`/event/${summary.event.id}`} className="flex min-h-12 flex-col gap-1">
                <span className="text-title font-semibold break-words text-balance text-foreground">
                  <Title summary={summary} />
                </span>
                <HeroLine summary={summary} now={now} on={hero.now} choice />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/** How long a new question takes no tap. */
const SETTLE_MS = 300;

const slotKey = (slot: QuestionSlot) => slot.concerts.map((one) => one.event.id).join(' ');

/** "Today, 6:15 and 6:30 pm", "Tue 15 Dec, 4:00 pm": the slot's day and its concerts' times. */
function slotLine(slot: QuestionSlot, now: Date): string {
  const times = [...new Set(slot.concerts.map((one) => one.event.startTime).filter(Boolean))]
    .sort()
    .map((time) => timeText(time!));
  const day = dayName(slot.date, now);
  if (times.length === 0) return day;
  // One am or pm for the lot, said once at the end, as a row says a time.
  const suffix = times[0]!.slice(-2);
  const shared = times.every((time) => time.endsWith(suffix));
  const said = shared
    ? times.map((time, i) => (i < times.length - 1 ? time.slice(0, -3) : time))
    : times;
  const list = said.length === 1 ? said[0] : `${said.slice(0, -1).join(', ')} and ${said.at(-1)}`;
  return `${day}, ${list}`;
}

/** Who a concert is known by, for the tick's name and the bar. */
const knownAs = (summary: EventSummary) =>
  summary.knownBy ?? summary.sabha?.name ?? dayText(summary.event.date);

/**
 * "Did you attend?" (docs/design/did-you-go.md, approved 2026-12-17 and 18; ADR 0010): one slot
 * of lapsed Shortlisted concerts, each answered on its own. The tick says the rasika attended
 * that one: it is Heard, and its page opens to log the first song. The answer under the rows
 * lets go every concert still on the card ("Neither"), kept as Missed and shown nowhere. A tick
 * never says anything about another concert at the same time: the rasika may have attended
 * both (the Maintainer, 2026-12-18). Each answer has a 5-second Undo (decision 4).
 */
function DidYouAttend({ slot, now }: { slot: QuestionSlot; now: Date }) {
  const [, navigate] = useLocation();
  const [busy, setBusy] = useState(false);
  // A new question takes no tap for its first 300ms, its fade and a double tap's second: the
  // second tap of a double one never answers the next question (Codex's review, 2026-12-18).
  const [settled, setSettled] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(true), SETTLE_MS);
    return () => clearTimeout(timer);
  }, []);
  const ids = slot.concerts.map((summary) => summary.event.id);
  const key = ids.join(' ');
  // First shown now: asked for a day from here (decision 3). A note on this phone only, kept
  // with the first time each concert was shown.
  useEffect(() => noteShown(key.split(' '), new Date()), [key]);
  const target = (id: string) => ({ table: 'events' as const, id, field: 'status' });

  const attended = async (summary: EventSummary) => {
    if (busy) return;
    setBusy(true);
    try {
      const id = summary.event.id;
      const saved = await saveWith(target(id), 'attended', () =>
        answerAttended(id, knownAs(summary)),
      );
      if (!saved) return;
      markLanded(id);
      if (saved.receipt) offerUndo(saved.receipt);
      navigate(`/event/${id}`);
    } finally {
      setBusy(false);
    }
  };

  const notAttended = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const label =
        slot.concerts.length === 1
          ? knownAs(slot.concerts[0]!)
          : MESSAGES.spine.lapse.concerts(slot.concerts.length);
      // One write for the card, journalled as each concert's own answer, so each entry is
      // checked against its own row. A retry runs the whole answer again, which changes only
      // what is still Shortlisted.
      let running: Promise<Answer> | undefined;
      const once = () =>
        (running ??= answerMissed(ids, label).catch((error: unknown) => {
          running = undefined;
          throw error;
        }));
      const [answer] = await Promise.all(ids.map((id) => saveWith(target(id), 'missed', once)));
      // One that gained an Item meanwhile is Heard: its "missed" has nothing left to save.
      for (const event of answer?.events ?? []) {
        if (event.status !== 'missed') saveFeedback.drop(target(event.id));
      }
      if (answer?.receipt) offerUndo(answer.receipt);
    } finally {
      setBusy(false);
    }
  };

  return (
    // The section pattern (the council, 2026-11-13): the question as a header that opens nothing,
    // and the concerts it asks about on a panel. A new question fades in (150ms), and a tap
    // while an answer is written does nothing.
    <section
      aria-labelledby="hub-lapse"
      aria-busy={busy}
      className={cn(
        'animate-in fade-in duration-150 motion-reduce:animate-none',
        !settled && 'pointer-events-none',
      )}
    >
      <SectionHeader
        id="hub-lapse"
        label={MESSAGES.spine.lapse.question}
        line={slotLine(slot, now)}
      />
      <Panel>
        {slot.concerts.map((summary) => (
          // A Concert row with no star, name and "time · Sabha" only, so the answers line up. The
          // row opens the concert's own page and writes nothing; the tick is its one nested
          // control (the row spec, 2026-11-16).
          <ConcertRow
            key={summary.event.id}
            concert={{ ...owned(summary), accompanists: [], title: null }}
            star={false}
            controlWidth={8 + 48}
            control={
              // A tick, no word (decision 5, the Maintainer, 2026-12-18): 48px round, filled one
              // step above the panel; named for screen readers.
              <Button
                variant="secondary"
                size="icon"
                className="my-3 size-12 shrink-0 rounded-full"
                aria-label={MESSAGES.spine.lapse.attendedSpoken(knownAs(summary))}
                disabled={busy}
                onClick={() => void attended(summary)}
              >
                <IconCheck aria-hidden className="size-[22px]" />
              </Button>
            }
          />
        ))}
        {/* The other answer: an outline pill sized to its word, on the text column. */}
        <li className="py-3">
          <Button
            variant="outline"
            className="h-12 rounded-full px-4"
            disabled={busy}
            onClick={() => void notAttended()}
          >
            {MESSAGES.spine.lapse.notAttended(slot.concerts.length)}
          </Button>
        </li>
      </Panel>
    </section>
  );
}

/**
 * The hub's first section (SF-D26; the Maintainer, 2026-11-13): "Today", with up to four rows
 * that say how close each is, its header opening What's on. Once nothing is left today it is
 * the next day's ("Tomorrow"), with that day's first rows and its header opening What's on at
 * that day. The empty state is kept for when there is truly nothing: no Schedule, or nothing
 * listed ahead.
 */
function FirstSection({
  soon,
  bare,
  afterHero = false,
  notes,
  now,
  onOpen,
  onHint,
}: {
  soon: ReturnType<typeof startingSoon>;
  bare: boolean;
  /** The hero shows a concert: with nothing else ahead, the Empty says so. */
  afterHero?: boolean;
  notes: Notes;
  now: Date;
  onOpen(concert: Concert): void;
  onHint(eventId: string): void;
}) {
  const today = isoDay(now);
  const day = soon.day ?? today;
  // Another day's list opens What's on at that day.
  const openAtDay = day === today ? undefined : () => startWhatsOnAt(day);
  const when =
    day === today
      ? MESSAGES.spine.seeAllWhen.today
      : day === tomorrowOf(now)
        ? MESSAGES.spine.seeAllWhen.tomorrow
        : MESSAGES.spine.seeAllWhen.on(dayText(day));
  const rows = soon.rows.length > 0;
  return (
    <section aria-labelledby="hub-first">
      {/* With rows, the list's last row is the one way to the rest of the day (the Maintainer,
          2026-12-03: "someone thinks that there are only 4 kutcheris in the day"); with none,
          the header keeps its count and chevron. */}
      <SectionHeader
        id="hub-first"
        label={dayName(day, now)}
        {...(rows ? {} : { count: soon.count, href: WHATS_ON, onClick: openAtDay })}
      />
      {rows ? (
        <Panel>
          {soon.rows.map((concert) => (
            <ConcertRow
              key={concert.key}
              concert={concert}
              on={underWay(concert, notes, now)}
              // Today's rows say how close they are; another day's keep the clock time.
              now={day === today ? now : undefined}
              onOpen={onOpen}
              onHint={onHint}
            />
          ))}
          {/* An Action row's shape across the panel, in ink, with an arrow as it goes to
              another page. */}
          <li>
            <Link
              href={WHATS_ON}
              onClick={openAtDay}
              data-see-all
              className="-mx-4 flex min-h-12 items-center gap-2 px-4 py-3 text-body font-semibold text-foreground focus-visible:-outline-offset-2"
            >
              <span className="min-w-0 flex-1 break-words">
                {MESSAGES.spine.seeAll(soon.count, when)}
              </span>
              <IconArrowRight aria-hidden className="size-5 shrink-0" />
            </Link>
          </li>
        </Panel>
      ) : (
        <Empty className="pt-6">
          <EmptyHeader>
            {/* The bare mark: on a filled tile it read as a button (the council, 2026-11-13). */}
            <EmptyMedia>
              <IconMoon aria-hidden className="size-7 text-muted-foreground" />
            </EmptyMedia>
            <EmptyTitle>
              {bare
                ? MESSAGES.spine.empty.season.title
                : afterHero
                  ? MESSAGES.spine.empty.nothingElse.title
                  : MESSAGES.spine.empty.today.title}
            </EmptyTitle>
            {bare && <EmptyDescription>{MESSAGES.spine.empty.season.line}</EmptyDescription>}
          </EmptyHeader>
        </Empty>
      )}
    </section>
  );
}

/** A day ahead as the tile says it: its weekday within the week ("Mon"), else "28 Dec". */
function nearDayName(date: string, now: Date): string {
  const [weekday, day, month] = dayText(date).split(' ');
  const week = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 7);
  return date < isoDay(week) ? weekday! : `${day} ${month}`;
}

/**
 * The hub's Shortlist section: its header alone, as it has no rows of its own (a panel wraps
 * rows only). Under its label, how many concerts the rasika Shortlisted and when: today's by
 * slot, the near ones in full ink as a row says them, the days ahead by day.
 */
function ShortlistSection({
  shortlisted,
  notes,
  now,
}: {
  shortlisted: Concert[];
  notes: Notes;
  now: Date;
}) {
  const parts: { text: string; near: boolean }[] = [];
  const today = isoDay(now);
  for (const day of shortlistDays(shortlisted)) {
    if (day.date === today) {
      for (const slot of day.slots) {
        const later = slot.filter((concert) => !underWay(concert, notes, now));
        const on = slot.length - later.length;
        if (on > 0) parts.push({ text: MESSAGES.spine.onNowCount(on), near: true });
        const ahead = later.length;
        // Said by the first still to start, not by one of the slot already under way.
        const first = later[0];
        if (!first) continue;
        const minutes = minutesTo(first, now);
        if (minutes !== null) {
          parts.push({ text: MESSAGES.spine.inCount(ahead, minutes), near: true });
        } else {
          parts.push({
            text: first.startTime
              ? MESSAGES.spine.at(ahead, timeText(first.startTime))
              : MESSAGES.spine.onDay(ahead, MESSAGES.season.today),
            near: false,
          });
        }
      }
    } else {
      const count = day.slots.reduce((sum, slot) => sum + slot.length, 0);
      parts.push({
        text:
          day.date === tomorrowOf(now)
            ? MESSAGES.spine.tomorrowCount(count)
            : MESSAGES.spine.onDay(count, nearDayName(day.date, now)),
        near: false,
      });
    }
  }
  // Three parts at most; the rest as one mark, so the line stays one line.
  const said = parts.slice(0, 3);
  return (
    <section aria-labelledby="hub-shortlist">
      <SectionHeader
        id="hub-shortlist"
        label={MESSAGES.tabs.shortlist}
        href="/shortlist"
        count={shortlisted.length}
        line={
          shortlisted.length === 0 ? (
            MESSAGES.spine.nothingYet
          ) : (
            <>
              {said.map((part, i) => (
                <Fragment key={i}>
                  {i > 0 && ' · '}
                  {part.near ? (
                    // Live, in 600 ink (foundations' emphasis rule).
                    <span className="font-semibold text-foreground">{part.text}</span>
                  ) : (
                    part.text
                  )}
                </Fragment>
              ))}
              {parts.length > said.length && ' …'}
            </>
          )
        }
      />
    </section>
  );
}
