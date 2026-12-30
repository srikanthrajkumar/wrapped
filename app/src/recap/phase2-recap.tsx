// The Recap page under its heading: four totals, the dates in a menu, then the cards, each with
// its own Share (plan.md DD5; the Maintainer, 25 Dec 2026). The file's name puts it and what only
// it uses in the second download (precache-phases.ts).

import { IconCalendar, IconChevronDown, IconMusic, IconShare2 } from '@tabler/icons-react';
import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Redirect } from 'wouter';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@/components/ui/empty';
import { useCatalog } from '../catalog/use-catalog';
import { handOverFile } from '../screens/components/hand-over';
import { useKeptScroll } from '../screens/components/layout';
import { SheetFrame } from '../screens/components/sheet-frame';
import { dayText } from '../screens/format';
import { MESSAGES } from '../screens/messages';
import { TAB_ROOT } from '../screens/nav';
import { cardsFor } from './cards';
import type { Card } from './cards/card';
import { releaseCloth } from './cloth';
import { countFigures } from './figures';
import type { Figures } from './figures-types';
import { howMany, wordFor } from './kinds';
import { readLog } from './log';
import { makePicture, type Picture } from './picture';
import { RECAP_OPENS_AT, rangeText, suggestedRange, within, type Range } from './range';

const WORDS = MESSAGES.recap;

export function Recap() {
  const log = useLiveQuery(() => readLog());
  const catalog = useCatalog();
  // The dates chosen, as picked: null is the season suggested.
  const [chosen, setChosen] = useState<Range | null>(null);
  useEffect(() => releaseCloth, []);
  // One at a time on the whole page: a second while the share sheet is opening would be refused, and
  // fall to a download.
  const sharing = useRef(false);
  const share = async (file: File) => {
    if (sharing.current) return;
    sharing.current = true;
    await handOverFile(file).finally(() => (sharing.current = false));
  };

  const suggested = useMemo(
    () => suggestedRange((log ?? []).map(({ event }) => event.date)),
    [log],
  );
  const range = useMemo(() => {
    if (!chosen || chosen.from <= chosen.to) return chosen ?? suggested;
    return { from: chosen.to, to: chosen.from };
  }, [chosen, suggested]);
  const book = catalog.status === 'ready' ? catalog.catalog : null;
  const waiting = log === undefined || catalog.status === 'loading';
  const figures = useSame(
    useMemo(
      () =>
        waiting || !range
          ? null
          : countFigures(
              log.filter(({ event }) => within(event.date, range)),
              book,
            ),
      [waiting, log, range, book],
    ),
  );

  useKeptScroll(!waiting);

  if (waiting) return null;
  // Reached by its address, or an Event deleted since: not open yet, as the Diary's card says.
  if (!range || !suggested) return <Redirect to={TAB_ROOT.diary} replace />;
  const inSeason = log.filter(({ event }) => within(event.date, suggested)).length;
  if (inSeason < RECAP_OPENS_AT) return <Redirect to={TAB_ROOT.diary} replace />;
  const cards = figures ? cardsFor(figures) : [];
  return (
    <>
      {figures && <Totals figures={figures} />}
      {/* In one place whatever the dates hold, so its sheet stays open while they are chosen. */}
      <Dates range={range} chosen={chosen} suggested={suggested} onChoose={setChosen} />
      {!figures && <Nothing icon={<IconCalendar aria-hidden />} title={WORDS.noEvents} />}
      {figures && cards.length === 0 && (
        <Nothing
          icon={<IconMusic aria-hidden />}
          title={chosen ? WORDS.noCardsThen : WORDS.noCards.title}
          line={chosen ? undefined : WORDS.noCards.line}
        />
      )}
      {figures && cards.length > 0 && (
        <ul className="mt-4 flex flex-col gap-10">
          {cards.map((card, i) => (
            <CardItem
              key={card.id}
              card={card}
              figures={figures}
              onShare={share}
              place={WORDS.place(i + 1, cards.length)}
            />
          ))}
        </ul>
      )}
    </>
  );
}

/** Where the cards would be: nothing heard in the dates, or too little logged for any card. */
function Nothing({ icon, title, line }: { icon: ReactNode; title: string; line?: string }) {
  return (
    <Empty className="flex-1 pb-24">
      <EmptyHeader>
        <EmptyMedia variant="icon">{icon}</EmptyMedia>
        <EmptyTitle>{title}</EmptyTitle>
        {line && <EmptyDescription>{line}</EmptyDescription>}
      </EmptyHeader>
    </Empty>
  );
}

