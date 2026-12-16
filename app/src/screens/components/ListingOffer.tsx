// A blank Concert offers its listings (G; docs/design/log-entry.md, decided by the user on
// 2026-11-22). On a Concert Season's + made, while it has no Artist and no Sabha, its empty
// middle holds "Is it one of these?": up to four of the Schedule's listings near the Concert's
// own date and time, as What's on draws them, the rasika's Shortlisted ones first. A row tapped
// fills the Concert from its listing, as "I'm here" does (screens/listing-event.ts). The rows are
// worked out when the page opens and when its date or time changes, never re-sorted under the
// thumb. Nothing here waits for the network: it reads only the stored Schedule. Its search went
// (the Maintainer, 2026-12-03): a blank Concert is started from What's on now, and its back
// chevron goes there.

import { IconPlus, IconSearch } from '@tabler/icons-react';
import { useState, type ReactNode } from 'react';
import { cn } from '@/lib/utils';
import { eventStart } from '../../store/logging-note';
import { timeText } from '../format';
import { addTarget, attemptOf } from '../listing-event';
import { MESSAGES } from '../messages';
import { isNow, nearListings } from '../near-listings';
import { underWay, type Concert } from '../spine';
import { useSeason } from '../use-season';
import { ConcertRow } from './ConcertRow';
import { NotSavedLine } from './feedback';
import { Panel, SectionHeader, useNow } from './layout';
import { ActionRow } from './rows';

/** A quiet Action row: its mark on the 24px column, its words in `body`, muted, regular weight. */
export function QuietAction({
  mark,
  children,
  onClick,
  className,
}: {
  mark: 'search' | 'plus';
  children: string;
  onClick(): void;
  className?: string;
}) {
  const Mark = mark === 'search' ? IconSearch : IconPlus;
  return (
    <ActionRow onClick={onClick} className={cn('font-normal text-muted-foreground', className)}>
      <Mark aria-hidden className="size-5 shrink-0" />
      {children}
    </ActionRow>
  );
}

interface Shown {
  key: string;
  rows: Concert[];
  /** The Concert's time was the clock's when the rows were worked out. */
  now: boolean;
}

/**
 * The offer, for the blank Concert's date and time as entered. `before` is what stands in the
 * empty middle when no listing is near ("No Items yet").
 */
export function ListingOffer({
  date,
  startTime,
  hasItems,
  onFill,
  before,
}: {
  date: string;
  startTime: string | null;
  hasItems: boolean;
  onFill(concert: Concert): void;
  before: ReactNode;
}) {
  const season = useSeason();
  const clock = useNow();
  const key = `${date} ${startTime ?? ''}`;
  // Worked out once for each date and time, so nothing moves under the thumb.
  const [shown, setShown] = useState<Shown | null>(null);
  if (season && shown?.key !== key) {
    const at = eventStart({ date, startTime });
    setShown({
      key,
      rows: at ? nearListings(season.all, at) : [],
      now: at !== null && isNow(at, new Date()),
    });
  }
  const rows = shown?.key === key ? shown.rows : [];
  const attempts = rows
    .map((concert) => attemptOf(concert.key))
    .filter((id): id is string => id !== null)
    .map(addTarget);

  // Read in a moment from the phone: nothing shows meanwhile, so "No Items yet" never flashes
  // before the section takes its place.
  if (!season) return null;
  if (rows.length === 0) return hasItems ? null : before;
  return (
    // 24px under the title block, as the Items are (foundations, 2026-11-16).
    <section aria-labelledby="offer" className="mt-6">
      <SectionHeader
        id="offer"
        label={MESSAGES.offer.title}
        // Under the title only when the Concert's time isn't now (the Maintainer, 2026-12-03: the
        // rows show their times, and a row looks like it can be tapped).
        line={shown?.now ? undefined : MESSAGES.offer.near(timeText(startTime!))}
      />
      <Panel>
        {rows.map((concert) => (
          <ConcertRow
            key={concert.key}
            concert={concert}
            on={season ? underWay(concert, season.notes, clock) : false}
            onOpen={onFill}
          />
        ))}
      </Panel>
      <NotSavedLine targets={attempts} />
    </section>
  );
}
