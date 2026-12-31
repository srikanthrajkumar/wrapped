// The Diary's Recap card (DESIGN.md "Diary", "The motif"): Silk, the app's mark, as a still field
// on a card at the Diary's top, once one concert is heard. Once five are, it opens Recap. Before
// that it says "Opens after five concerts", and a tap opens a small sheet saying what Recap will
// show. The field is painted once into a still canvas (motif/paint.ts), so scrolling the Diary
// costs nothing more than a picture (measured 2026-11-27: 1-2ms to paint at a 4x slowed CPU on
// software GL, the hub having compiled the shader already; no repaint and no dropped frame
// scrolling thirty concerts).

import { useEffect, useState } from 'react';
import { Link } from 'wouter';
import { Motif } from '../../motif/Motif';
import { howMany, wordFor, type Heard } from '../../recap/kinds';
import { MESSAGES } from '../messages';
import { RECAP } from '../nav';
import { loadRecap, loadRecapWhenIdle } from '../recap-part';
import { SheetFrame } from './sheet-frame';

const CARD =
  'fill-edge relative isolate mb-6 flex min-h-24 w-[calc(100%+32px)] items-end overflow-hidden rounded-fill bg-panel text-left transition-transform duration-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring active:scale-[0.985] motion-reduce:transition-none motion-reduce:active:scale-100';

/** `heard`: what Recap would open on, or null before it opens. */
export function RecapCard({ heard }: { heard: Heard | null }) {
  return heard === null ? <Before /> : <Open heard={heard} />;
}

function Open({ heard }: { heard: Heard }) {
  const count = howMany(heard);
  // Read ahead, so a tap opens it at once; a failure shows on the page, not here.
  useEffect(loadRecapWhenIdle, []);
  const load = () => void loadRecap().catch(() => undefined);
  return (
    <Link href={RECAP} data-recap="" className={CARD} onPointerDown={load} onFocus={load}>
      <Face line={`${count} ${MESSAGES.recap.total(count, wordFor(heard))}`} />
    </Link>
  );
}

function Before() {
  const [open, setOpen] = useState(false);
  return (
    <>
      {/* Spoken "Recap Opens after five concerts", a button that opens a dialog. */}
      <button
        type="button"
        aria-haspopup="dialog"
        data-recap=""
        onClick={() => setOpen(true)}
        className={CARD}
      >
        <Face line={MESSAGES.recap.opensAfter} />
      </button>
      <SheetFrame open={open} onOpenChange={setOpen} title={MESSAGES.recap.sheet.title}>
        <p className="text-muted-foreground">{MESSAGES.recap.sheet.lede}</p>
        <ul className="mt-3 mb-2 flex flex-col gap-2">
          {MESSAGES.recap.sheet.lines.map((line) => (
            <li key={line} className="flex gap-3">
              <span
                aria-hidden
                className="mt-2.5 size-1.5 shrink-0 rounded-full"
                style={{ background: 'var(--motif-rose)' }}
              />
              {line}
            </li>
          ))}
        </ul>
      </SheetFrame>
    </>
  );
}

/**
 * Silk, and the card's two lines. The words stand on the panel's own colour, rising over Silk from
 * the left, so they hold their contrast however the field falls; with large text the card grows
 * and the field with it.
 */
function Face({ line }: { line: string }) {
  return (
    <>
      <span aria-hidden className="absolute inset-0 -z-10 overflow-hidden">
        {/* Silk whole, as first launch's still field (390 by 675), turned on its side and
              scaled so its fold runs along the card (the Maintainer's pick, 2026-11-27): drawn
              to the card's own short box, the folds read as stripes. */}
        <span className="absolute top-1/2 left-1/2 block h-[675px] w-[390px] -translate-x-1/2 -translate-y-1/2 -rotate-90 scale-[0.62]">
          <Motif
            seed={{ kind: 'mark' }}
            soft={0.012}
            className="size-full animate-in duration-300 fade-in motion-reduce:animate-none"
          />
        </span>
      </span>
      <span aria-hidden className="recap-scrim-side absolute inset-0 -z-10" />
      <span className="flex flex-col p-4">
        <span className="text-title font-semibold">{MESSAGES.recap.title}</span>
        <span className="text-sub text-muted-foreground">{line}</span>
      </span>
    </>
  );
}
