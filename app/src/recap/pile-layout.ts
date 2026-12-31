// Where each card of the pile stands (the values in the Maintainer's sample, 30 Dec 2026). Kept
// free of React and of measuring, so it can be tested alone.

export const REDUCED = '(prefers-reduced-motion: reduce)';

/** How many cards show at rest: the top one, and the feet of the two behind it. */
export const NEAR = 3;
/** The port runs on behind Share by this much, so a lifted card's shadow is never cut. */
const BEHIND = 44;

export interface Box {
  /** The port: a swipe moves the track by its width. */
  width: number;
  height: number;
  /** A card, and where the top one stands. */
  w: number;
  h: number;
  x: number;
  y: number;
}

/** A card 9 by 16, as large as fits 84% of the width and the height less 60. */
export function layOut(width: number, height: number): Box {
  const room = height - BEHIND;
  const w = Math.floor(Math.min(width * 0.84, ((room - 60) * 9) / 16));
  // Even, so each half of the closed cloth is a whole number high.
  const h = 2 * Math.round((w * 8) / 9);
  return { width, height, w, h, x: (width - w) / 2, y: (room - h) / 2 - 16 };
}

export interface Stand {
  x: number;
  y: number;
  turn: number;
  scale: number;
  opacity: number;
  /** How far its lifted shadow shows, and how dark it stands. */
  lift: number;
  dim: number;
}

/**
 * How a card stands `from` cards from the top: 1 is the next one down, -1 the last one swiped off,
 * and between them on its way. Null when it isn't seen.
 */
export function stand(from: number, box: Box, reduced: boolean): Stand | null {
  if (from < 0) {
    const off = -from;
    if (reduced)
      return off >= 1
        ? null
        : { x: box.x, y: box.y, turn: 0, scale: 1, opacity: 1 - off, lift: 0, dim: 0 };
    if (off >= 1) return null;
    return {
      x: box.x - off * box.width * 1.12,
      y: box.y + off * 10,
      turn: -7 * off,
      scale: 1,
      opacity: 1,
      lift: 1,
      dim: 0,
    };
  }
  if (from >= NEAR) return null;
  // Reduced, a card is always at one step or another: the next is already in place under the one
  // that fades.
  const down = Math.min(
    reduced ? Math.max(0, Math.ceil(from) - (from % 1 ? 1 : 0)) : from,
    NEAR - 1,
  );
  return {
    x: box.x,
    y: box.y + down * (13 + box.h * 0.0225),
    turn: 0,
    scale: 1 - 0.045 * down,
    opacity: 1,
    lift: down < 1 ? 1 - down : 0,
    dim: 0.2 * down,
  };
}

/** The hint that the cards go sideways: how long after the opening it starts, and how long it takes. */
export const HINT_WAIT_MS = 500;
export const HINT_MS = 850;
/** How far the top card leans, of a whole swipe: enough for the next one's edge to show. */
const LEAN = 0.13;

/** How far off the pile the top card is, `t` ms into the hint: out quickly, and gently back. */
export function lean(t: number): number {
  const u = Math.min(Math.max(t / HINT_MS, 0), 1);
  return LEAN * Math.sin(Math.PI * u ** 0.8) ** 2;
}

/** Put a card where it stands. Only what changes without a repaint is touched. */
export function place(card: HTMLElement, from: number, box: Box, reduced: boolean) {
  const at = stand(from, box, reduced);
  card.style.visibility = at ? 'visible' : 'hidden';
  if (!at) return;
  card.style.transform = `translate3d(${at.x}px, ${at.y}px, 0) rotate(${at.turn}deg) scale(${at.scale})`;
  card.style.opacity = String(at.opacity);
  for (const [name, value] of [
    ['lift', at.lift],
    ['dim', at.dim],
  ] as const) {
    const layer = card.querySelector<HTMLElement>(`[data-${name}]`)!;
    layer.style.opacity = String(value);
    layer.style.visibility = value > 0 ? 'inherit' : 'hidden';
  }
}
