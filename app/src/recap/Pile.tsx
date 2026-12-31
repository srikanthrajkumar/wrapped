// The pile (the Maintainer, 30 Dec 2026; DESIGN.md "Recap"): the season's cards one on another, the
// top one swiped sideways off it. The swipe is the browser's own sideways scrolling with snap, of an
// empty track as wide as the cards side by side; the cards stand still behind it and each scroll
// moves them, by transform and opacity alone. Nothing here is CSS scroll-driven animation,
// which iPhones have only from iOS 26.

import { IconChevronLeft, IconChevronRight, IconShare2 } from '@tabler/icons-react';
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type MouseEvent,
  type ReactNode,
  type RefObject,
} from 'react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { browserStorage } from '../browser-storage';
import { MESSAGES } from '../screens/messages';
import type { Card, Said } from './cards/card';
import { closedCloth, PARTS_BY } from './cloth';
import type { Figures } from './figures-types';
import { SCALE, letGo, makePicture, pileMoves, pileTurned, slowPhone } from './picture';
import { HINT_MS, HINT_WAIT_MS, NEAR, REDUCED, layOut, lean, place, type Box } from './pile-layout';

const WORDS = MESSAGES.recap;

/** How a card stands: drawn for these figures, its file ready or not, or failed. */
interface Made {
  of: Figures;
  said: Said[];
  file: File | null;
  failed: boolean;
}

const calm = () => window.matchMedia(REDUCED).matches;

/** The most of the hint that one frame may take: past this it is slowed down, not cut short. */
const FRAME_MS = 100;

/** On this phone alone: the cards have been swiped, or the hint that they can be was seen. */
const KNOWN = 'wrapped.recap-swipe-known';
const known = () => {
  try {
    return browserStorage()?.getItem(KNOWN) === '1';
  } catch {
    return false;
  }
};
const nowKnown = () => {
  try {
    if (!known()) browserStorage()?.setItem(KNOWN, '1');
  } catch {
    // Storage full or blocked: the hint plays again next time.
  }
};

