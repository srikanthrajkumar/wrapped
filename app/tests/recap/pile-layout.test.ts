// Where the pile's cards stand: the values the Maintainer chose (30 Dec 2026), at rest, on the way
// and with motion reduced.

import { describe, expect, it } from 'vitest';
import { HINT_MS, layOut, lean, stand } from '../../src/recap/pile-layout';

const box = layOut(390, 676);
const at = (from: number, reduced = false) => stand(from, box, reduced);

describe('the size of a card', () => {
  it.each([
    [390, 676],
    [360, 556],
    [320, 404],
    [430, 1096],
  ])('is 9 by 16 and inside a port of %i by %i', (width, height) => {
    const { w, h, x, y } = layOut(width, height);
    expect(w / h).toBeCloseTo(9 / 16, 2);
    expect(h % 2).toBe(0);
    expect(w).toBeLessThanOrEqual(width * 0.84);
    expect(x * 2 + w).toBe(width);
    expect(y).toBeGreaterThan(0);
    // The two behind show under it, and the last ends above Share. Each is smaller about its middle.
    const last = stand(2, layOut(width, height), false)!;
    expect(last.y + (h * (1 + last.scale)) / 2).toBeLessThan(height - 44);
  });
});

describe('the pile at rest', () => {
  it('shows three cards, each lower, smaller and darker than the last', () => {
    expect(at(0)).toEqual({ x: box.x, y: box.y, turn: 0, scale: 1, opacity: 1, lift: 1, dim: 0 });
    for (const down of [1, 2]) {
      const card = at(down)!;
      expect(card.y - box.y).toBeCloseTo(down * (13 + box.h * 0.0225));
      expect(card.scale).toBeCloseTo(1 - 0.045 * down);
      expect(card.dim).toBeCloseTo(0.2 * down);
      expect(card.lift).toBe(0);
    }
    expect(at(3)).toBeNull();
    expect(at(-1)).toBeNull();
  });
});

describe('a swipe', () => {
  it('takes the top card off to the left, turning, as the rest come up', () => {
    const half = at(-0.5)!;
    expect(half.x).toBeCloseTo(box.x - box.width * 0.56);
    expect(half.y).toBeCloseTo(box.y + 5);
    expect(half.turn).toBeCloseTo(-3.5);
    expect(half.opacity).toBe(1);
    expect(at(0.5)!.scale).toBeCloseTo(1 - 0.0225);
    // A fourth is on its way before it is needed, still under the third.
    expect(at(2.5)!.y).toBeCloseTo(at(2)!.y);
    // Wholly off the screen by the end, its turned corners too.
    const turned = (7 * Math.PI) / 180;
    const reach = (box.w * Math.cos(turned) + box.h * Math.sin(turned)) / 2;
    expect(at(-0.999)!.x + box.w / 2 + reach).toBeLessThan(0);
  });
});

describe('with motion reduced', () => {
  it('only fades: nothing moves, turns or changes size on the way', () => {
    for (const off of [0.2, 0.5, 0.8]) {
      expect(at(-off, true)).toMatchObject({ x: box.x, y: box.y, turn: 0, scale: 1 });
      expect(at(-off, true)!.opacity).toBeCloseTo(1 - off);
      // The next waits under it, already in its place.
      expect(at(1 - off, true)).toEqual({ ...at(0, true)!, lift: 1 });
      expect(at(2 - off, true)).toEqual(at(1, true));
    }
  });
});

it('hints at a swipe with a small lean out and back, too small to change the card', () => {
  const way = Array.from({ length: 86 }, (_, i) => lean((HINT_MS * i) / 85));
  expect(way[0]).toBe(0);
  expect(way.at(-1)).toBeCloseTo(0);
  expect(lean(HINT_MS * 2)).toBeCloseTo(0);
  expect(Math.max(...way)).toBeCloseTo(0.13, 2);
  // One way out, one way back.
  const peak = way.indexOf(Math.max(...way));
  expect(way.every((by, i) => i === 0 || (i <= peak ? by >= way[i - 1]! : by <= way[i - 1]!))).toBe(
    true,
  );
});
