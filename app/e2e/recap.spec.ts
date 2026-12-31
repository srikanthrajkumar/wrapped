// Recap (User Story 5; DESIGN.md "Recap") and its card in the Diary: the card shows only once a
// concert is heard, says when Recap opens until five are, then opens the page, whose cards are
// drawn on the phone, offline too, and shared as pictures. How the pile moves is
// recap-pile.spec.ts's.

import { expect, test, type Page } from '@playwright/test';
import { LINE_SIZE } from '../src/recap/cards/card';
import { TEXT_WIDTH } from '../src/recap/cloth';
import { LINES } from '../src/recap/lines';
import { harnessScript } from './harness/build';
import type { Harness } from './harness/entry';
import { finishFirstLaunch, logConcert, openHub, readTable, tab } from './helpers';
import { hearSeason, holdDate } from './recap-season';

// Whole seasons are logged and pictures drawn at full size: up to 35 s on a busy four-core box.
test.describe.configure({ timeout: 60_000 });

const DAY = '2026-12-20';

async function hearOne(page: Page) {
  await page.addScriptTag({ content: await harnessScript() });
  await page.evaluate(async (date) => {
    const { events, items } = (globalThis as unknown as { harness: Harness }).harness;
    const event = await events.createEvent({ kind: 'concert', date });
    await items.addItem(event.id, { title: 'Tillana' });
  }, DAY);
}

test('the Recap card waits for a heard concert, then opens and closes its sheet', async ({
  page,
}) => {
  await holdDate(page, `${DAY}T19:00:00`);
  await page.goto('/');
  await finishFirstLaunch(page);

  // None heard: the Diary is its empty state alone.
  await tab(page, 'Diary').click();
  await expect(page.getByText('Nothing heard yet')).toBeVisible();
  const card = page.getByRole('button', { name: /^Recap/ });
  await expect(card).toHaveCount(0);

  // One heard: the card stands above the list, a real button that opens a dialog.
  await hearOne(page);
  await expect(card).toBeVisible();
  await expect(card).toHaveAccessibleName('Recap Opens after five concerts');
  await expect(card).toHaveAttribute('aria-haspopup', 'dialog');
  const list = page.getByRole('main').getByRole('listitem');
  await expect(list).toHaveCount(1);
  expect((await card.boundingBox())!.y).toBeLessThan((await list.boundingBox())!.y);

  const sheet = page.getByRole('dialog', { name: 'Opens after five concerts' });
  const opened = async () => {
    await card.click();
    await expect(sheet).toBeVisible();
    await expect(sheet).toContainText('The ragas, composers and artists you heard most');
    // Focus is kept inside while it is open.
    await page.keyboard.press('Tab');
    expect(await sheet.evaluate((node) => node.contains(document.activeElement))).toBe(true);
  };
  const closed = async () => {
    await expect(sheet).toHaveCount(0);
    await expect(card).toBeFocused();
  };

  // Closed by its button.
  await opened();
  await sheet.getByRole('button', { name: 'Close' }).click();
  await closed();
  // By Escape.
  await opened();
  await page.keyboard.press('Escape');
  await closed();
  // By a tap outside it, on the scrim above.
  await opened();
  await page.mouse.click(195, 40);
  await closed();
  // Nothing was written: the card only tells.
  await expect(list).toHaveCount(1);
});

/** Files handed to the share sheet, and what the sheet answers, in place of the phone's own. */
async function stubShare(page: Page) {
  await page.addInitScript(() => {
    const seen = { files: [] as File[], text: [] as string[], refuse: '' };
    Object.assign(globalThis, { shared: seen });
    navigator.canShare = (data) => (data?.files?.length ?? 0) > 0;
    navigator.share = (data) => {
      if (seen.refuse) return Promise.reject(new DOMException('no', seen.refuse));
      seen.files.push(...(data?.files ?? []));
      seen.text.push([data?.title, data?.text, data?.url].filter(Boolean).join());
      return Promise.resolve();
    };
  });
}

async function openRecap(page: Page, concerts: number) {
  await holdDate(page);
  await page.goto('/');
  await finishFirstLaunch(page);
  await hearSeason(page, concerts);
  await tab(page, 'Diary').click();
  await page.getByRole('link', { name: /^Recap/ }).click();
  // A screen reader starts at the page's title.
  await expect(page.getByRole('heading', { name: 'Recap', level: 1 })).toBeFocused();
}

