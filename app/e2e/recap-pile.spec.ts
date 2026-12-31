// Recap's pile (DESIGN.md "Recap"): the season's cards one on another on the whole screen, swiped
// off sideways, with Share for the one on top. On the iPhone's engine too, whose scrolling is what
// moves them there.

import { expect, test, type CDPSession, type Page } from '@playwright/test';
import { finishFirstLaunch } from './helpers';
import { hearSeason, holdDate, paceDrawing } from './recap-season';

test.describe.configure({ timeout: 60_000 });

const TITLES = [
  'My season',
  'The ragas I heard most',
  /^Your listening age is/,
  'The composers I heard most',
  'The artists I saw most',
  'My sabhas',
  'Who the songs were about',
  'What the artists wore',
];

/** What the phone remembers once the cards have been swiped, or the hint seen. */
const KNOWN = 'wrapped.recap-swipe-known';

async function open(page: Page, pace: 'quick' | 'slow' = 'quick', hint = false) {
  await holdDate(page);
  await paceDrawing(page, pace);
  // Swiped before on this phone, so nothing moves by itself.
  if (!hint) await page.addInitScript((key) => localStorage.setItem(key, '1'), KNOWN);
  await page.goto('/');
  await finishFirstLaunch(page);
  await hearSeason(page, 12);
  await page.goto('/recap');
  await expect(page.locator('[data-card]')).toHaveCount(TITLES.length);
  // The cloth has opened: the pile is at rest.
  await expect(page.getByRole('button', { name: 'Share: My season' })).toBeEnabled();
  // The iPhone's engine draws without a graphics chip here, and takes seconds over it.
  await expect(page.locator('.pile-half')).toHaveCount(0, { timeout: 15_000 });
}

/** The card a screen reader is on, and the one Share is for, are the one on top. */
async function onTop(page: Page, at: number) {
  // Come to rest: the title is the new card's from half way.
  await expect
    .poll(() => page.locator('[data-pile]').evaluate((node) => node.scrollLeft / node.clientWidth))
    .toBeCloseTo(at, 2);
  const title = TITLES[at]!;
  const pile = page.getByRole('region', { name: 'Recap' });
  await expect(pile.getByRole('heading', { level: 2 })).toHaveText(title);
  await expect(pile.getByText(`${at + 1} of ${TITLES.length}`)).toBeAttached();
  await expect(page.getByRole('button', { name: /^Share: / })).toHaveAccessibleName(
    title instanceof RegExp ? /^Share: Your listening age is/ : `Share: ${title}`,
  );
  // In the middle of the screen, over the others.
  const card = page.locator('[data-card]').nth(at);
  await expect
    .poll(async () => {
      const { x, width } = (await card.boundingBox())!;
      return Math.abs(x + width / 2 - page.viewportSize()!.width / 2);
    })
    .toBeLessThan(1);
}

/** One for the page: closed as the finger lifts, the browser can drop the swipe. */
const fingers = new WeakMap<Page, CDPSession>();

/** A finger across the pile: `far` to the left, or right when below nothing, `held` before it lifts. */
async function swipe(page: Page, far: number, held = 0) {
  const { width, height } = page.viewportSize()!;
  if (test.info().project.name === 'iphone-webkit') {
    // No finger to be had here: the scroll one would give, and the snap after it.
    await page
      .locator('[data-pile]')
      .evaluate((node, far) => node.scrollBy({ left: far, behavior: 'smooth' }), far);
    return;
  }
  const cdp = fingers.get(page) ?? (await page.context().newCDPSession(page));
  fingers.set(page, cdp);
  const from = width / 2 + far / 2;
  const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', x?: number) =>
    cdp.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: x === undefined ? [] : [{ x, y: height * 0.45 }],
    });
  await touch('touchStart', from);
  for (let step = 1; step <= 6; step += 1) {
    await touch('touchMove', from - (far * step) / 6);
    // A finger's pace: all at once, they are a fling no hand could make.
    await page.waitForTimeout(16);
  }
  await page.waitForTimeout(held);
  await touch('touchEnd');
}