/** The same object while it says the same, so a write that changes no figure redraws no card. */
function useSame<T>(value: T): T {
  const [kept, setKept] = useState({ value, text: '' });
  const text = useMemo(() => JSON.stringify(value) ?? '', [value]);
  if (text !== kept.text) {
    setKept({ value, text });
    return value;
  }
  return kept.value;
}

/** Each total there is: a zero says nothing. */
function Totals({ figures }: { figures: Figures }) {
  const all: [number, string][] = [
    [howMany(figures.heard), wordFor(figures.heard)],
    [figures.ragas.length, 'raga'],
    [figures.items, 'item'],
    [figures.composers.length, 'composer'],
  ];
  const totals = all.filter(([count]) => count > 0);
  return (
    <p className="mt-4 flex flex-wrap gap-x-6 text-display font-bold tabular-nums max-[359px]:text-heading">
      {totals.map(([count, word]) => (
        // Beside each other while the line has room; in very large type the word goes under.
        <span key={word}>
          {count}{' '}
          <span className="font-semibold text-muted-foreground">{WORDS.total(count, word)}</span>
        </span>
      ))}
    </p>
  );
}

/** The dates Recap covers, as a menu: this season, or dates of the rasika's own (FR-029). */
function Dates({
  range,
  chosen,
  suggested,
  onChoose,
}: {
  range: Range;
  chosen: Range | null;
  suggested: Range;
  onChoose(range: Range | null): void;
}) {
  const [picking, setPicking] = useState(false);
  const picked = chosen ?? suggested;
  const button = useRef<HTMLButtonElement>(null);
  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            ref={button}
            variant="ghost"
            className="-ml-2 gap-1 self-start rounded-xl border-0 px-2 font-normal text-muted-foreground"
          >
            {rangeText(range)}
            <IconChevronDown aria-hidden className="size-[18px]" />
          </Button>
        </DropdownMenuTrigger>
        {/* Opaque: it opens over the first card, whose stripes would show through the words. */}
        <DropdownMenuContent align="start" className="bg-popover">
          <DropdownMenuRadioGroup value={chosen ? 'chosen' : 'season'}>
            {/* Sized as the menu's other items are (components/ui/dropdown-menu.tsx). */}
            <DropdownMenuRadioItem
              value="season"
              onSelect={() => onChoose(null)}
              className="min-h-12 px-3 pr-9 text-body"
            >
              {WORDS.thisSeason}
            </DropdownMenuRadioItem>
            <DropdownMenuRadioItem
              value="chosen"
              onSelect={() => setPicking(true)}
              className="min-h-12 px-3 pr-9 text-body"
            >
              {WORDS.chooseDates}
            </DropdownMenuRadioItem>
          </DropdownMenuRadioGroup>
        </DropdownMenuContent>
      </DropdownMenu>
      <SheetFrame
        open={picking}
        onOpenChange={setPicking}
        title={WORDS.chooseDates}
        returnTo={button}
      >
        <div className="flex flex-col gap-4">
          <DateField
            label={WORDS.from}
            date={picked.from}
            onChange={(from) => onChoose({ ...picked, from })}
          />
          <DateField
            label={WORDS.to}
            date={picked.to}
            onChange={(to) => onChoose({ ...picked, to })}
          />
        </div>
      </SheetFrame>
    </>
  );
}

/** A date with the phone's own picker, as on a concert's page (EventScreen.tsx). */
function DateField({
  label,
  date,
  onChange,
}: {
  label: string;
  date: string;
  onChange(date: string): void;
}) {
  return (
    <label className="flex flex-col gap-1">
      <span className="text-sub text-muted-foreground">{label}</span>
      <span className="fill-edge relative flex min-h-12 items-center justify-between gap-2 rounded-fill bg-secondary px-4 text-body has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-ring">
        <span aria-hidden>
          {dayText(date)} {date.slice(0, 4)}
        </span>
        <IconCalendar aria-hidden className="-mr-[3px] size-5 shrink-0 text-muted-foreground" />
        <input
          type="date"
          required
          defaultValue={date}
          onChange={(event) => event.target.value && onChange(event.target.value)}
          className="absolute inset-0 opacity-0"
        />
      </span>
    </label>
  );
}

