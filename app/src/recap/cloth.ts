// The season's cloth, in Canvas 2D (ADR 0016): one warp stripe for each song, coloured by its
// Raga, in the order heard; a gold thread between Events; gold weft threads across the edge. It
// is at the top and foot of every card. A card is 360 by 640 units, drawn at 3 times that.
//
// No card says what the cloth means: the Maintainer wants it left unsaid (25 Dec 2026).

import { ragaColour, type Dye } from './raga-colours';

export const INK = '#121011';
export const PAPER = '#F1EBE3';
export const MUTE = '#C6BDB3';
export const ZARI = '#C79A3B';
export const UNDYED: Dye = ['#DCCFB4'];

/** The card, in units, and the side margin its text keeps. */
export const W = 360;
export const H = 640;
export const M = 24;
export const RIGHT = W - M;
export const TEXT_WIDTH = W - 2 * M;
/** Where the cloth at the top ends and the one at the foot starts, and the line the dates sit on. */
export interface Opening {
  top: number;
  foot: number;
  dates: number;
}
const CARD: Opening = { top: 80, foot: 548, dates: 517 };
/** The season's own card, the pile's first, has more cloth (the Maintainer, 30 Dec 2026). */
export const FIRST: Opening = { top: 500 / 3, foot: 1420 / 3, dates: 452.5 };
/** The top edge's gold runs a hair past its cloth, which is kept this much taller. */
const OVER = 1;
/** One thread's width. */
const P = 1.5;

/** One song as its Ragas' keys; empty when none is known, which is an undyed thread. */
export type Song = readonly string[];
/** The Events in the order heard, each its songs in order. */
export type Season = readonly (readonly Song[])[];

const FONT = '"Source Sans 3","Recap Tamil","Recap Devanagari",sans-serif';