test('a swipe takes one card off, back brings it back, and Share is for the one on top', async ({
  page,
}) => {
  await page.addInitScript(() => {
    const files: string[] = [];
    Object.assign(globalThis, { files });
    navigator.canShare = () => true;
    navigator.share = (data) => Promise.resolve(void files.push(data!.files![0]!.name));
  });
  await open(page);
  await onTop(page, 0);
  const share = page.getByRole('button', { name: /^Share: / });
  for (const at of [1, 2, 3]) {
    await swipe(page, 270);
    await onTop(page, at);
  }
  await expect(share).toBeEnabled();
  await share.click();
  await swipe(page, -270);
  await onTop(page, 2);
  await expect(share).toBeEnabled();
  await share.click();
  expect(await page.evaluate(() => (globalThis as unknown as { files: string[] }).files)).toEqual([
    'carnatic-live-composers.png',
    'carnatic-live-listening-age.png',
  ]);
  // A short one lets go of the card. (Without a finger there is no letting go.)
  if (test.info().project.name !== 'iphone-webkit') await swipe(page, 40, 400);
  await onTop(page, 2);
  // Past the first there is nothing.
  for (const at of [1, 0, 0]) {
    await swipe(page, -270);
    await onTop(page, at);
  }
});

test('three cards show, the swiped one turns, and only what is seen is on the screen', async ({
  page,
}) => {
  await open(page);
  const seen = () =>
    page
      .locator('[data-card]')
      .evaluateAll((all) =>
        all.flatMap((card, i) => (getComputedStyle(card).visibility === 'visible' ? [i] : [])),
      );
  expect(await seen()).toEqual([0, 1, 2]);
  // Held half way: the scroll is the finger's, and the cards follow it.
  await page.locator('[data-pile]').evaluate((node) => {
    node.style.scrollSnapType = 'none';
    node.scrollLeft = node.clientWidth / 2;
  });
  await expect.poll(seen).toEqual([0, 1, 2, 3]);
  const turn = await page
    .locator('[data-card]')
    .first()
    .evaluate((card) => {
      const { a, b } = new DOMMatrix(getComputedStyle(card).transform);
      return (Math.atan2(b, a) * 180) / Math.PI;
    });
  expect(turn).toBeCloseTo(-3.5, 0);
});

test('arrow keys and buttons move the pile, and focus goes top, pile, Share', async ({ page }) => {
  await open(page);
  const h1 = page.getByRole('heading', { name: 'Recap', level: 1 });
  await expect(h1).toBeFocused();
  await page.keyboard.press('ArrowRight');
  await onTop(page, 1);
  // Two quick presses are two cards.
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowRight');
  await onTop(page, 3);
  await page.keyboard.press('ArrowLeft');
  await onTop(page, 2);

  // Safari's Tab skips buttons unless asked not to, and its engine here does the same.
  if (test.info().project.name !== 'iphone-webkit') {
    const order: string[] = [];
    for (let i = 0; i < 4; i += 1) {
      await page.keyboard.press('Tab');
      order.push(
        await page.evaluate(
          () =>
            document.activeElement!.getAttribute('aria-label') ??
            document.activeElement!.getAttribute('role')!,
        ),
      );
    }
    expect(order).toEqual([
      'region',
      'Previous card',
      expect.stringMatching(/^Share: Your listening age/),
      'Next card',
    ]);
  }
  const forward = page.getByRole('button', { name: 'Next card' });
  await forward.focus();
  // Out of sight on a phone until a keyboard gets there.
  await page.keyboard.press('Enter');
  await onTop(page, 3);
  for (let i = 0; i < 6; i += 1) await page.keyboard.press('Enter');
  await onTop(page, 7);
  // At the last, it stays where the focus is and says it does nothing.
  await expect(forward).toBeFocused();
  await expect(forward).toHaveAttribute('aria-disabled', 'true');
});

test("the arrows are the menu's while it is open, and the pile's again after", async ({ page }) => {
  await open(page);
  await page.getByRole('button', { name: /^Choose dates: / }).click();
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Escape');
  await expect(page.getByRole('menu')).toHaveCount(0);
  await onTop(page, 0);
  await page.keyboard.press('ArrowRight');
  await onTop(page, 1);
});