const cards = (page: Page) => page.locator('[data-card]');
/** The card on top, as a screen reader has it: its title, its place and what it says. */
const pile = (page: Page) => page.getByRole('region', { name: 'Recap' });
const says = (page: Page) => pile(page).getByRole('list');
const next = (page: Page) => page.keyboard.press('ArrowRight');
/** Share, on the card with this title. */
const shareButton = (page: Page, title: string) =>
  page.getByRole('button', { name: `Share: ${title}`, exact: true });
const RAGAS = 'The ragas I heard most';

test('Recap opens at five concerts heard, and not before', async ({ page }) => {
  await holdDate(page);
  await page.goto('/');
  await finishFirstLaunch(page);
  await hearSeason(page, 4);
  await tab(page, 'Diary').click();
  await expect(page.getByRole('button', { name: 'Recap Opens after five concerts' })).toBeVisible();
  // Its address leads back to the Diary until it opens.
  await page.goto('/recap');
  await expect(page).toHaveURL(/\/diary$/);

  await hearSeason(page, 1, 4);
  const card = page.getByRole('link', { name: 'Recap 5 concerts' });
  await card.click();
  await expect(page).toHaveURL(/\/recap$/);
  await expect(says(page)).toContainText('5 concerts');
  // The whole screen is the pile's: no tabs, and Diary at the top left leads back.
  await expect(page.getByRole('navigation')).toHaveCount(0);
  await page.getByRole('main').getByRole('link', { name: 'Diary' }).click();
  await expect(card).toBeVisible();
});

test('every card is drawn offline, read out, and shared as a 1080 by 1920 picture', async ({
  page,
  context,
}) => {
  await stubShare(page);
  await holdDate(page);
  await page.goto('/');
  await finishFirstLaunch(page);
  await hearSeason(page, 12);
  // Recap's own code is in the second download: wait until the phone has it all, then go offline.
  await expect
    .poll(() =>
      page.evaluate(async () => {
        const keys = await Promise.all(
          (await caches.keys()).map(async (name) => (await caches.open(name)).keys()),
        );
        return keys.flat().filter(({ url }) => url.includes('phase2-')).length;
      }),
    )
    .toBeGreaterThanOrEqual(3);
  await context.setOffline(true);
  await page.goto('/recap');

  await expect(cards(page).first()).toBeVisible();
  const ids = await cards(page).evaluateAll((all) =>
    all.map((card) => (card as HTMLElement).dataset.card!),
  );
  expect(ids).toEqual([
    'my-season',
    // The rarest raga waits for a catalog that marks its doubtful names.
    'top-ragas',
    'listening-age',
    'composers',
    'artists',
    'sabhas',
    'who-the-songs-were-about',
    'colours',
  ]);
  // What a card draws is there to be read, its names and counts together.
  const words: Record<string, RegExp> = {
    'my-season': /^12 concerts/,
    'top-ragas': /Kalyani, \d/,
    'listening-age': /^\d+/,
    composers: /Tyagaraja/,
  };
  for (const [i, id] of ids.entries()) {
    await expect(pile(page).getByText(`${i + 1} of ${ids.length}`)).toBeAttached();
    if (words[id]) await expect(says(page)).toContainText(words[id]);
    // The composition's line is read in its own language.
    if (id === 'top-ragas')
      await expect(says(page).getByRole('listitem').first()).toHaveAttribute('lang', 'te-Latn');
    const share = page.getByRole('button', { name: /^Share: / });
    await expect(share).toBeEnabled();
    // The picture has taken the canvas's place, and the canvas's memory is let go.
    const card = page.locator(`[data-card="${id}"]`);
    await expect
      .poll(() =>
        card.locator('canvas').evaluateAll((all: HTMLCanvasElement[]) => all.map((c) => c.width)),
      )
      .toEqual([0]);
    expect(await card.locator('img').evaluate((img: HTMLImageElement) => img.naturalWidth)).toBe(
      1080,
    );
    await share.click();
    await next(page);
  }
  // Every line there is fits, in the font the cards are drawn in.
  const widths = await page.evaluate(
    ([lines, size]) => {
      const ctx = new OffscreenCanvas(1, 1).getContext('2d')!;
      ctx.font = `400 ${size}px "Source Sans 3"`;
      const loaded = document.fonts.check(ctx.font);
      return lines.map((text) => ({ text, loaded, width: ctx.measureText(text).width }));
    },
    [LINES.map(({ text }) => text), LINE_SIZE] as const,
  );
  expect(widths.filter(({ loaded, width }) => !loaded || width > TEXT_WIDTH)).toEqual([]);

  const shared = await page.evaluate(async () => {
    const { files, text } = (globalThis as unknown as { shared: { files: File[]; text: string[] } })
      .shared;
    const size = async (file: File) => {
      const picture = await createImageBitmap(file);
      const { width, height } = picture;
      const ctx = new OffscreenCanvas(width, height).getContext('2d')!;
      ctx.drawImage(picture, 0, 0);
      // Something is drawn where the cloth and the title are: more than one flat colour.
      const drawn = [100, 600].every((y) => {
        const row = new Uint32Array(ctx.getImageData(0, y, width, 24).data.buffer);
        return new Set(row).size > 8;
      });
      // Across the middle of the listening age's number: cut from cloth, on the card's dark.
      const across = ctx.getImageData(72, 640, 936, 1).data;
      const lit = across.filter((_, i) => i % 4 === 0 && across[i]! > 60).length;
      const number = !file.name.includes('listening-age') || (lit > 100 && lit < 900);
      return { name: file.name, type: file.type, width, height, drawn, number };
    };
    return { files: await Promise.all(files.map(size)), text };
  });
  expect(shared.files).toEqual(
    ids.map((id) => ({
      name: `carnatic-live-${id}.png`,
      type: 'image/png',
      width: 1080,
      height: 1920,
      drawn: true,
      number: true,
    })),
  );
  // The picture goes alone: words beside it make some apps send the words and drop it.
  expect(shared.text.every((text) => text === '')).toBe(true);
});

