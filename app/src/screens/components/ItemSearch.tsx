// Item search: songs, Ragas and Composers, narrowed by a pinned Raga and Composer
// (docs/design/search.md; docs/design/item-search-filter.md). The new Item's page and the
// Composition sheet share it.
//
// A Raga tapped is saved to the Item, as before, and the search stays open, narrowed to its
// songs; a Composer tapped only narrows. Each is a pinned row, its name, its kind word and a
// check, as What's on's picks: a tap unticks it, and it stays in place, unticked, until the
// search closes. Unticking the Raga only widens the search: it stays saved on the Item.

import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { SearchResult } from '../../catalog/search';
import { useCatalog } from '../../catalog/use-catalog';
import type { ItemPick, SpecialForm } from '../../store/items';
import { MESSAGES } from '../messages';
import type { Target } from '../save-feedback';
import { Chip, DockedSearch, FixedRow, type SearchRow } from './DockedSearch';
import { Saved } from './feedback';
import { pinKey, pinName, ticked, withPin, type Narrowing, type Pin } from './item-search-pins';
import { ListRowBody, ROW_SHAPE } from './rows';

/** For 500ms after the narrowed search appears, a tap on a result does nothing (§2). */
const GUARD_MS = 500;

/**
 * The search, once per keystroke or change of filter, not per render; turning its results into
 * rows is cheap. A few more than shown, as pinned names are left out of them.
 */
function useResults(
  typed: string,
  raga: string | undefined,
  composer: string | undefined,
  extra: number,
) {
  const catalog = useCatalog();
  return useMemo(
    () =>
      catalog.status === 'ready' && typed
        ? catalog.index.search(typed, 12 + extra, { raga, composer })
        : [],
    [catalog, typed, raga, composer, extra],
  );
}

/** Taps on results do nothing until the guard runs out. */
function useGuard() {
  const until = useRef(0);
  return useMemo(
    () => ({
      arm: () => {
        until.current = Date.now() + GUARD_MS;
      },
      held: () => until.current > Date.now(),
    }),
    [],
  );
}

/** One search result as a row: "Raga · Composer · Tala" under a song, a kind word otherwise. */
function resultRow(result: SearchResult, onTap: (result: SearchResult) => void): SearchRow {
  if (result.kind === 'raga') {
    return {
      key: `raga:${result.raga.key}`,
      title: result.raga.display,
      // The kind word says enough; one line, so a list of Ragas stays short.
      badge: MESSAGES.itemSearch.raga,
      onPick: () => onTap(result),
    };
  }
  if (result.kind === 'composer') {
    return {
      key: `composer:${result.composer.key}`,
      title: result.composer.display,
      badge: MESSAGES.itemSearch.composer,
      onPick: () => onTap(result),
    };
  }
  const { song } = result;
  const raga = song.raga?.display ?? (song.ragamalika.length > 0 ? 'Ragamalika' : null);
  return {
    key: `song:${song.kritiId}`,
    title: song.title,
    // As today, even where the pins say the same (the user, 2026-11-25).
    line: [raga, song.composer?.display, song.tala?.display].filter(Boolean).join(' · '),
    onPick: () => onTap(result),
  };
}

const SPECIAL: { form: SpecialForm; label: string }[] = [
  { form: 'rtp', label: 'RTP' },
  { form: 'viruttam', label: 'Viruttam / Slokam' },
  { form: 'medley', label: 'Medley' },
];