export function Pile({
  cards,
  figures,
  turnTo,
  labelledBy,
  onShare,
}: {
  cards: readonly Card[];
  figures: Figures;
  /** A new value turns the pile back to its first card: the dates chosen. */
  turnTo: unknown;
  labelledBy: string;
  onShare(file: File): void;
}) {
  const port = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState<Box | null>(null);
  const [at, setAt] = useState(0);
  const top = Math.min(at, cards.length - 1);
  /** The card on top, for what runs outside a render. */
  const now = useRef(0);
  const [made, setMade] = useState<Partial<Record<Card['id'], Made>>>({});
  const set = useCallback(
    (id: Card['id'], next: Made) => setMade((all) => ({ ...all, [id]: next })),
    [],
  );

  const layers = useRef<(HTMLElement | null)[]>([]);
  /** How far the hint leans the top card, over what the scroll says: never a change of card. */
  const leaning = useRef(0);
  /** Put every card where the scroll says. */
  const lay = useCallback(() => {
    const node = port.current;
    // Turned on its side, the screen scrolls the track before it is measured again: not a swipe.
    if (!node || !box || node.clientWidth !== box.width) return;
    const p = Math.min(Math.max(node.scrollLeft / box.width, 0), cards.length - 1);
    const k = Math.round(p);
    now.current = k;
    setAt(k);
    layers.current.forEach((card, i) => card && place(card, i - p - leaning.current, box, calm()));
  }, [box, cards.length]);
  /** The card asked for by a button or a key, so quick presses add up. */
  const goal = useRef<number | null>(null);
  // A new size moves every card's place in the track: stay on the one on top, or go where it was going.
  const resized = useRef(false);
  useLayoutEffect(() => {
    if (!box) return;
    const to = goal.current ?? now.current;
    port.current!.scrollTo({ left: to * box.width, behavior: 'instant' });
    resized.current = to > 0;
  }, [box]);
  useLayoutEffect(lay);

  useLayoutEffect(() => {
    const node = port.current!;
    const measure = () => {
      const { clientWidth, clientHeight } = node;
      setBox((was) =>
        was?.width === clientWidth && was.height === clientHeight
          ? was
          : layOut(clientWidth, clientHeight),
      );
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  // Zoomed in to read a card, a finger moves the page about, not the pile.
  useEffect(() => {
    const view = window.visualViewport;
    if (!view) return;
    let zoomed = false;
    const onZoom = () => {
      // Said of any change to the window, a browser's bar sliding away among them.
      if (view.scale > 1.01 === zoomed) return;
      zoomed = !zoomed;
      const node = port.current!;
      node.style.pointerEvents = zoomed ? 'none' : '';
      // The two fingers may have pulled at the top card first.
      node.scrollTo({ left: now.current * node.clientWidth, behavior: 'instant' });
    };
    view.addEventListener('resize', onZoom);
    return () => view.removeEventListener('resize', onZoom);
  }, []);
  const turned = useRef(turnTo);
  useLayoutEffect(() => {
    if (turned.current === turnTo) return;
    turned.current = turnTo;
    port.current!.scrollTo({ left: 0, behavior: 'instant' });
  }, [turnTo]);

  useEffect(() => {
    const node = port.current!;
    let frame = 0;
    let quiet: ReturnType<typeof setTimeout> | undefined;
    const still = () => {
      clearTimeout(quiet);
      pileMoves(false);
      if (goal.current === now.current) goal.current = null;
    };
    const atRest = () => {
      lay();
      still();
      // Its size changed as it came to rest, Chromium can leave the pile between two cards.
      const left = now.current * node.clientWidth;
      if (resized.current && Math.abs(node.scrollLeft - left) > 0.5)
        node.scrollTo({ left, behavior: 'instant' });
      resized.current = false;
    };
    const onScroll = () => {
      pileMoves(true);
      // Safari before 26.2 never says that a scroll has ended.
      clearTimeout(quiet);
      quiet = setTimeout(still, 400);
      frame ||= requestAnimationFrame(() => {
        frame = 0;
        lay();
      });
    };
    /** By hand, it goes where the hand says. */
    const onHand = () => {
      goal.current = null;
    };
    const passive = { passive: true };
    node.addEventListener('scroll', onScroll, passive);
    node.addEventListener('scrollend', atRest);
    node.addEventListener('touchstart', onHand, passive);
    node.addEventListener('wheel', onHand, passive);
    return () => {
      node.removeEventListener('scroll', onScroll);
      node.removeEventListener('scrollend', atRest);
      node.removeEventListener('touchstart', onHand);
      node.removeEventListener('wheel', onHand);
      cancelAnimationFrame(frame);
      clearTimeout(quiet);
      pileMoves(false);
    };
  }, [lay]);

  const go = useCallback(
    (to: number) => {
      const node = port.current;
      if (!node || !box) return;
      const next = Math.min(Math.max(to, 0), cards.length - 1);
      const from = now.current;
      if (next === from && goal.current === null) return;
      goal.current = next;
      const reduced = calm();
      node.scrollTo({ left: next * box.width, behavior: reduced ? 'instant' : 'smooth' });
      if (reduced) {
        lay();
        // Off the pile, or back on it, by fading alone.
        const fades = layers.current[Math.min(from, next)];
        const shown = { visibility: 'visible' };
        const [start, end] = next > from ? [1, 0] : [0, 1];
        fades?.animate(
          [
            { opacity: start, ...shown },
            { opacity: end, ...shown },
          ],
          200,
        );
      }
    },
    [box, cards.length, lay],
  );
  const onTap = ({ clientX, clientY }: MouseEvent) => {
    const under = document.elementsFromPoint(clientX, clientY);
    const tapped = layers.current.findIndex((card) => under.some((node) => card?.contains(node)));
    if (tapped >= 0 && tapped !== now.current) go(tapped);
  };
  const step = useCallback((by: number) => go((goal.current ?? now.current) + by), [go]);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const by = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
      if (!by || event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
      // A menu or a sheet over the page has the arrows to itself.
      if (document.querySelector('[role="menu"], [role="dialog"]')) return;
      event.preventDefault();
      step(by);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [step]);

  // The cloth opens once the cards that show are all there, so none comes in late under it.
  const [entry, setEntry] = useState<'waiting' | 'opening' | 'open'>('waiting');
  /** It fades in instead, where motion is reduced or the phone is slow: settled before it shows. */
  const [plain, setPlain] = useState(false);
  const ready = box !== null && cards.slice(0, NEAR).every(({ id }) => made[id]);
  if (entry === 'waiting' && ready) {
    setPlain(calm() || slowPhone());
    setEntry('opening');
  }
  // The opening has the phone to itself: the cards further down are made after it.
  const opening = entry === 'opening' && !plain;
  useEffect(() => {
    if (!opening) return;
    pileMoves(true);
    return () => pileMoves(false);
  }, [opening]);
  const shows = entry !== 'waiting';
  useEffect(() => {
    pileTurned();
    if (top > 0) nowKnown();
  }, [top]);
  useHint(shows && !opening && ready && cards.length > 1, port, leaning, lay);
  useLayoutEffect(() => {
    if (!shows) return;
    for (const card of layers.current)
      card?.firstElementChild?.animate(
        [plain ? { opacity: 0 } : { opacity: 0, transform: 'scale(0.97)' }, { opacity: 1 }],
        { duration: plain ? 200 : 240, easing: 'cubic-bezier(0.23, 1, 0.32, 1)' },
      );
  }, [shows, plain]);

  const card = cards[top]!;
  const title = card.title(figures);
  const state = made[card.id];
  const file = state?.of === figures ? state.file : null;
  const stuck = state?.of === figures && state.failed;
  return (
    <>
      <div
        role="region"
        aria-labelledby={labelledBy}
        tabIndex={0}
        className="pile relative -mx-6 -mb-11 min-h-[404px] flex-1"
      >
        {/* The card on top, for a screen reader: said again as another takes its place. */}
        <div className="sr-only">
          <div aria-live="polite" aria-atomic>
            <h2>{title}</h2>
            <p>{WORDS.place(top + 1, cards.length)}</p>
            {stuck && <p>{WORDS.notDrawn}</p>}
          </div>
          <Reads said={state?.said ?? []} />
        </div>
        <div className="absolute inset-0 overflow-hidden">
          {cards.map((each, i) => (
            <CardItem
              key={each.id}
              card={each}
              figures={figures}
              made={made[each.id]}
              onMade={set}
              from={() => i - now.current}
              hidden={!shows}
              box={box}
              order={cards.length - i}
              ref={(node) => {
                layers.current[i] = node;
                return () => (layers.current[i] = null);
              }}
            >
              {i === 0 && opening && (
                <Closed season={figures.season} onOpen={() => setEntry('open')} />
              )}
            </CardItem>
          ))}
        </div>
        {/* Over the cards, and empty but for where it stops: when anything in it changes its
            layout, a browser snaps back to the card it was on, and the swipe is lost. */}
        {/* A tap on a card further down brings it to the top; for a keyboard there are the arrows. */}
        <div ref={port} data-pile tabIndex={-1} onClick={onTap} className="pile-port">
          <div className="relative h-px" style={{ width: (box?.width ?? 0) * cards.length }}>
            {cards.map(({ id }, i) => (
              <i key={id} className="pile-snap" style={{ left: i * (box?.width ?? 0) }} />
            ))}
          </div>
        </div>
      </div>
      <div className="relative z-10 -mx-2 flex items-center gap-2 pt-2 pb-4">
        <Step to={top > 0} label={WORDS.previousCard} onStep={() => step(-1)}>
          <IconChevronLeft aria-hidden />
        </Step>
        {stuck ? (
          <Button
            size="lg"
            className="flex-1"
            aria-label={`${WORDS.tryAgain}: ${title}`}
            onClick={() => setMade((all) => ({ ...all, [card.id]: undefined }))}
          >
            {WORDS.tryAgain}
          </Button>
        ) : (
          <Button
            size="lg"
            className="flex-1"
            aria-label={`${WORDS.share}: ${title}`}
            disabled={!file}
            onClick={() => file && onShare(file)}
          >
            <IconShare2 aria-hidden />
            {WORDS.share}
          </Button>
        )}
        <Step to={top < cards.length - 1} label={WORDS.nextCard} onStep={() => step(1)}>
          <IconChevronRight aria-hidden />
        </Step>
      </div>
    </>
  );
}

/**
 * Shown once on a phone, after the opening: the top card leans to the left and back, so it is seen
 * that the cards go sideways. Any touch, key or wheel ends it, and it says and changes nothing.
 */
function useHint(
  may: boolean,
  port: RefObject<HTMLDivElement | null>,
  leaning: RefObject<number>,
  lay: () => void,
) {
  const latest = useLatest(lay);
  useEffect(() => {
    if (!may || calm() || known()) return;
    let frame = 0;
    let stopped = false;
    /** `step` by how long it has moved: a phone that takes ages over a frame doesn't jump past it. */
    const each = (step: (t: number) => boolean) => {
      let last: number | null = null;
      let t = 0;
      const next = (at: number) => {
        t += Math.min(at - (last ?? at), FRAME_MS);
        last = at;
        if (step(t)) frame = requestAnimationFrame(next);
      };
      frame = requestAnimationFrame(next);
    };
    const to = (by: number) => {
      leaning.current = by;
      latest.current();
    };
    const timer = setTimeout(() => {
      const zoomed = (window.visualViewport?.scale ?? 1) > 1.01;
      if (port.current!.scrollLeft > 0 || zoomed) return stop();
      each((t) => {
        to(lean(t));
        if (t < HINT_MS) return true;
        nowKnown();
        stop();
        return false;
      });
    }, HINT_WAIT_MS);
    /** Ended by a hand part-way, the card goes straight back, under the finger too. */
    const stop = () => {
      if (stopped) return;
      stopped = true;
      release();
      const held = leaning.current;
      if (held <= 0) return;
      each((t) => {
        to(held * Math.max(0, 1 - t / 120));
        return t < 120;
      });
    };
    const node = port.current!;
    const ends = ['pointerdown', 'touchstart', 'keydown', 'wheel'] as const;
    const release = () => {
      clearTimeout(timer);
      cancelAnimationFrame(frame);
      for (const name of ends) window.removeEventListener(name, stop, true);
      node.removeEventListener('scroll', stop);
      pileMoves(false);
    };
    for (const name of ends) window.addEventListener(name, stop, { capture: true, passive: true });
    node.addEventListener('scroll', stop, { passive: true });
    // No card is drawn meanwhile, so nothing makes it stumble.
    pileMoves(true);
    return () => {
      if (!stopped) release();
      stopped = true;
      cancelAnimationFrame(frame);
      if (leaning.current) to(0);
    };
  }, [may, port, leaning, latest]);
}

/** What the card on top says, read in its own languages. */
const Reads = ({ said }: { said: Said[] }) => (
  <ul>
    {said.map((line, i) => (
      <li key={i} lang={typeof line === 'string' ? undefined : line.lang}>
        {typeof line === 'string' ? line : line.text}
      </li>
    ))}
  </ul>
);

/** An arrow beside Share: seen with a mouse, and on a phone only by a screen reader or keyboard. */
const Step = ({
  to,
  label,
  onStep,
  children,
}: {
  to: boolean;
  label: string;
  onStep(): void;
  children: ReactNode;
}) => (
  <Button
    variant="secondary"
    size="icon"
    aria-label={label}
    // Not `disabled`, which would drop the focus of whoever pressed it to the last card.
    aria-disabled={!to}
    onClick={() => to && onStep()}
    className={cn('pile-step', !to && 'opacity-50')}
  >
    {children}
  </Button>
);

/**
 * A card in the pile. The canvas shows it as soon as it is drawn; the picture then takes its place,
 * and the canvas's memory (8 MB) is let go. When the log changes, the last picture stays until the
 * new one is drawn over it.
 */
function CardItem({
  card,
  figures,
  made,
  onMade,
  from,
  hidden,
  box,
  order,
  ref,
  children,
}: {
  card: Card;
  figures: Figures;
  made: Made | undefined;
  onMade(id: Card['id'], made: Made): void;
  /** How many cards down it is from the one on top; below 0 once swiped off. */
  from(): number;
  hidden: boolean;
  box: Box | null;
  order: number;
  ref(node: HTMLElement | null): void;
  children: ReactNode;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [url, setUrl] = useState<string | null>(null);
  /** The picture's address in this page's memory, kept until another takes its place. */
  const address = useRef<string | null>(null);
  const near = useLatest(from);
  /** The canvas holds a drawing whose picture isn't made yet, so it can't be let go. */
  const fresh = useRef(false);
  /** Drawn or being drawn for these figures: Try again takes the mark away. */
  const wanted = made?.of !== figures;

  const job = useRef<AbortController | null>(null);
  useEffect(() => {
    if (!wanted) return;
    job.current?.abort();
    const mine = (job.current = new AbortController());
    const surface = canvas.current!;
    let said: Said[] = [];
    const tell = (file: File | null, failed = false) =>
      !mine.signal.aborted && onMade(card.id, { of: figures, said, file, failed });
    makePicture({
      canvas: surface,
      card,
      figures,
      signal: mine.signal,
      from: () => near.current(),
      onDrawn: (words) => {
        said = words;
        fresh.current = true;
        tell(null);
      },
    }).then(
      (file) => {
        if (!file || mine.signal.aborted) return;
        fresh.current = false;
        if (address.current) URL.revokeObjectURL(address.current);
        setUrl((address.current = URL.createObjectURL(file)));
        tell(file);
      },
      (error: unknown) => {
        console.error('card not drawn', error);
        tell(null, true);
      },
    );
  }, [wanted, card, figures, onMade, near]);
  useEffect(() => {
    const surface = canvas.current!;
    return () => {
      job.current?.abort();
      letGo(surface);
      if (address.current) URL.revokeObjectURL(address.current);
    };
  }, []);

  return (
    <div
      ref={ref}
      aria-hidden
      data-card={card.id}
      className="pile-card"
      style={{ width: box?.w, height: box?.h, zIndex: order }}
    >
      <div className={cn('absolute inset-0', hidden && 'opacity-0')}>
        <i className="pile-rest" />
        <i data-lift className="pile-lift" />
        <div className="pile-face">
          {url && (
            <img
              src={url}
              alt=""
              draggable={false}
              // The picture is on the page: the canvas over it can go, unless it is drawn anew.
              onLoad={() =>
                requestAnimationFrame(() => {
                  if (canvas.current && !fresh.current) letGo(canvas.current);
                })
              }
            />
          )}
          <canvas ref={canvas} width={0} height={0} />
          {/* Over an earlier picture too, which is of other figures. */}
          {made?.of === figures && made.failed && <p className="pile-words">{WORDS.notDrawn}</p>}
          {children}
        </div>
        <i className="pile-rim" />
        <i data-dim className="pile-dim" />
      </div>
    </div>
  );
}

/** The last value, for what is asked later than the render that gave it. */
function useLatest<T>(value: T): RefObject<T> {
  const latest = useRef(value);
  useLayoutEffect(() => {
    latest.current = value;
  });
  return latest;
}

/** The closed cloth over the first card: its halves wait, part, and lie over the card's own. */
function Closed({ season, onOpen }: { season: Figures['season']; onOpen(): void }) {
  const upper = useRef<HTMLCanvasElement>(null);
  const lower = useRef<HTMLCanvasElement>(null);
  const opened = useLatest(onOpen);
  useLayoutEffect(() => {
    const [above, below] = [upper.current!, lower.current!];
    closedCloth(above, below, season, SCALE);
    const timing: KeyframeAnimationOptions = {
      duration: 900,
      delay: 380,
      easing: 'cubic-bezier(0.6, 0, 0.1, 1)',
      fill: 'both',
    };
    const moves = [above, below].flatMap((canvas, i) => {
      const half = canvas.parentElement!;
      // In halves, which are what moves.
      const by = `${(i ? 1 : -1) * PARTS_BY * 200}%`;
      return [
        half.animate([{ transform: 'none' }, { transform: `translateY(${by})` }], timing),
        half.lastElementChild!.animate(
          [{ opacity: 0 }, { opacity: 1, offset: 0.2 }, { opacity: 0 }],
          timing,
        ),
      ];
    });
    let here = true;
    // Parted, they lie over the card's own cloth, but for a part of a pixel: they melt into it.
    const melt = () =>
      [above, below].map(
        (canvas) =>
          canvas.parentElement!.animate({ opacity: [1, 0] }, { duration: 120, fill: 'forwards' })
            .finished,
      );
    void Promise.all(moves.map(({ finished }) => finished))
      .then(() => (here ? Promise.all(melt()) : null))
      .then(
        () => here && opened.current(),
        () => undefined,
      );
    return () => {
      here = false;
      for (const move of moves) move.cancel();
      for (const canvas of [above, below]) canvas.width = canvas.height = 0;
    };
  }, [season, opened]);
  return (
    <>
      <div className="pile-half top-0">
        <canvas ref={upper} />
        <i className="pile-fall" />
      </div>
      <div className="pile-half bottom-0">
        <canvas ref={lower} />
        <i className="pile-fall" />
      </div>
    </>
  );
}