test('Share falls back to a download, and closing the share sheet does nothing', async ({
  page,
}) => {
  await stubShare(page);
  await openRecap(page, 5);
  const share = shareButton(page, 'My season');
  await expect(share).toBeEnabled();
  const refuse = (name: string) =>
    page.evaluate((name) => {
      (globalThis as unknown as { shared: { refuse: string } }).shared.refuse = name;
    }, name);
  let downloads = 0;
  page.on('download', () => downloads++);

  await refuse('AbortError');
  await share.click();
  // One at a time on the page: while the sheet is opening, no other card's Share does anything.
  await page.evaluate(() => {
    const real = navigator.share;
    let open = false;
    navigator.share = () => {
      if (open) return Promise.reject(new DOMException('no', 'InvalidStateError'));
      open = true;
      return new Promise((resolve) => {
        Object.assign(globalThis, {
          closeSheet: () => {
            navigator.share = real;
            resolve();
          },
        });
      });
    };
  });
  await share.click();
  await next(page);
  await shareButton(page, RAGAS).click();
  await page.evaluate(() => (globalThis as unknown as { closeSheet(): void }).closeSheet());

  await refuse('NotAllowedError');
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    shareButton(page, RAGAS).click(),
  ]);
  expect(download.suggestedFilename()).toBe('carnatic-live-top-ragas.png');
  expect(downloads).toBe(1);
});

