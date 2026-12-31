// The queue that makes the cards' pictures: the nearest to the top first, only three canvases
// (8 MB each) held at once, and never stuck, however often the log changes under it. The drawing
// and the PNGs are stood in for: they need a browser, and e2e/recap.spec.ts has one.

import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { Card } from '../../src/recap/cards/card';
import type { Figures } from '../../src/recap/figures-types';

vi.mock('../../src/recap/cloth', () => ({
  W: 360,
  H: 640,
  Pen: class {},
  frame: () => undefined,
  releaseCloth: () => undefined,
}));

/** PNGs asked for and not yet made; given false, one comes to nothing. */
let making: ((well?: boolean) => void)[] = [];
let drawn: string[] = [];
let pictures: typeof import('../../src/recap/picture');

beforeEach(async () => {
  making = [];
  drawn = [];
  vi.stubGlobal('OffscreenCanvas', undefined);
  vi.stubGlobal('document', { fonts: { load: () => Promise.resolve([]) } });
  vi.resetModules();
  pictures = await import('../../src/recap/picture');
});
afterEach(() => vi.unstubAllGlobals());

const canvas = () =>
  ({
    width: 0,
    height: 0,
    getContext: () => ({ scale: () => undefined }),
    toBlob: (made: (blob: Blob | null) => void) =>
      making.push((well = true) => made(well ? new Blob(['png']) : null)),
  }) as unknown as HTMLCanvasElement;
const settle = () => new Promise((resolve) => setTimeout(resolve, 30));

/** A pile of cards, `top` of them swiped off. */
function pile(count: number, top = 0) {
  const all = Array.from({ length: count }, (_, i) => ({ i, canvas: canvas() }));
  const files: number[] = [];
  const at = { top };
  const draw = (signal: AbortSignal) => {
    for (const { i, canvas } of all) {
      const card = { id: `c${i}`, draw: () => (drawn.push(`c${i}`), []) } as unknown as Card;
      const from = () => i - at.top;
      const figures = { season: [], sabhas: [] } as unknown as Figures;
      void pictures
        .makePicture({ canvas, card, figures, signal, from, onDrawn: () => undefined })
        .then((file) => {
          if (!file || signal.aborted) return;
          files.push(i);
          pictures.letGo(canvas);
        });
    }
  };
  const held = () => all.filter(({ canvas }) => canvas.width > 0).length;
  return { draw, files, held, at, all };
}
/** Make every PNG asked for, until no more are. */
async function makeAll() {
  await settle();
  while (making.length) {
    making.shift()!();
    await settle();
  }
}

it('draws the nearest to the top first, and holds three canvases at most', async () => {
  const { draw, files, held } = pile(8, 4);
  draw(new AbortController().signal);
  await settle();
  expect(drawn[0]).toBe('c4');
  expect(held()).toBe(3);
  await makeAll();
  expect(files).toHaveLength(8);
  expect(new Set(files.slice(1, 3))).toEqual(new Set([3, 5]));
  expect(held()).toBe(0);
});

it('draws the card on top again though the rest hold every canvas', async () => {
  const { draw, files, at } = pile(8, 7);
  const first = new AbortController();
  draw(first.signal);
  await settle();
  expect(new Set(drawn)).toEqual(new Set(['c7', 'c6', 'c5']));
  // Swiped to the other end, and the log changes before any is a picture.
  at.top = 0;
  first.abort();
  drawn = [];
  draw(new AbortController().signal);
  await makeAll();
  expect(drawn[0]).toBe('c0');
  expect(new Set(files).size).toBe(8);
});

it('waits while the pile moves, but for the cards about to show', async () => {
  const { draw } = pile(5);
  pictures.pileMoves(true);
  draw(new AbortController().signal);
  await makeAll();
  expect(drawn).toEqual(['c0', 'c1']);
  pictures.pileMoves(false);
  await makeAll();
  expect(new Set(drawn).size).toBe(5);
});

it('makes the file of the card on top first, though it had to be drawn again', async () => {
  const { draw, files } = pile(5);
  pictures.pileMoves(true);
  draw(new AbortController().signal);
  await settle();
  // The next card is drawn by now, its file waiting for the pile to come to rest.
  expect(drawn).toEqual(['c0', 'c1']);
  making.shift()!(false);
  await makeAll();
  expect(drawn).toEqual(['c0', 'c1', 'c0']);
  expect(files).toEqual([0]);
});

/** Draws every card as a phone taking `ms` over it would. */
function pace(ms: number) {
  let now = 0;
  vi.stubGlobal('performance', { now: () => (now += ms) });
}

it('draws only the cards near the top on a slow phone, and more as it is swiped', async () => {
  pace(200);
  const { draw, at } = pile(8);
  draw(new AbortController().signal);
  await makeAll();
  expect(pictures.slowPhone()).toBe(true);
  expect([...drawn].sort()).toEqual(['c0', 'c1', 'c2', 'c3']);
  pictures.pileMoves(true);
  at.top = 1;
  pictures.pileMoves(false);
  await makeAll();
  expect(drawn).toHaveLength(5);
  expect(drawn[4]).toBe('c4');
});

it('judges the phone by the first card alone', async () => {
  pace(100);
  const { draw } = pile(3);
  draw(new AbortController().signal);
  await makeAll();
  expect(pictures.slowPhone()).toBe(false);
  pace(1_000);
  pile(3).draw(new AbortController().signal);
  await makeAll();
  expect(pictures.slowPhone()).toBe(false);
  expect(drawn).toHaveLength(6);
});

it('makes the first file at once when opened again, though left in the middle of making one', async () => {
  // A worker that answers unless it has been closed, and copies that come when they are let.
  const copies: (() => void)[] = [];
  const workers: { closed: boolean }[] = [];
  class Maker {
    closed = false;
    onmessage: ((event: { data: Blob }) => void) | null = null;
    constructor() {
      workers.push(this);
    }
    postMessage() {
      if (!this.closed) queueMicrotask(() => this.onmessage?.({ data: new Blob(['png']) }));
    }
    terminate() {
      this.closed = true;
    }
  }
  vi.stubGlobal('OffscreenCanvas', class {});
  vi.stubGlobal('Worker', Maker);
  const copy = () => new Promise((made) => copies.push(() => made({ close: () => undefined })));
  vi.stubGlobal('createImageBitmap', copy);

  const leaving = new AbortController();
  const first = pile(1);
  first.draw(leaving.signal);
  await settle();
  expect(copies).toHaveLength(1);
  leaving.abort();
  pictures.releasePictures();
  copies.shift()!();
  await settle();

  const second = pile(1);
  second.draw(new AbortController().signal);
  await settle();
  copies.shift()!();
  await settle();
  expect(second.files).toEqual([0]);
  expect(first.files).toEqual([]);
  expect(workers.map(({ closed }) => closed)).toEqual([true, false]);
});

it('keeps up on a slow phone swiped without a rest, though no file is made meanwhile', async () => {
  pace(200);
  const { draw, files, held, at, all } = pile(8);
  draw(new AbortController().signal);
  await settle();
  pictures.pileMoves(true);
  for (let top = 1; top < 8; top += 1) {
    at.top = top;
    // Drawn by the time it is on top: the ones swiped past gave way to it.
    expect(all[top]!.canvas.width).toBeGreaterThan(0);
    pictures.pileTurned();
    await settle();
    expect(held()).toBeLessThanOrEqual(3);
  }
  pictures.pileMoves(false);
  await makeAll();
  // Those that gave way are drawn again, as far from the top as a slow phone goes.
  expect(new Set(files)).toEqual(new Set([0, 5, 6, 7]));
});
