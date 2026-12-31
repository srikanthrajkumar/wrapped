// A card as a picture: drawn on a canvas at 1080 by 1920, then turned into a PNG, so the canvas can
// be let go and only the small file kept. All of a season's are made as Recap opens, the nearest to
// the top of the pile first, so each is there before a swipe reaches it; on a slow phone, only those
// near the top, and more as it is swiped. They are drawn one at a time with a moment for the page
// between, never while the pile moves unless one is about to show, and the files are made in a
// worker (phase2-encode.ts).

import tamil from './fonts/phase2-noto-sans-tamil.woff2?url';
import devanagari from './fonts/phase2-noto-sans-devanagari.woff2?url';
import { H, Pen, W, frame, releaseCloth } from './cloth';
import type { Card, Said } from './cards/card';
import type { Figures } from './figures-types';

/** Three pixels a unit: an Instagram story's own size. */
export const SCALE = 3;

const wait = (ms = 0) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/** Each character on the cards once, which is all a font needs to know. */
const lettersOf = (figures: Figures) =>
  [
    ...new Set(
      JSON.stringify({ ...figures, season: [], sabhas: figures.sabhas.map((s) => s.name) }),
    ),
  ]
    .sort()
    .join('');

// Tamil and Devanagari come in one weight, 600, which every size of text in them uses.
const SCRIPTS = [
  { name: 'Recap Tamil', url: tamil, letters: /[\u0B80-\u0BFF]/, range: 'U+0B80-0BFF' },
  { name: 'Recap Devanagari', url: devanagari, letters: /[\u0900-\u097F]/, range: 'U+0900-097F' },
];
const scripts = new Map<string, Promise<unknown>>();
/** How long the cards wait, once, for a font that neither comes nor fails (a signal that hangs). */
const FONT_WAIT_MS = 3_000;

/**
 * Every font the words need. A canvas doesn't wait for one: it draws in another and never puts
 * it right. A font that won't load, or not in time, is left out rather than holding the card back;
 * one that comes later is there for the cards drawn after it.
 */
export async function loadFonts(text: string): Promise<void> {
  const wanted: Promise<unknown>[] = [400, 600, 700, 800].map((weight) =>
    document.fonts.load(`${weight} 20px "Source Sans 3"`, `Aa…${text}`),
  );
  for (const { name, url, letters, range } of SCRIPTS) {
    if (!letters.test(text)) continue;
    let loading = scripts.get(name);
    if (!loading) {
      const face = new FontFace(name, `url(${url})`, { weight: '100 900', unicodeRange: range });
      document.fonts.add(face);
      const arrives = face.load();
      arrives.catch(() => {
        document.fonts.delete(face);
        scripts.delete(name);
      });
      loading = Promise.race([arrives, wait(FONT_WAIT_MS)]);
      scripts.set(name, loading);
    }
    wanted.push(loading);
  }
  await Promise.allSettled(wanted);
}

/** Draw a card whole, its frame first. Returns what it says. */
export function drawCard(canvas: HTMLCanvasElement, card: Card, figures: Figures): Said[] {
  canvas.width = W * SCALE;
  canvas.height = H * SCALE;
  const ctx = canvas.getContext('2d')!;
  ctx.scale(SCALE, SCALE);
  const pen = new Pen(ctx, SCALE);
  frame(pen, figures.season, figures.range, card.open);
  return card.draw(pen, figures);
}

/** A canvas holds 8 MB until its picture takes its place, so only this many are drawn at once. */
const HELD = 3;
const held = new Set<HTMLCanvasElement>();

interface Job {
  canvas: HTMLCanvasElement;
  card: Card;
  figures: Figures;
  signal: AbortSignal;
  /** How many cards down it is from the one on top, now; below 0 once swiped off. */
  from(): number;
  /** It is on the canvas; the file is still to come. */
  onDrawn(said: Said[]): void;
}
interface Waiting extends Job {
  tries: number;
  settle(file: File | null): void;
  fail(error: unknown): void;
}
const waiting: Waiting[] = [];