test('a tap on a card further down brings it to the top', async ({ page }) => {
  await open(page);
  const { x, y, width, height } = (await page.locator('[data-card]').first().boundingBox())!;
  await page.touchscreen.tap(x + width / 2, y + height + 6);
  await onTop(page, 1);
  // The one on top stays where it is.
  await page.touchscreen.tap(x + width / 2, y + height / 2);
  await onTop(page, 1);
});

test('the closed cloth opens once, and a swipe needn’t wait for it', async ({ page }) => {
  await open(page);
  // The page anew, its clock let run only as far as each step.
  await page.addInitScript(() => {
    const real = Element.prototype.animate;
    const held: Animation[] = [];
    Object.assign(globalThis, { held });
    Element.prototype.animate = function (...how) {
      const animation = real.apply(this, how);
      if (this.closest('.pile-half') && held.length < 4) {
        animation.pause();
        held.push(animation);
      }
      return animation;
    };
  });
  await page.reload();
  const halves = page.locator('.pile-half');
  await expect(halves).toHaveCount(2);
  const first = page.locator('[data-card]').first();
  const edges = async (at: number) => {
    await page.evaluate((at) => {
      for (const one of (globalThis as unknown as { held: Animation[] }).held) one.currentTime = at;
    }, at);
    const card = (await first.boundingBox())!;
    const [above, below] = [
      (await halves.first().boundingBox())!,
      (await halves.last().boundingBox())!,
    ];
    return [above.y + above.height - card.y, below.y - card.y].map((edge) => edge / card.height);
  };
  // Closed, the two gold edges meet in the middle; open, they lie on the card's own.
  for (const edge of await edges(300)) expect(edge).toBeCloseTo(0.5, 2);
  const [top, foot] = await edges(1280);
  expect(top).toBeCloseTo(500 / 1920, 2);
  expect(foot).toBeCloseTo(1420 / 1920, 2);
  // Still opening, as far as the page knows.
  await swipe(page, 270);
  await onTop(page, 1);
  await page.evaluate(() => {
    for (const one of (globalThis as unknown as { held: Animation[] }).held) one.finish();
  });
  await expect(halves).toHaveCount(0);
  await onTop(page, 1);
});

test.describe('with motion reduced', () => {
  test.use({ contextOptions: { reducedMotion: 'reduce' } });

  test('no cloth opens, and cards fade in place', async ({ page }) => {
    await page.addInitScript(() => {
      const moved: string[] = [];
      Object.assign(globalThis, { moved });
      const real = Element.prototype.animate;
      Element.prototype.animate = function (frames, how) {
        moved.push(JSON.stringify(frames));
        return real.call(this, frames, how);
      };
    });
    await open(page);
    await page.keyboard.press('ArrowRight');
    await onTop(page, 1);
    const moved = await page.evaluate(() => (globalThis as unknown as { moved: string[] }).moved);
    expect(moved.length).toBeGreaterThan(0);
    expect(moved.join()).not.toMatch(/transform/);
    // By hand too: half way off, the card stands straight in its place, half gone.
    await page.locator('[data-pile]').evaluate((node) => {
      node.style.scrollSnapType = 'none';
      node.scrollLeft = node.clientWidth * 1.5;
    });
    const card = page.locator('[data-card]').nth(1);
    await expect
      .poll(() => card.evaluate((node) => Number(getComputedStyle(node).opacity)))
      .toBeCloseTo(0.5, 1);
    expect(
      await card.evaluate((node) => {
        const { a, b, c, d } = new DOMMatrix(getComputedStyle(node).transform);
        return [a, b, c, d];
      }),
    ).toEqual([1, 0, 0, 1]);
  });
});

const SCREENS = [
  ['a small phone', 360, 640, '100%'],
  ['200% text', 390, 664, '200%'],
  ['200% text on a small phone', 320, 568, '200%'],
  ['a phone on its side', 740, 360, '100%'],
  ['a wide window', 1280, 800, '100%'],
] as const;

