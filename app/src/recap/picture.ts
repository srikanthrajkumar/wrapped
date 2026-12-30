// A card as a picture: drawn on a canvas at 1080 by 1920, then turned into a PNG, so the canvas can
// be let go and only the small file kept. Cards are drawn one at a time, with a moment for the
// page between them, because all eight at once would hold a slow phone for a second or two.

import tamil from './fonts/phase2-noto-sans-tamil.woff2?url';
import devanagari from './fonts/phase2-noto-sans-devanagari.woff2?url';
import { H, Pen, W, frame } from './cloth';
import type { Card, Said } from './cards/card';
import type { Figures } from './figures-types';

/** Three pixels a unit: an Instagram story's own size. */
export const SCALE = 3;

export interface Picture {
  file: File;
  /** What it says, for a screen reader (cards/card.ts). */
  said: Said[];
}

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
  frame(pen, figures.season, figures.range);
  return card.draw(pen, figures);
}

let last: Promise<unknown> = Promise.resolve();

/**
 * Draw a card on `canvas`, which shows it at once, then make its picture. One card at a time, in
 * the order asked; null when no longer wanted by its turn. One that fails (a phone short of memory
 * for a moment) is tried once more. The canvas is left for the caller to let go once the picture is
 * on show, or has failed.
 */
export function makePicture(
  canvas: HTMLCanvasElement,
  card: Card,
  figures: Figures,
  signal: AbortSignal,
): Promise<Picture | null> {
  const draw = async () => {
    if (signal.aborted) return null;
    await loadFonts(lettersOf(figures));
    await wait();
    if (signal.aborted) return null;
    const said = drawCard(canvas, card, figures);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
    if (!blob) throw new Error(`no picture of ${card.id}`);
    const file = new File([blob], `carnatic-live-${card.id}.png`, { type: 'image/png' });
    return { file, said };
  };
  const made = last.then(draw).catch(draw);
  last = made.catch(() => undefined);
  return made;
}