test('the dates can be chosen, and a concert logged since is counted', async ({ page }) => {
  await openRecap(page, 8);
  await expect(says(page)).toContainText('8 concerts');
  await next(page);
  await expect(says(page)).toContainText('Kalyani');
  await page.getByRole('button', { name: 'Choose dates: 1–8 Dec 2026' }).click();
  await page.getByRole('menuitemradio', { name: 'Choose dates' }).click();
  const sheet = page.getByRole('dialog', { name: 'Choose dates' });
  await sheet.getByLabel('To').fill('2026-12-03');
  await sheet.getByRole('button', { name: 'Close' }).click();
  // Back at the first card, which tells of the dates chosen. So does the picture that is shared.
  await expect(says(page)).toContainText('3 concerts');
  await expect(shareButton(page, 'My season')).toBeEnabled();
  // Focus is back on what opened the menu, the menu's item being gone.
  const dates = page.getByRole('button', { name: 'Choose dates: 1–3 Dec 2026' });
  await expect(dates).toBeFocused();

  // Dates with no concert in them say so, with the menu still there to change them.
  await dates.click();
  await page.getByRole('menuitemradio', { name: 'Choose dates' }).click();
  await sheet.getByLabel('From').fill('2025-01-01');
  await sheet.getByLabel('To').fill('2025-01-02');
  await sheet.getByRole('button', { name: 'Close' }).click();
  await expect(page.getByText('No events in these dates')).toBeVisible();
  await page.getByRole('button', { name: 'Choose dates: 1–2 Jan 2025' }).click();
  await page.getByRole('menuitemradio', { name: 'This season' }).click();
  await expect(says(page)).toContainText('8 concerts');

  // One logged since, as on another phone: the card on top stays there, and is drawn again.
  await next(page);
  await expect(shareButton(page, RAGAS)).toBeEnabled();
  const picture = page.locator('[data-card="top-ragas"] img');
  const before = await picture.getAttribute('src');
  await hearSeason(page, 1, 8);
  await expect(picture).not.toHaveAttribute('src', before!);
  await expect(shareButton(page, RAGAS)).toBeEnabled();
  await page.keyboard.press('ArrowLeft');
  await expect(says(page)).toContainText('9 concerts');
});

test('a season with no songs logged has My season alone, on plain cloth', async ({ page }) => {
  await holdDate(page);
  await page.goto('/');
  await finishFirstLaunch(page);
  await page.addScriptTag({ content: await harnessScript() });
  await page.evaluate(async () => {
    const { events } = (globalThis as unknown as { harness: Harness }).harness;
    for (const day of ['04', '07', '11', '15', '18'])
      await events.createEvent({ kind: 'concert', date: `2026-12-${day}` });
  });
  await tab(page, 'Diary').click();
  await page.getByRole('link', { name: 'Recap 5 concerts' }).click();

  await expect(shareButton(page, 'My season')).toBeEnabled();
  await expect(cards(page)).toHaveCount(1);
  await expect(pile(page).getByText('1 of 1')).toBeAttached();
  // A total of zero is left out.
  await expect(says(page).getByRole('listitem')).toHaveText(['5 concerts']);
  // Nowhere to swipe to, and no hint that there is.
  await expect(page.locator('.pile-half')).toHaveCount(0, { timeout: 15_000 });
  const moved = await cards(page).evaluate(
    (card) =>
      new Promise<boolean>((resolve) => {
        const watcher = new MutationObserver(() => resolve(true));
        watcher.observe(card, { attributes: true, attributeFilter: ['style'] });
        setTimeout(() => resolve(false), 2_500);
      }),
  );
  expect(moved).toBe(false);
  await next(page);
  await expect(shareButton(page, 'My season')).toBeEnabled();
});