/** A small seeded generator (mulberry32), so the same season always gives the same cloth. */
function seeded(seed: number): () => number {
  let s = seed;
  return () => {
    s |= 0;
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const TILE_THREADS = 64;
/** The light on each pixel of a tile, for a thread of `p` pixels, before its strength. */
const lights = new Map<number, Float64Array>();
const tiles = new Map<string, HTMLCanvasElement>();

/** Plain weave, each thread lit from above-left, some a little lighter or darker than others. */
function weaveLight(p: number): Float64Array {
  const made = lights.get(p);
  if (made) return made;
  const side = p * TILE_THREADS;
  const light = new Float64Array(side * side);
  const random = seeded(7);
  const warp = Float64Array.from({ length: TILE_THREADS }, () => random());
  const weft = Float64Array.from({ length: TILE_THREADS }, () => random());
  // Light across a thread and along it depends only on the place within the thread, so it is
  // worked out once for each of the few places rather than for every pixel.
  const at = Float64Array.from({ length: p }, (_, i) => (i + 0.5) / p - 0.5);
  const across = at.map((v) => 0.2 * (1 - Math.pow(2 * Math.abs(v), 2.2)) - 0.11);
  const along = at.map((v) => 0.1 * Math.pow(2 * Math.abs(v), 4));
  for (let j = 0; j < side; j += 1) {
    const b = (j / p) | 0;
    const v = j % p;
    for (let i = 0; i < side; i += 1) {
      const a = (i / p) | 0;
      const over = (a + b) % 2 === 0;
      const u = i % p;
      const x = over ? u : v;
      const y = over ? v : u;
      const slub = (over ? warp[a]! : weft[b]!) - 0.5;
      light[j * side + i] =
        across[x]! - along[y]! + slub * 0.13 - (at[x]! > 0 ? 0.03 : 0) + (over ? 0.02 : -0.02);
    }
  }
  lights.set(p, light);
  return light;
}

/**
 * One woven tile, laid over any colour: white where a thread catches the light and black where it
 * turns away, as strongly as `strength`, so it shades whatever is under it.
 */
function weaveTile(scale: number, strength: number): HTMLCanvasElement {
  const name = `${scale}/${strength}`;
  const made = tiles.get(name);
  if (made) return made;
  const p = Math.max(2, Math.round(P * scale));
  const side = p * TILE_THREADS;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = side;
  const ctx = canvas.getContext('2d')!;
  const image = ctx.createImageData(side, side);
  const data = image.data;
  const base = weaveLight(p);
  for (let i = 0; i < base.length; i += 1) {
    const light = base[i]! * strength;
    const o = i * 4;
    data[o] = data[o + 1] = data[o + 2] = light > 0 ? 255 : 0;
    data[o + 3] = Math.min(1, Math.abs(light) * (light > 0 ? 0.95 : 1.25)) * 255;
  }
  ctx.putImageData(image, 0, 0);
  tiles.set(name, canvas);
  return canvas;
}

const segments = (text: string) =>
  [...new Intl.Segmenter().segment(text)].map((part) => part.segment);

/** The drawing tools every card shares: text that fits, plain fills, and the weave over them. */
export class Pen {
  constructor(
    readonly ctx: CanvasRenderingContext2D,
    readonly scale: number,
  ) {}

  /** To the nearest whole pixel, so a thread's edge is never blurred. */
  snap(v: number): number {
    return Math.round(v * this.scale) / this.scale;
  }

  private font(size: number, weight: number) {
    this.ctx.font = `${weight} ${size}px ${FONT}`;
  }

  width(text: string, size: number, weight: number): number {
    this.font(size, weight);
    return this.ctx.measureText(text).width;
  }

  text(
    text: string,
    x: number,
    y: number,
    size: number,
    weight: number,
    colour: string,
    align: CanvasTextAlign = 'left',
  ) {
    this.font(size, weight);
    this.ctx.fillStyle = colour;
    this.ctx.textAlign = align;
    this.ctx.textBaseline = 'alphabetic';
    this.ctx.fillText(text, x, y);
  }

  /** The largest size, stepping down by half a unit to `min`, at which the text fits. */
  fit(text: string, max: number, size: number, weight: number, min: number): number {
    let fitted = size;
    while (fitted > min && this.width(text, fitted, weight) > max) fitted -= 0.5;
    return fitted;
  }

  /** Cut to fit with "…", never between a letter and its vowel sign. */
  clip(text: string, max: number, size: number, weight: number): string {
    if (this.width(text, size, weight) <= max) return text;
    const parts = segments(text);
    const cut = (count: number) => `${parts.slice(0, count).join('').trimEnd()}…`;
    // Halved each time, so a name of any length takes a few measurements, not one a letter.
    let [fits, over] = [0, parts.length];
    while (over - fits > 1) {
      const half = (fits + over) >> 1;
      if (this.width(cut(half), size, weight) <= max) fits = half;
      else over = half;
    }
    return cut(fits);
  }

  rect(x: number, y: number, w: number, h: number, colour: string) {
    this.ctx.fillStyle = colour;
    this.ctx.fillRect(x, y, w, h);
  }

  /** Lay the weave over what is drawn in the box. */
  weave(x: number, y: number, w: number, h: number, strength = 1) {
    const { ctx, scale } = this;
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, w, h);
    ctx.clip();
    const pattern = ctx.createPattern(weaveTile(scale, strength), 'repeat')!;
    pattern.setTransform(new DOMMatrix().scale(1 / scale));
    ctx.fillStyle = pattern;
    ctx.fillRect(x, y, w, h);
    ctx.restore();
  }

  /**
   * One stretch of one stripe: its dye, and the fine second thread if its Raga has one. In a
   * narrow stripe (about 60 songs or more) the second thread would only be noise, so it goes.
   */
  thread(x0: number, x1: number, y0: number, y1: number, [dye, second]: Dye, fine = false) {
    const w = x1 - x0;
    this.rect(x0, y0, w, y1 - y0, dye);
    if (second && (fine || w >= 6)) {
      const t = Math.max((1 / this.scale) * 2, Math.min(P, this.snap(w * 0.26)));
      const m = this.snap((x0 + x1 - t) / 2);
      this.rect(m, y0, this.snap(m + t) - m, y1 - y0, second);
    }
  }

  /** A Raga's colour as a small piece of thread, beside its name. */
  chip(x: number, y: number, w: number, h: number, raga: string) {
    const [x0, y0] = [this.snap(x), this.snap(y)];
    this.thread(x0, this.snap(x0 + w), y0, this.snap(y0 + h), ragaColour(raga), true);
    this.weave(x0, y0, w, h, 1.1);
  }

  /** A stripe with no weave of its own, for a drawing that lays one weave over many. */
  plain(x: number, y: number, w: number, h: number, [dye, second]: Dye) {
    this.rect(x, y, w, h, dye);
    if (second && w >= 6) this.rect(this.snap(x + w / 2 - 0.75), y, 1.5, h, second);
  }
}

// Where two Ragas of one song meet, their colours interlock over four threads: how many threads
// from the join, and which of the two is drawn over the other.
const JOIN = [
  { row: -2, every: 4 },
  { row: -1, every: 2 },
  { row: 0, every: 2 },
  { row: 1, every: 4 },
];

/** The cloth itself, from `y0` to `y1` across the card. */
export function stripes(pen: Pen, season: Season, y0: number, y1: number) {
  const events = season.filter((songs) => songs.length > 0);
  const count = events.reduce((sum, songs) => sum + songs.length, 0);
  if (count === 0) {
    pen.rect(0, y0, W, y1 - y0, UNDYED[0]);
    pen.weave(0, y0, W, y1 - y0, 1.6);
    return;
  }
  const gaps = events.length - 1;
  const gap = gaps ? Math.min(1.5, (0.35 * W) / count) : 0;
  const unit = (W - gap * gaps) / count;
  let x = 0;
  events.forEach((songs, index) => {
    for (const song of songs) {
      const [a, b] = [pen.snap(x), pen.snap(x + unit)];
      if (song.length > 1) manyRagas(pen, song.map(ragaColour), a, b, y0, y1);
      else pen.thread(a, b, y0, y1, song[0] === undefined ? UNDYED : ragaColour(song[0]));
      x += unit;
    }
    if (index < events.length - 1) {
      const from = pen.snap(x);
      pen.rect(from, y0, Math.max(1 / pen.scale, pen.snap(x + gap) - from), y1 - y0, ZARI);
      x += gap;
    }
  });
  pen.weave(0, y0, W, y1 - y0, unit < 3.6 ? 1 : 1.2);
}

/** A ragamalika or an RTP: the stripe changes colour along its length, Raga by Raga. */
function manyRagas(pen: Pen, ragas: Dye[], a: number, b: number, y0: number, y1: number) {
  const k = ragas.length;
  const at = (i: number) =>
    i === k ? y1 : pen.snap(y0 + Math.round((((y1 - y0) / k) * i) / P) * P);
  ragas.forEach((dye, i) => pen.thread(a, b, at(i), at(i + 1), dye));
  const cols = Math.max(1, Math.round((b - a) / P));
  const w = (b - a) / cols;
  for (let i = 1; i < k; i += 1) {
    for (const { row, every } of JOIN) {
      const above = row < 0;
      const over = above ? ragas[i]! : ragas[i - 1]!;
      for (let q = 0; q < cols; q += 1) {
        if ((q + (above ? 0 : 1) + (every === 4 ? 1 : 0)) % every !== 0) continue;
        const x0 = pen.snap(a + q * w);
        pen.rect(
          x0,
          pen.snap(at(i) + row * P),
          pen.snap(a + (q + 1) * w) - x0,
          pen.snap(P),
          over[0],
        );
      }
    }
  }
}

/** Past this many songs the season runs on from the top cloth to the foot. */
const LONG = 110;

/** The songs of the top cloth and the foot's: both whole, or a half each, split at a concert. */
function halves(season: Season): [Season, Season] {
  const count = season.reduce((sum, songs) => sum + songs.length, 0);
  if (count <= LONG) return [season, season];
  let sum = 0;
  let index = 0;
  while (sum < count / 2 && index < season.length - 1) sum += season[index++]!.length;
  return [season.slice(0, index), season.slice(index)];
}

const GOLD = ['#E2BE68', '#C99A3C', '#D3A94C'];

/** The gold threads across the cloth's edge, eight threads deep. */
function edge(pen: Pen, y: number, up: boolean) {
  const { ctx } = pen;
  const put = (i: number, k: number) => {
    const top = up ? y - (k + 1) * P : y + k * P;
    const gold = GOLD[(i * 7 + k * 3 + (i >> 2)) % 4 === 0 ? 1 : k & 1 ? 0 : 2]!;
    pen.rect(i * P, top, P + 0.05, P + 0.05, gold);
    ctx.rect(i * P, top, P, P);
  };
  ctx.save();
  ctx.beginPath();
  for (let i = 0; i < W / P; i += 1) {
    for (const k of [0, 1, 2]) put(i, k);
    put(i, i % 2 ? 4 : 5);
    put(i, 7);
  }
  ctx.clip();
  pen.weave(0, up ? y - 8 * P : y, W, 8 * P, 1.2);
  ctx.restore();
}

/** The last season's cloth, top and foot, drawn once: every card but the first has the same. */
let drawn: { season: Season; scale: number; open: Opening; canvas: HTMLCanvasElement } | null =
  null;

function cloth(season: Season, scale: number, open: Opening): HTMLCanvasElement {
  if (drawn?.season === season && drawn.scale === scale && drawn.open === open) return drawn.canvas;
  const canvas = drawn?.canvas ?? document.createElement('canvas');
  // The top's cloth, and the foot's under it. Setting a size also clears the canvas.
  canvas.width = W * scale;
  canvas.height = Math.round((open.top + OVER + H - open.foot) * scale);
  const ctx = canvas.getContext('2d')!;
  ctx.scale(scale, scale);
  const pen = new Pen(ctx, scale);
  const [first, second] = halves(season);
  stripes(pen, first, 0, open.top);
  edge(pen, open.top, true);
  // Drawn at its own place on the card, so its weave falls as it would there.
  ctx.translate(0, open.top + OVER - open.foot);
  stripes(pen, second, open.foot, H);
  edge(pen, open.foot, false);
  drawn = { season, scale, open, canvas };
  return canvas;
}

/** How far each half of the closed cloth moves to its place on the first card, in card heights. */
export const PARTS_BY = (H / 2 - FIRST.top) / H;

/**
 * The first card's cloth, closed: two halves of a card, their gold edges meeting in the middle.
 * Each is the card's own cloth, run on past its top or foot, so once parted they lie exactly over
 * it and can be taken away unseen.
 */
export function closedCloth(
  upper: HTMLCanvasElement,
  lower: HTMLCanvasElement,
  season: Season,
  scale: number,
) {
  const [first, second] = halves(season);
  const more = PARTS_BY * H;
  /** A ragamalika runs on in the colour it has at that end. */
  const end = (songs: Season, at: 0 | -1) =>
    songs.map((event) =>
      event.map((song) => song.slice(at === 0 ? 0 : -1, at === 0 ? 1 : undefined)),
    );
  const half = (canvas: HTMLCanvasElement, down: number, draw: (pen: Pen) => void) => {
    canvas.width = W * scale;
    canvas.height = (H / 2) * scale;
    const ctx = canvas.getContext('2d')!;
    ctx.scale(scale, scale);
    ctx.translate(0, down);
    draw(new Pen(ctx, scale));
  };
  half(upper, more, (pen) => {
    stripes(pen, end(first, 0), -more, 0);
    stripes(pen, first, 0, FIRST.top);
    edge(pen, FIRST.top, true);
  });
  half(lower, -FIRST.foot, (pen) => {
    stripes(pen, second, FIRST.foot, H);
    stripes(pen, end(second, -1), H, H + more);
    edge(pen, FIRST.foot, false);
  });
}

/** Let the kept cloth and its weave go, once no more cards are to be drawn. */
export function releaseCloth() {
  for (const canvas of [drawn?.canvas, ...tiles.values()])
    if (canvas) canvas.width = canvas.height = 0;
  drawn = null;
  tiles.clear();
}

/** What every card has: the ground, the cloth at the top and foot, the dates and the address. */
export function frame(pen: Pen, season: Season, range: string, open: Opening = CARD) {
  const { ctx, scale } = pen;
  const canvas = cloth(season, scale, open);
  const top = Math.round((open.top + OVER) * scale);
  const foot = canvas.height - top;
  pen.rect(0, 0, W, H, INK);
  ctx.drawImage(canvas, 0, 0, W * scale, top, 0, 0, W, top / scale);
  ctx.drawImage(canvas, 0, top, W * scale, foot, 0, open.foot, W, foot / scale);
  pen.text(range, M, open.dates, 15, 400, MUTE);
  pen.text('carnatic.live', RIGHT, open.dates, 15, 600, PAPER, 'right');
}