test('a slow phone has no cloth to open, and draws only the cards near the top', async ({
  page,
}) => {
  await page.addInitScript(() => {
    const seen = { cloth: false };
    Object.assign(globalThis, { seen });
    const look = () => {
      seen.cloth ||= document.querySelector('.pile-half') !== null;
      requestAnimationFrame(look);
    };
    look();
  });
  await open(page, 'slow');
  /** The cards drawn so far, as pictures. */
  const drawn = () =>
    page
      .locator('[data-card]')
      .evaluateAll((cards) => cards.flatMap((card, i) => (card.querySelector('img') ? [i] : [])));
  await expect.poll(drawn).toEqual([0, 1, 2, 3]);
  await page.waitForTimeout(500);
  expect(await drawn()).toEqual([0, 1, 2, 3]);
  expect(
    await page.evaluate(() => (globalThis as unknown as { seen: { cloth: boolean } }).seen.cloth),
  ).toBe(false);

  await page.keyboard.press('ArrowRight');
  await onTop(page, 1);
  await expect.poll(drawn).toEqual([0, 1, 2, 3, 4]);
  // The same pile to the last card, each one to share.
  for (let at = 2; at < TITLES.length; at += 1) {
    await page.keyboard.press('ArrowRight');
    await onTop(page, at);
    await expect(page.getByRole('button', { name: /^Share: / })).toBeEnabled();
  }
});

test('Recap opened ten times leaves nothing behind', async ({ page }) => {
  await page.addInitScript(() => {
    const kept = {
      workers: 0,
      pictures: new Set<string>(),
      canvases: new Set<HTMLCanvasElement>(),
    };
    Object.assign(globalThis, { kept });
    const Real = Worker;
    globalThis.Worker = class extends Real {
      constructor(...how: ConstructorParameters<typeof Worker>) {
        super(...how);
        kept.workers += 1;
      }
      override terminate() {
        kept.workers -= 1;
        super.terminate();
      }
    };
    const { createObjectURL, revokeObjectURL } = URL;
    URL.createObjectURL = (of) => {
      const url = createObjectURL.call(URL, of);
      kept.pictures.add(url);
      return url;
    };
    URL.revokeObjectURL = (url) => {
      kept.pictures.delete(url);
      revokeObjectURL.call(URL, url);
    };
    const real = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (
      this: HTMLCanvasElement,
      ...given: [string]
    ) {
      kept.canvases.add(this);
      return real.apply(this, given);
    } as typeof real;
  });
  await open(page);
  const back = page
    .getByRole('link', { name: 'Diary' })
    .or(page.getByRole('button', { name: 'Diary' }));
  const card = page.getByRole('link', { name: /^Recap/ });
  await back.first().click();
  await expect(card).toBeVisible();
  /** Recap's canvases still holding memory. The Diary's own, Silk, is 816 wide and stays. */
  const left = () =>
    page.evaluate(() => {
      const { workers, pictures, canvases } = (
        globalThis as unknown as {
          kept: { workers: number; pictures: Set<string>; canvases: Set<HTMLCanvasElement> };
        }
      ).kept;
      const held = [...canvases].filter((one) => one.width === 1080 || one.width === 320);
      return { workers, pictures: pictures.size, canvases: held.length };
    });
  const nothing = { workers: 0, pictures: 0, canvases: 0 };
  await expect.poll(left).toEqual(nothing);

  // Left at rest, while the cloth opens, and before a card is drawn, by turns.
  for (let time = 0; time < 9; time += 1) {
    await card.click();
    if (time % 3 < 2) await expect(page.locator('[data-card]').first()).toBeAttached();
    if (time % 3 === 0)
      await expect(page.getByRole('button', { name: 'Share: My season' })).toBeEnabled();
    await back.first().click();
    await expect(card).toBeVisible();
  }
  await expect.poll(left).toEqual(nothing);
});