test.describe('with a download or the phone failing', () => {
  // So the page asks the network, not the phone's own copies.
  test.use({ serviceWorkers: 'block' });

  const openAt = async (page: Page) => {
    await holdDate(page);
    await page.goto('/');
    await finishFirstLaunch(page);
    await hearSeason(page, 6);
    await page.goto('/recap');
  };

  test("Recap's own part not here yet says so, and Try again asks for it", async ({ page }) => {
    let here = false;
    await page.route(/phase2-recap-.*\.js/, (route) => (here ? route.continue() : route.abort()));
    await openAt(page);
    await expect(page.getByRole('alert')).toContainText("Recap hasn't downloaded yet.");
    here = true;
    await page.getByRole('button', { name: 'Try again' }).click();
    await expect(cards(page).first()).toBeVisible();
  });

  test('a Recap that breaks takes nothing with it: a song can still be logged', async ({
    page,
  }) => {
    const broken: string[] = [];
    // As a lost store first, which has the screens drawn again; then as itself, over and over.
    await page.addInitScript(() => {
      const real = Element.prototype.animate;
      let times = 0;
      Element.prototype.animate = function (...how) {
        if (!this.closest('[data-card]')) return real.apply(this, how);
        times += 1;
        throw times === 1
          ? new DOMException('Connection to Indexed Database server lost', 'UnknownError')
          : new Error('Recap is broken');
      };
    });
    page.on('console', (message) => broken.push(message.text()));
    await openAt(page);
    await expect(page.getByRole('alert')).toContainText("Recap couldn't open.");
    await expect(page.getByRole('button', { name: 'Try again' })).toBeVisible();
    await expect(page.getByTestId('rescue-cause')).toHaveCount(0);
    expect(broken.some((text) => text.includes('the screens lost the store'))).toBe(true);
    expect(broken.some((text) => text.includes('Recap failed'))).toBe(true);

    await page
      .getByRole('link', { name: 'Diary' })
      .or(page.getByRole('button', { name: 'Diary' }))
      .first()
      .click();
    await openHub(page);
    await logConcert(page);
    await page.getByRole('link', { name: 'Add Item' }).click();
    const before = (await readTable(page, 'items')).length;
    await page.getByRole('button', { name: '? Don’t know' }).click();
    await expect.poll(async () => (await readTable(page, 'items')).length).toBe(before + 1);
  });

  test('a font that never arrives holds the cards back once, for a moment', async ({ page }) => {
    let asked = 0;
    await page.route(/phase2-noto-sans-tamil/, () => void asked++);
    await openAt(page);
    await page.addScriptTag({ content: await harnessScript() });
    await page.evaluate(async () => {
      const { events, people } = (globalThis as unknown as { harness: Harness }).harness;
      const artist = await people.createArtist('Sample மாதிரி');
      for (const date of ['2026-12-20', '2026-12-21'])
        await people.addAppearance(
          (await events.createEvent({ kind: 'concert', date })).id,
          artist.id,
        );
    });
    await expect.poll(() => asked).toBeGreaterThan(0);
    await expect(shareButton(page, 'My season')).toBeEnabled({ timeout: 15_000 });
    await next(page);
    await expect(shareButton(page, RAGAS)).toBeEnabled();
  });

  test('a picture that fails is made again, and one that keeps failing has Try again', async ({
    page,
  }) => {
    await page.addInitScript(() => {
      // As on a phone too old to make its pictures in a worker.
      Reflect.deleteProperty(globalThis, 'OffscreenCanvas');
      const real = HTMLCanvasElement.prototype.toBlob;
      const phone = { fails: Number(sessionStorage.getItem('fails') ?? 1) };
      Object.assign(globalThis, { phone });
      HTMLCanvasElement.prototype.toBlob = function (made, ...rest) {
        if (phone.fails-- > 0) return made(null);
        // A small one, soon made: this is about trying again, not about how long a picture takes.
        const small = document.createElement('canvas');
        small.width = this.width / 10;
        small.height = this.height / 10;
        small.getContext('2d')!.drawImage(this, 0, 0, small.width, small.height);
        return real.call(small, made, ...rest);
      };
    });
    await openAt(page);
    await expect(cards(page).first()).toBeVisible();
    // Once is made up for unseen.
    await expect(shareButton(page, 'My season')).toBeEnabled();

    // The page anew, so nothing but Try again can have the card drawn afresh.
    await page.evaluate(() => sessionStorage.setItem('fails', '1000'));
    await page.reload();
    const again = page.getByRole('button', { name: 'Try again: My season' });
    await expect(again).toBeVisible();
    await expect(shareButton(page, 'My season')).toHaveCount(0);
    // The card says so, and a screen reader hears it with the card's title and place.
    const seen = cards(page).first().getByText("Couldn't draw this card");
    const heard = page.locator('[aria-live="polite"]').filter({ hasText: 'My season' });
    await expect(seen).toBeVisible();
    await expect(heard).toHaveText(/^My season.*Couldn't draw this card$/);
    // The card on top is the one it is for.
    await next(page);
    await expect(page.getByRole('button', { name: `Try again: ${RAGAS}` })).toBeVisible();
    await page.keyboard.press('ArrowLeft');
    await page.evaluate(() => {
      (globalThis as unknown as { phone: { fails: number } }).phone.fails = 0;
    });
    await again.click();
    await expect(shareButton(page, 'My season')).toBeEnabled();
    await expect(seen).toHaveCount(0);
    await expect(heard).not.toContainText("Couldn't");
  });

  test('pictures are made on the page where the worker never arrives', async ({ page }) => {
    await page.route(/phase2-encode-.*\.js/, (route) => route.abort());
    await openAt(page);
    await expect(shareButton(page, 'My season')).toBeEnabled();
    await next(page);
    await expect(shareButton(page, RAGAS)).toBeEnabled();
  });
});
