// What Recap shows: the season's cards in a pile (Pile.tsx), and the dates behind the calendar at
// the top right (plan.md DD5; the Maintainer, 30 Dec 2026). The file's name puts it and what only it
// uses in the second download (precache-phases.ts).

import { IconCalendar } from '@tabler/icons-react';
import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Redirect } from 'wouter';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Empty, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty';
import { useCatalog } from '../catalog/use-catalog';
import { handOverFile } from '../screens/components/hand-over';
import { SheetFrame } from '../screens/components/sheet-frame';
import { dayText } from '../screens/format';
import { MESSAGES } from '../screens/messages';
import { TAB_ROOT } from '../screens/nav';
import { cardsFor } from './cards';
import { countFigures } from './figures';
import { readLog } from './log';
import { Pile } from './Pile';
import { releasePictures } from './picture';
import { RECAP_OPENS_AT, rangeText, suggestedRange, within, type Range } from './range';

const WORDS = MESSAGES.recap;

export function Recap({
  corner,
  titleId,
}: {
  /** The top bar's right, where the calendar goes. */
  corner: HTMLElement | null;
  /** The page's title, which names the pile. */
  titleId: string;
}) {
  const log = useLiveQuery(() => readLog());
  const catalog = useCatalog();
  // The dates chosen, as picked: null is the season suggested.
  const [chosen, setChosen] = useState<Range | null>(null);
  useEffect(() => releasePictures, []);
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

  if (waiting) return null;
  // Reached by its address, or an Event deleted since: not open yet, as the Diary's card says.
  if (!range || !suggested) return <Redirect to={TAB_ROOT.diary} replace />;
  const inSeason = log.filter(({ event }) => within(event.date, suggested)).length;
  if (inSeason < RECAP_OPENS_AT) return <Redirect to={TAB_ROOT.diary} replace />;
  const cards = figures ? cardsFor(figures) : [];
  return (
    <>
      {corner &&
        createPortal(
          <Dates range={range} chosen={chosen} suggested={suggested} onChoose={setChosen} />,
          corner,
        )}
      {!figures && <Nothing />}
      {figures && (
        <Pile
          cards={cards}
          figures={figures}
          turnTo={chosen}
          labelledBy={titleId}
          onShare={(file) => void share(file)}
        />
      )}
    </>
  );
}

/** Where the pile would be: nothing heard in the dates chosen. */
const Nothing = () => (
  <Empty className="flex-1 pb-24">
    <EmptyHeader>
      <EmptyMedia variant="icon">
        <IconCalendar aria-hidden />
      </EmptyMedia>
      <EmptyTitle>{WORDS.noEvents}</EmptyTitle>
    </EmptyHeader>
  </Empty>
);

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
            size="icon"
            className="rounded-xl border-0"
            aria-label={`${WORDS.chooseDates}: ${rangeText(range)}`}
          >
            <IconCalendar aria-hidden className="size-6" />
          </Button>
        </DropdownMenuTrigger>
        {/* Opaque: it opens over the first card, whose stripes would show through the words. */}
        <DropdownMenuContent align="end" className="bg-popover">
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