test.describe('the hint that the cards go sideways', () => {
  /** How far to the left the top card has been, a frame at a time, since the page loaded. */
  const watch = (page: Page) =>
    page.addInitScript(() => {
      const hint = { far: 0, now: 0, titles: new Set<string>() };
      Object.assign(globalThis, { hint });
      let rest: number | null = null;
      const look = () => {
        const card = document.querySelector<HTMLElement>('[data-card]');
        const x = card && /translate3d\((-?[\d.]+)px/.exec(card.style.transform)?.[1];
        if (x) {
          rest ??= Number(x);
          hint.now = rest - Number(x);
          hint.far = Math.max(hint.far, hint.now);
          hint.titles.add(document.querySelector('[role="region"] h2')?.textContent ?? '');
        } else rest = null;
        requestAnimationFrame(look);
      };
      look();
    });
  const hint = (page: Page) =>
    page.evaluate(() => {
      const { far, now, titles } = (
        globalThis as unknown as { hint: { far: number; now: number; titles: Set<string> } }
      ).hint;
      return { far, now, titles: [...titles] };
    });
  const known = (page: Page) => page.evaluate((key) => localStorage.getItem(key), KNOWN);
  /** Long enough for it to have come and gone. */
  const pass = (page: Page) => page.waitForTimeout(2_500);

  for (const pace of ['quick', 'slow'] as const)
    test(`plays once, on a ${pace} phone, and says nothing`, async ({ page }) => {
      await watch(page);
      await open(page, pace, true);
      // Nine frames at the least, which the iPhone's engine takes seconds over here.
      await expect.poll(() => known(page), { timeout: 15_000 }).toBe('1');
      const { far, now, titles } = await hint(page);
      expect(far).toBeGreaterThan(page.viewportSize()!.width * 0.08);
      expect(far).toBeLessThan(page.viewportSize()!.width * 0.16);
      expect(now).toBeCloseTo(0, 1);
      // Still the first card's words and its Share.
      expect(titles).toEqual(['My season']);
      await onTop(page, 0);

      await page.reload();
      await expect(page.getByRole('button', { name: 'Share: My season' })).toBeEnabled();
      await expect(page.locator('.pile-half')).toHaveCount(0, { timeout: 15_000 });
      await pass(page);
      expect((await hint(page)).far).toBe(0);
    });

  test('a touch ends it, and it isn’t counted as seen until it has played or been swiped', async ({
    page,
  }) => {
    await watch(page);
    await open(page, 'quick', true);
    await page.waitForFunction(
      () => (globalThis as unknown as { hint: { now: number } }).hint.now > 5,
    );
    await page.locator('[data-pile]').dispatchEvent('pointerdown');
    // Home within a few frames, however long this engine takes over one, and there it stays.
    await expect.poll(async () => (await hint(page)).now).toBeCloseTo(0, 1);
    await pass(page);
    expect((await hint(page)).now).toBeCloseTo(0, 1);
    expect(await known(page)).toBeNull();
    await swipe(page, 270);
    await onTop(page, 1);
    expect(await known(page)).toBe('1');
  });

  test('swiped before it starts, it never does', async ({ page }) => {
    await watch(page);
    await page.addInitScript(() => {
      // Its wait never ends by itself here: only the swipe comes.
      const real = setTimeout;
      globalThis.setTimeout = ((does: () => void, ms?: number, ...rest: unknown[]) =>
        real(does, ms === 500 ? 3_000 : ms, ...rest)) as typeof setTimeout;
    });
    await open(page, 'quick', true);
    await swipe(page, 270);
    await onTop(page, 1);
    await swipe(page, -270);
    await onTop(page, 0);
    await page.evaluate(() => {
      (globalThis as unknown as { hint: { far: number } }).hint.far = 0;
    });
    await page.waitForTimeout(4_000);
    expect((await hint(page)).far).toBe(0);
    expect(await known(page)).toBe('1');
  });

  test('not with motion reduced', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await watch(page);
    await open(page, 'quick', true);
    await pass(page);
    expect((await hint(page)).far).toBe(0);
    expect(await known(page)).toBeNull();
  });
});