/** How soon a card is wanted, the top one first. One swiped off comes after its match below. */
const away = ({ from }: Job) => (from() < 0 ? 0.5 - from() : from());
let drawing = false;

/**
 * A phone that takes this long to draw its first card is a slow one: the cloth opening over it
 * would stumble, and all the cards at once keep it busy. Measured in Chromium (2026-12-30): 63ms
 * at full speed, 109 at half, where the cloth still opens smoothly, 204 at a quarter, where it
 * doesn't. To be settled on a Redmi Note 5.
 */
const SLOW_MS = 150;
/** How many cards down a slow phone draws ahead: those that show, and the next to come up. */
const AHEAD = 3;
/**
 * Judged by the first card drawn and held to until the app is loaded anew: a second opening draws
 * in two thirds of the time, its code warm, so Recap would open one way and then the other.
 */
let slow: boolean | null = null;

/** Whether Recap should ask less of this phone. Known once a card is drawn. */
export const slowPhone = () => slow === true;

let moves = false;

/**
 * Tell the maker the pile is moving, or at rest again. Meanwhile only the card on top and the next
 * are drawn, and only the one on top has its file made.
 */
export function pileMoves(moving: boolean) {
  if (moving === moves) return;
  moves = moving;
  if (!moving) goOn();
}

/** Go on to the next card, once whatever else is happening now is done: on leaving, every job ends. */
const goOn = () =>
  queueMicrotask(() => {
    void drawNext();
    void makeNext();
  });

/** Tell the maker that another card is on top: the next to come up may be drawn now. */
export const pileTurned = goOn;

function free(canvas: HTMLCanvasElement) {
  canvas.width = canvas.height = 0;
  held.delete(canvas);
}

/** Let a canvas's memory go: its picture is on show, or it isn't wanted. */
export function letGo(canvas: HTMLCanvasElement) {
  free(canvas);
  goOn();
}

/**
 * Draw a card on `canvas`, which shows it at once, then make its file; null when no longer wanted.
 * One that fails (a phone short of memory for a moment) is tried once more. The canvas is the
 * caller's to let go once the picture is on show.
 */
export function makePicture(job: Job): Promise<File | null> {
  return new Promise((settle, fail) => {
    waiting.push({ ...job, tries: 0, settle, fail });
    // Once every card has asked, so the first is the one on top.
    goOn();
  });
}

/** The job nearest the top, once those no longer wanted are out. */
function nearest(jobs: Waiting[]): Waiting | undefined {
  for (let i = jobs.length - 1; i >= 0; i -= 1) {
    if (jobs[i]!.signal.aborted) jobs.splice(i, 1)[0]!.settle(null);
  }
  return [...jobs].sort((a, b) => away(a) - away(b))[0];
}

/** The job nearest the top that may be drawn now. */
function take(): Waiting | undefined {
  const next = nearest(waiting);
  if (!next || away(next) > (moves ? 1.5 : slow ? AHEAD : Infinity)) return undefined;
  if (held.size >= HELD && !held.has(next.canvas)) {
    // The log changed before these were pictures, and they wait to be drawn again: one gives way.
    const furthest = (jobs: Waiting[]) =>
      jobs.reduce<Waiting | undefined>((a, b) => (a && away(a) > away(b) ? a : b), undefined);
    const stale = furthest(waiting.filter(({ canvas }) => held.has(canvas)));
    if (stale) free(stale.canvas);
    else {
      // Or one swiped past before its file was made, which is drawn again if it is wanted.
      const past = furthest(drawn);
      if (!past || away(past) <= Math.max(away(next), 1)) return undefined;
      drawn.splice(drawn.indexOf(past), 1);
      free(past.canvas);
      waiting.push(past);
    }
  }
  waiting.splice(waiting.indexOf(next), 1);
  return next;
}

