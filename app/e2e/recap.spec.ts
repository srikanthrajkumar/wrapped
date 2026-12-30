// Recap (User Story 5; DESIGN.md "Recap") and its card in the Diary: the card shows only once a
// concert is heard, says when Recap opens until five are, then opens the page, whose cards are
// drawn on the phone, offline too, and shared as pictures.

import { expect, test, type Page } from '@playwright/test';
import { LINE_SIZE } from '../src/recap/cards/card';
import { TEXT_WIDTH } from '../src/recap/cloth';
import { LINES } from '../src/recap/lines';
import { harnessScript } from './harness/build';
import type { Harness } from './harness/entry';
import { finishFirstLaunch, tab } from './helpers';
import { hearSeason, TODAY } from './recap-season';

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
  await page.clock.setFixedTime(new Date(`${DAY}T19:00:00`));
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
  await page.clock.setFixedTime(new Date(TODAY));
  await page.goto('/');
  await finishFirstLaunch(page);
  await hearSeason(page, concerts);
  await tab(page, 'Diary').click();
  await page.getByRole('link', { name: /^Recap/ }).click();
  // A screen reader starts at the page's title.
  await expect(page.getByRole('heading', { name: 'Recap', level: 1 })).toBeFocused();
}

const cards = (page: Page) => page.locator('[data-card]');
const shareButton = (page: Page, id: string) =>
  page.locator(`[data-card="${id}"]`).getByRole('button', { name: /^Share: / });

test('Recap opens at five concerts heard, and not before', async ({ page }) => {
  await page.clock.setFixedTime(new Date(TODAY));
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
  await expect(page.getByText('5 concerts', { exact: true })).toBeVisible();
  await expect(tab(page, 'Diary')).toHaveAttribute('aria-current', 'page');
  await page.getByRole('main').getByRole('link', { name: 'Diary' }).click();
  await expect(card).toBeVisible();
});

test('every card is drawn offline, read out, and shared as a 1080 by 1920 picture', async ({
  page,
  context,
}) => {
  await stubShare(page);
  await page.clock.setFixedTime(new Date(TODAY));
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
    // The rarest raga waits for a catalog that marks its doubtful names.
    'top-ragas',
    'listening-age',
    'composers',
    'artists',
    'sabhas',
    'who-the-songs-were-about',
    'colours',
  ]);
  for (const [i, id] of ids.entries()) {
    const card = page.locator(`[data-card="${id}"]`);
    await card.scrollIntoViewIfNeeded();
    await expect(card.getByText(`${i + 1} of ${ids.length}`)).toBeVisible();
    await expect(shareButton(page, id)).toBeEnabled();
    // The picture has taken the canvas's place, and the canvas's memory is let go.
    await expect
      .poll(() => card.locator('canvas').evaluate((node: HTMLCanvasElement) => node.width))
      .toBe(0);
    expect(await card.locator('img').evaluate((img: HTMLImageElement) => img.naturalWidth)).toBe(
      1080,
    );
    await shareButton(page, id).click();
  }
  // What a card draws is there to be read, its names and counts together.
  await expect(page.locator('[data-card="top-ragas"] ul')).toContainText('Kalyani');
  await expect(page.locator('[data-card="listening-age"] ul')).toContainText(/^\d+/);
  await expect(page.locator('[data-card="composers"] ul')).toContainText('Tyagaraja');
  // The composition's line is read in its own language.
  await expect(page.locator('[data-card="top-ragas"] li').first()).toHaveAttribute(
    'lang',
    'te-Latn',
  );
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
      const drawn = [100, 320].every((y) => {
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
  await expect(shareButton(page, 'top-ragas')).toBeEnabled();
  // Before any tap: Chromium puts off making a picture for seconds after one.
  await expect(shareButton(page, 'listening-age')).toBeEnabled();
  const refuse = (name: string) =>
    page.evaluate((name) => {
      (globalThis as unknown as { shared: { refuse: string } }).shared.refuse = name;
    }, name);
  let downloads = 0;
  page.on('download', () => downloads++);

  await refuse('AbortError');
  await shareButton(page, 'top-ragas').click();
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
  await shareButton(page, 'top-ragas').click();
  await shareButton(page, 'listening-age').click();
  await page.evaluate(() => (globalThis as unknown as { closeSheet(): void }).closeSheet());

  await refuse('NotAllowedError');
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    shareButton(page, 'top-ragas').click(),
  ]);
  expect(download.suggestedFilename()).toBe('carnatic-live-top-ragas.png');
  expect(downloads).toBe(1);
});