test('the pile fits every screen, and turning the phone keeps the card on top', async ({
  page,
}) => {
  await open(page);
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowRight');
  await onTop(page, 2);
  for (const [name, width, height, text] of SCREENS) {
    await page.setViewportSize({ width, height });
    await page.evaluate((size) => (document.documentElement.style.fontSize = size), text);
    await onTop(page, 2);
    const card = (await page.locator('[data-card]').nth(2).boundingBox())!;
    expect(card.x, name).toBeGreaterThanOrEqual(0);
    // Never too small to read; a screen too short for that scrolls to Share.
    expect(card.height, name).toBeGreaterThan(290);
    const page_ = await page.evaluate(() => ({
      over: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      tall: document.documentElement.scrollHeight,
    }));
    expect(page_.over, name).toBe(0);
    if (height > 500) expect(page_.tall, name).toBe(height);
    const share = page.getByRole('button', { name: /^Share: / });
    await share.scrollIntoViewIfNeeded();
    await expect(share).toBeInViewport({ ratio: 1 });
    // The feet of the cards behind end above it.
    const last = (await page.locator('[data-card]').nth(4).boundingBox())!;
    expect(last.y + last.height, name).toBeLessThan((await share.boundingBox())!.y);
  }
});

test('a move under way is finished though the window changes meanwhile', async ({ page }) => {
  await open(page);
  // As when a browser's bar slides away.
  await page.evaluate(() => {
    const port = document.querySelector('[data-pile]')!;
    port.addEventListener(
      'scroll',
      () => window.visualViewport!.dispatchEvent(new Event('resize')),
      { once: true },
    );
  });
  await page.keyboard.press('ArrowRight');
  await onTop(page, 1);

  const { width, height } = page.viewportSize()!;
  await page.keyboard.press('ArrowRight');
  await page.setViewportSize({ width, height: height - 60 });
  await onTop(page, 2);
});

test('two fingers enlarge a card, and one then moves about it without swiping it off', async ({
  page,
}) => {
  test.skip(test.info().project.name === 'iphone-webkit', 'only Chromium can be pinched here');
  await open(page);
  const cdp = await page.context().newCDPSession(page);
  const zoom = () => page.evaluate(() => window.visualViewport!.scale);
  /** Two fingers, each this far from the middle, moved to that far. */
  const pinch = async (from: number, to: number) => {
    const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', apart?: number) =>
      cdp.send('Input.dispatchTouchEvent', {
        type,
        touchPoints:
          apart === undefined
            ? []
            : [
                { x: 195 - apart, y: 300, id: 0 },
                { x: 195 + apart, y: 300, id: 1 },
              ],
      });
    await touch('touchStart', from);
    for (let i = 1; i <= 12; i++) {
      await touch('touchMove', from + ((to - from) * i) / 12);
      await page.waitForTimeout(16);
    }
    await touch('touchEnd');
  };
  await pinch(40, 120);
  await expect.poll(zoom).toBeGreaterThan(1.5);
  const left = () => page.evaluate(() => window.visualViewport!.offsetLeft);
  const before = await left();
  await swipe(page, 120);
  await expect.poll(left).toBeGreaterThan(before + 20);
  expect(await page.locator('[data-pile]').evaluate((node) => node.scrollLeft)).toBe(0);

  // Back at its own size, a swipe is a swipe.
  await pinch(150, 20);
  await expect.poll(zoom).toBeCloseTo(1, 2);
  await swipe(page, 270);
  await onTop(page, 1);
});

test.describe('with a mouse', () => {
  test.use({ isMobile: false, hasTouch: false, viewport: { width: 1280, height: 800 } });

  test('arrows stand beside Share', async ({ page }) => {
    await open(page);
    const forward = page.getByRole('button', { name: 'Next card' });
    const share = page.getByRole('button', { name: /^Share: / });
    expect((await forward.boundingBox())!.width).toBeGreaterThanOrEqual(48);
    expect((await forward.boundingBox())!.x).toBeGreaterThan((await share.boundingBox())!.x);
    await forward.click();
    await onTop(page, 1);
    await page.getByRole('button', { name: 'Previous card' }).click();
    await onTop(page, 0);
  });
});