async function drawNext(): Promise<void> {
  if (drawing) return;
  const job = take();
  if (!job) return;
  drawing = true;
  const { canvas, card, figures, signal } = job;
  try {
    await loadFonts(lettersOf(figures));
    await wait();
    if (signal.aborted) job.settle(null);
    else {
      held.add(canvas);
      const from = performance.now();
      const said = drawCard(canvas, card, figures);
      slow ??= performance.now() - from > SLOW_MS;
      job.onDrawn(said);
      drawn.push(job);
      void makeNext();
    }
  } catch (error) {
    again(job, error);
  } finally {
    drawing = false;
  }
  void drawNext();
}

/** Once more, then it has failed. */
function again(job: Waiting, error: unknown) {
  letGo(job.canvas);
  if (job.signal.aborted) job.settle(null);
  else if (job.tries > 0) job.fail(error);
  else {
    waiting.push({ ...job, tries: job.tries + 1 });
    void drawNext();
  }
}

/** On their canvases, their files still to come. */
const drawn: Waiting[] = [];
let making = false;

/** One file at a time, the nearest to the top first. */
async function makeNext(): Promise<void> {
  if (making) return;
  const job = nearest(drawn);
  if (!job || (moves && away(job) > 0)) return;
  drawn.splice(drawn.indexOf(job), 1);
  making = true;
  const { canvas, card, signal } = job;
  try {
    const blob = await encode(canvas, signal);
    job.settle(blob && new File([blob], `carnatic-live-${card.id}.png`, { type: 'image/png' }));
  } catch (error) {
    again(job, error);
  } finally {
    making = false;
  }
  void makeNext();
}

/** Long enough for the slowest phone; past this the worker is taken for stuck. */
const WORKER_WAIT_MS = 8_000;
/** Null once it has failed, or where there is none (before iOS 16.4): the page makes them then. */
let worker: Worker | null | undefined;
/** Give up on the file being made in it. */
let giveUp: (() => void) | null = null;

async function encode(canvas: HTMLCanvasElement, signal: AbortSignal): Promise<Blob | null> {
  if (worker === undefined) worker = startWorker();
  const maker = worker;
  const bitmap = maker && (await createImageBitmap(canvas).catch(() => null));
  // Recap closed meanwhile: its worker is gone and would never answer, holding up the next opening.
  if (signal.aborted) {
    bitmap?.close();
    return null;
  }
  if (maker && bitmap && maker === worker) {
    try {
      return await inWorker(maker, bitmap);
    } catch (error) {
      if (signal.aborted) return null;
      console.warn('card made on the page', error);
      maker.terminate();
      if (worker === maker) worker = null;
    }
  }
  const blob = await new Promise<Blob | null>((made) => canvas.toBlob(made, 'image/png'));
  if (!blob && !signal.aborted) throw new Error('no picture');
  return blob;
}

const startWorker = () =>
  typeof OffscreenCanvas === 'undefined'
    ? null
    : new Worker(new URL('./phase2-encode.ts', import.meta.url), { type: 'module' });

const inWorker = (maker: Worker, bitmap: ImageBitmap) =>
  new Promise<Blob>((resolve, reject) => {
    const settle = (how: () => void) => {
      clearTimeout(timer);
      giveUp = null;
      how();
    };
    const stop = (why: string) => settle(() => reject(new Error(why)));
    const timer = setTimeout(() => stop('no answer'), WORKER_WAIT_MS);
    giveUp = () => stop('closed');
    maker.onmessage = ({ data }: MessageEvent<Blob | null>) =>
      data ? settle(() => resolve(data)) : stop('not made');
    maker.onerror = (event) => {
      event.preventDefault();
      stop(event.message || 'not started');
    };
    // Handed over, not copied.
    maker.postMessage(bitmap, [bitmap]);
  });

/** As Recap closes, its cards' jobs dropped: the worker goes, and the cloth kept for the next. */
export function releasePictures() {
  giveUp?.();
  worker?.terminate();
  worker = undefined;
  releaseCloth();
}