test('the dates can be chosen, and a concert logged since is counted', async ({ page }) => {
  await openRecap(page, 8);
  const ragas = page.locator('[data-card="top-ragas"] ul');
  await expect(ragas).toContainText('Kalyani');
  const season = (await ragas.textContent())!;
  const dates = page.getByRole('button', { name: '1–8 Dec 2026' });
  await dates.click();
  await page.getByRole('menuitemradio', { name: 'Choose dates' }).click();
  const sheet = page.getByRole('dialog', { name: 'Choose dates' });
  await sheet.getByLabel('To').fill('2026-12-03');
  await sheet.getByRole('button', { name: 'Close' }).click();
  await expect(page.getByText('3 concerts', { exact: true })).toBeVisible();
  // Focus is back on what opened the menu, the menu's item being gone.
  await expect(page.getByRole('button', { name: '1–3 Dec 2026' })).toBeFocused();
  // The cards follow: fewer times heard than the whole season's.
  await expect(ragas).not.toHaveText(season);

  // Dates with no concert in them say so, with the menu still there to change them.
  await page.getByRole('button', { name: '1–3 Dec 2026' }).click();
  await page.getByRole('menuitemradio', { name: 'Choose dates' }).click();
  await sheet.getByLabel('From').fill('2025-01-01');
  await sheet.getByLabel('To').fill('2025-01-02');
  await sheet.getByRole('button', { name: 'Close' }).click();
  await expect(page.getByText('No events in these dates')).toBeVisible();
  await page.getByRole('button', { name: '1–2 Jan 2025' }).click();
  await page.getByRole('menuitemradio', { name: 'This season' }).click();
  await expect(page.getByText('8 concerts', { exact: true })).toBeVisible();

  await hearSeason(page, 1, 8);
  await expect(page.getByText('9 concerts', { exact: true })).toBeVisible();
});

test('a season with too little logged for any card says what is missing', async ({ page }) => {
  await page.clock.setFixedTime(new Date(TODAY));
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

  const main = page.getByRole('main');
  await expect(main.getByText('5 concerts', { exact: true })).toBeVisible();
  // A total of zero is left out.
  await expect(main.getByText(/^0 |ragas|items|composers/)).toHaveCount(0);
  await expect(main.getByRole('heading', { name: 'No cards yet' })).toBeVisible();
  const line = main.getByText('Log the songs you heard and your cards will appear here.');
  await expect(line).toBeVisible();
  await expect(cards(page)).toHaveCount(0);

  // In dates of the rasika's own, more logging may not be what is missing.
  await page.getByRole('button', { name: '4–18 Dec 2026' }).click();
  await page.getByRole('menuitemradio', { name: 'Choose dates' }).click();
  const sheet = page.getByRole('dialog', { name: 'Choose dates' });
  await sheet.getByLabel('To').fill('2026-12-11');
  await sheet.getByRole('button', { name: 'Close' }).click();
  await expect(main.getByText('3 concerts', { exact: true })).toBeVisible();
  await expect(main.getByRole('heading', { name: 'No cards for these dates' })).toBeVisible();
  await expect(line).toHaveCount(0);
});

test('a total too wide for the screen in very large type breaks before its word', async ({
  page,
}) => {
  await openRecap(page, 10);
  const totals = page.getByRole('main').locator('p').first();
  await expect(totals).toContainText('10 concerts');
  for (const width of [390, 320]) {
    await page.setViewportSize({ width, height: 664 });
    await page.evaluate(() => (document.documentElement.style.fontSize = '200%'));
    // A season with more composers than this one's.
    const over = await totals.evaluate((node) => {
      node.lastElementChild!.firstChild!.textContent = '144';
      const edge = node.getBoundingClientRect().right;
      return [...node.children].filter(
        (one) => one.scrollWidth > node.clientWidth || one.getBoundingClientRect().right > edge + 1,
      ).length;
    });
    expect(over, `${width}`).toBe(0);
  }
});

test.describe('with a download or the phone failing', () => {
  // So the page asks the network, not the phone's own copies.
  test.use({ serviceWorkers: 'block' });

  const openAt = async (page: Page) => {
    await page.clock.setFixedTime(new Date(TODAY));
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
    await expect(shareButton(page, 'top-ragas')).toBeEnabled({ timeout: 15_000 });
    await expect(shareButton(page, 'listening-age')).toBeEnabled();
  });

  test('a picture that fails is made again, and one that keeps failing has Try again', async ({
    page,
  }) => {
    await page.addInitScript(() => {
      const real = HTMLCanvasElement.prototype.toBlob;
      const phone = { fails: Number(sessionStorage.getItem('fails') ?? 1) };
      Object.assign(globalThis, { phone });
      HTMLCanvasElement.prototype.toBlob = function (made, ...rest) {
        if (phone.fails-- > 0) return made(null);
        return real.call(this, made, ...rest);
      };
    });
    await openAt(page);
    // Once is made up for unseen.
    await expect(shareButton(page, 'top-ragas')).toBeEnabled();

    // The page anew, so nothing but Try again can have the card drawn afresh.
    await page.evaluate(() => sessionStorage.setItem('fails', '1000'));
    await page.reload();
    const again = page.getByRole('button', { name: /^Try again: / }).first();
    await expect(again).toBeVisible();
    await expect(shareButton(page, 'top-ragas')).toHaveCount(0);
    await page.evaluate(() => {
      (globalThis as unknown as { phone: { fails: number } }).phone.fails = 0;
    });
    await again.click();
    await expect(shareButton(page, 'top-ragas')).toBeEnabled();
  });
});