/** The search over songs, Ragas and Composers, with its pinned rows (design D7, D13). */
export function ItemSearch({
  query,
  onQuery,
  onPick,
  narrowing,
  onNarrowing,
  ragaSaved,
  autoFocus,
  held = false,
  on = 'page',
}: {
  query: string;
  onQuery(query: string): void;
  /** A song, a Raga, a form, "?" or typed text: what the Item is made from, or repicked to. */
  onPick(pick: ItemPick): void;
  narrowing: Narrowing;
  onNarrowing(next: Narrowing): void;
  /** The save a pinned Raga's highlight follows. */
  ragaSaved?: Target | Target[];
  autoFocus?: boolean;
  /** A first pick is being written: results do nothing, so no second pick is lost. */
  held?: boolean;
  /** The new Item's page, or the Composition sheet. */
  on?: 'page' | 'sheet';
}) {
  const catalog = useCatalog();
  const typed = query.trim();
  const raga = ticked(narrowing, 'raga')?.raga ?? null;
  const composer = ticked(narrowing, 'composer')?.composer ?? null;
  const within = MESSAGES.itemSearch.within(raga?.display ?? null, composer?.display ?? null);
  const ragaKey = raga?.key;
  const composerKey = composer?.key;
  const found = useResults(typed, ragaKey, composerKey, narrowing.pins.length);
  // Until the whole catalog's index is built, the titles starting with what is typed.
  const early = catalog.status === 'ready' && !catalog.whole;
  // Whenever the filter changes, the list changes under the thumb: arm the guard. Opened
  // narrowed, too; opened plain, there is nothing to guard. Likewise when the whole index takes
  // over from the early search with something typed.
  const guard = useGuard();
  const wasEarly = useRef(early);
  // Before the new rows are on the screen, so none can be tapped ahead of it.
  useLayoutEffect(() => {
    if (wasEarly.current && !early && typed) guard.arm();
    wasEarly.current = early;
  }, [early, typed, guard]);
  const armWith = `${ragaKey ?? ''}|${composerKey ?? ''}`;
  const armedFor = useRef<string | null>(null);
  useEffect(() => {
    if (armedFor.current !== null || armWith !== '|') guard.arm();
    armedFor.current = armWith;
  }, [armWith, guard]);
  // A pinned Raga or Composer is not repeated in the results.
  const pinned = new Set(narrowing.pins.map((pin) => `${pin.kind}:${pinKey(pin)}`));
  const shown = found
    .filter((result) => {
      if (result.kind === 'raga') return !pinned.has(`raga:${result.raga.key}`);
      if (result.kind === 'composer') return !pinned.has(`composer:${result.composer.key}`);
      return true;
    })
    .slice(0, 12);
  // Songs lacking a typed word, when none has them all: plain rows, but none is the best match, so
  // Enter still uses what was typed (docs/design/search-words.md §8).
  const near = shown.some((result) => result.kind === 'song' && result.near);

  // What screen readers hear once: a Raga saved, a filter off. Set after the region is drawn,
  // so it is announced.
  const [spoken, setSpoken] = useState('');
  useEffect(() => {
    if (!narrowing.said) return;
    const timer = setTimeout(() => setSpoken(narrowing.said), 100);
    return () => clearTimeout(timer);
  }, [narrowing]);

  const tap = (result: SearchResult) => {
    if (held || guard.held()) return;
    if (result.kind === 'song') {
      onPick({ kind: 'song', song: result.song });
      return;
    }
    // A Raga is saved and narrows; a Composer only narrows. Either clears the box.
    const pin: Pin =
      result.kind === 'raga'
        ? { kind: 'raga', raga: result.raga, on: true }
        : { kind: 'composer', composer: result.composer, on: true };
    onNarrowing({
      pins: withPin(narrowing.pins, pin),
      picked: true,
      said:
        result.kind === 'raga'
          ? MESSAGES.itemSearch.ragaSaved(result.raga.display)
          : MESSAGES.itemSearch.filterOn(result.composer.display),
    });
    onQuery('');
    if (result.kind === 'raga') onPick({ kind: 'raga', raga: result.raga });
  };

  const toggle = (pin: Pin) => {
    const next = { ...pin, on: !pin.on } as Pin;
    onNarrowing({
      ...narrowing,
      pins: narrowing.pins.map((p) => (p === pin ? next : p)),
      said: next.on
        ? MESSAGES.itemSearch.filterOn(pinName(pin))
        : pin.kind === 'raga'
          ? MESSAGES.itemSearch.ragaStillSaved(pin.raga.display)
          : MESSAGES.itemSearch.filterOff,
    });
  };

  const results = shown.map((result) => resultRow(result, tap));
  const narrowed = within !== '';
  const pinRows: ReactNode = narrowing.pins.length > 0 && (
    // A pinned row itself, so it takes the hairline over it when "? Don't know" is above it
    // (app.css), as the pins inside it take one between them.
    <ul aria-label={MESSAGES.itemSearch.filters} className="pinned-row flex flex-col">
      {narrowing.pins.map((pin) => {
        const kind = pin.kind === 'raga' ? MESSAGES.itemSearch.raga : MESSAGES.itemSearch.composer;
        const row = (
          // A List row: its name, its kind word, then its check, as What's on's picks.
          // Unticked, the check's room is kept, so the kind word doesn't move.
          <button
            type="button"
            aria-pressed={pin.on}
            aria-label={MESSAGES.itemSearch.pin(pinName(pin), kind)}
            onClick={() => toggle(pin)}
            // As a toggle: the box keeps its focus, so the keyboard stays up.
            onPointerDown={(event) => event.preventDefault()}
            className={ROW_SHAPE}
          >
            <ListRowBody title={pinName(pin)} kindWord={kind} checked={pin.on} />
          </button>
        );
        return (
          <li key={pin.kind} className="pinned-row">
            {pin.kind === 'raga' && ragaSaved ? <Saved target={ragaSaved}>{row}</Saved> : row}
          </li>
        );
      })}
    </ul>
  );

  return (
    <>
      <p aria-live="polite" className="sr-only">
        {spoken}
      </p>
      <DockedSearch
        label={MESSAGES.itemSearch.label}
        placeholder={
          narrowed
            ? MESSAGES.itemSearch.narrowedPlaceholder(within)
            : MESSAGES.itemSearch.placeholder
        }
        query={query}
        onQueryChange={onQuery}
        autoFocus={autoFocus}
        on={on}
        note={catalog.status === 'missing' ? MESSAGES.search.noCatalog : null}
        noMatch={catalog.status === 'ready' && !early}
        shade={!near}
        within={narrowed ? within : undefined}
        resultsLabel={narrowed ? MESSAGES.itemSearch.resultsLabel(within) : undefined}
        onSubmit={() => {
          if (held) return;
          if (shown[0] && !near) tap(shown[0]);
          else if (typed) onPick({ kind: 'typed', text: typed });
        }}
        pinned={
          <>
            {!narrowing.picked && (
              <>
                {/* One row, scrolling sideways when the chips don't fit (large text, a narrow
                    phone, Android's text zoom), so the results keep their room. The padding,
                    taken back by the margin, keeps the focus rings inside the scrolling box. The
                    hairline under them sits the chips' own 8px gap below them (walkthrough P5).
                    Their outlines on the 8px edge, their words on the 24px column (the
                    Maintainer, 2026-11-20). */}
                <div className="-mx-5 -mt-1 mb-1 flex gap-2 overflow-x-auto overscroll-x-contain p-1">
                  {SPECIAL.map(({ form, label }) => (
                    <Chip
                      key={form}
                      className="shrink-0 whitespace-nowrap"
                      onClick={() => onPick({ kind: 'form', form })}
                    >
                      {label}
                    </Chip>
                  ))}
                </div>
                <FixedRow onClick={() => onPick({ kind: 'unknown' })}>? Don’t know</FixedRow>
              </>
            )}
            {pinRows}
          </>
        }
        typedRow={
          typed && (
            <FixedRow onClick={() => onPick({ kind: 'typed', text: typed })}>
              Use what I typed: “{typed}”
            </FixedRow>
          )
        }
        results={results}
      />
    </>
  );
}