/** Whether the element is on screen or within a screen of it. */
function useNear(node: HTMLElement | null): boolean {
  const [near, setNear] = useState(false);
  useEffect(() => {
    if (!node) return;
    const observer = new IntersectionObserver(
      (entries) => setNear(entries.at(-1)!.isIntersecting),
      { rootMargin: '100% 0px' },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [node]);
  return near;
}

interface Shown extends Picture {
  of: Figures;
  url: string;
}

/**
 * A card, drawn as it nears the screen. The canvas shows it as soon as it is drawn; the picture
 * then takes its place, and the canvas's memory (8 MB) is let go. Share waits for the picture, so
 * the phone's share sheet opens straight from the tap. When the log changes, the last picture
 * stays until the new one is drawn over it. One that can't be drawn has Try again in Share's place.
 */
function CardItem({
  card,
  figures,
  onShare,
  place,
}: {
  card: Card;
  figures: Figures;
  onShare(file: File): Promise<void>;
  place: string;
}) {
  const [box, setBox] = useState<HTMLLIElement | null>(null);
  const near = useNear(box);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [shown, setShown] = useState<Shown | null>(null);
  const ready = shown?.of === figures;
  /** The figures it couldn't be drawn for. */
  const [failed, setFailed] = useState<Figures | null>(null);
  const stuck = !ready && failed === figures;

  useEffect(() => {
    if (!near || ready || stuck) return;
    const surface = canvas.current!;
    const wanted = new AbortController();
    makePicture(surface, card, figures, wanted.signal).then(
      (picture) => {
        // Kept even when scrolled past by now: it is made, and still what the card says.
        if (!picture || !surface.isConnected) return;
        setShown({ ...picture, of: figures, url: URL.createObjectURL(picture.file) });
      },
      (error: unknown) => {
        console.error('card not drawn', error);
        surface.width = surface.height = 0;
        if (!wanted.signal.aborted) setFailed(figures);
      },
    );
    return () => wanted.abort();
  }, [near, ready, stuck, card, figures]);

  const url = shown?.url;
  useEffect(() => (url ? () => URL.revokeObjectURL(url) : undefined), [url]);

  const title = card.title(figures);
  return (
    <li ref={setBox} data-card={card.id} className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-4">
        <span className="text-sub text-muted-foreground tabular-nums">{place}</span>
        {stuck ? (
          <Button
            className="-mr-4 px-5"
            aria-label={`${WORDS.tryAgain}: ${title}`}
            onClick={() => setFailed(null)}
          >
            {WORDS.tryAgain}
          </Button>
        ) : (
          <Button
            className="-mr-4 px-5"
            aria-label={`${WORDS.share}: ${title}`}
            disabled={!ready}
            onClick={() => ready && void onShare(shown.file)}
          >
            <IconShare2 aria-hidden />
            {WORDS.share}
          </Button>
        )}
      </div>
      <h2 className="sr-only">{title}</h2>
      {/* The card's own ground until it is drawn, and a hairline that keeps its edge in dark. */}
      <Frame>
        {url && (
          <img
            src={url}
            alt=""
            className="absolute inset-0 size-full"
            onLoad={() => {
              const surface = canvas.current!;
              // The picture is on the page: the canvas over it can go.
              requestAnimationFrame(() => (surface.width = surface.height = 0));
            }}
          />
        )}
        <canvas ref={canvas} width={0} height={0} className="absolute inset-0 size-full" />
      </Frame>
      {/* What the picture says, for a screen reader. */}
      {shown && (
        <ul className="sr-only">
          {shown.said.map((line, i) => (
            <li key={i} lang={typeof line === 'string' ? undefined : line.lang}>
              {typeof line === 'string' ? line : line.text}
            </li>
          ))}
        </ul>
      )}
    </li>
  );
}

const Frame = ({ children }: { children: ReactNode }) => (
  <div
    aria-hidden
    className="fill-edge relative aspect-[9/16] w-[calc(100%+32px)] overflow-hidden rounded-fill bg-[#121011] after:pointer-events-none after:absolute after:inset-0 after:rounded-fill after:border after:border-border"
  >
    {children}
  </div>
);
