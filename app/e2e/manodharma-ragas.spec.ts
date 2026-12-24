// Required (constitution IV, nothing lost): a Manodharma part's Ragas, added from its row
// (docs/design/raga-add.md). A part that is on shows its Ragas under its name, the Item's muted
// while it follows, then "+". The "+" opens a search that stays open after each pick, so several
// Ragas go in on one trip, each stored as it is picked, the Item's kept first and live. Removing
// the part's own Ragas brings it back to following the Item's (ADR 0012).

import { expect, test, type Page } from '@playwright/test';
import { finishFirstLaunch, logConcert, readTable } from './helpers';

const value = (name: string) => ({ state: 'catalog', key: name, text: name, guess: false });

type Stored = { text: string | null } | null;
interface StoredItem {
  improvised: { kind: string; ragas: Stored[] }[];
}

/** The Alapana's stored Ragas: null for the Item's, live. */
async function alapana(page: Page) {
  const [item] = await readTable<StoredItem>(page, 'items');
  return item?.improvised
    .find((part) => part.kind === 'alapana')
    ?.ragas.map((raga) => (raga === null ? null : raga.text));
}

/** An Item in Hamsadhvani with the Alapana on, as an earlier session would have left it. */
async function hamsadhvaniWithAlapana(page: Page, ragas: Stored[] = []) {
  await page.goto('/');
  await finishFirstLaunch(page);
  await logConcert(page);
  await page.getByRole('link', { name: 'Add Item' }).click();
  await page.getByRole('button', { name: '? Don’t know' }).click();
  await expect.poll(async () => (await readTable(page, 'items')).length).toBe(1);
  const [item] = await readTable<Record<string, unknown>>(page, 'items');
  await page.evaluate(
    (row) =>
      new Promise<void>((resolve, reject) => {
        const open = indexedDB.open('carnatic-wrapped');
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const db = open.result;
          const put = db.transaction('items', 'readwrite').objectStore('items').put(row);
          put.onsuccess = () => {
            db.close();
            resolve();
          };
          put.onerror = () => reject(put.error);
        };
      }),
    { ...item, ragas: [value('Hamsadhvani')], improvised: [{ kind: 'alapana', ragas }] },
  );
  await page.reload();
}

const row = (page: Page) => page.getByRole('list', { name: 'Alapana, Ragas' });

// "Use what I typed", which is there with or without a catalog: CI builds with none.
async function pick(page: Page, raga: string) {
  await page.getByRole('searchbox').last().fill(raga);
  await page.getByRole('button', { name: `Use what I typed: “${raga}”` }).click();
}

test('the row’s + adds several Ragas on one trip, each stored as picked, the Item’s kept first', async ({
  page,
}) => {
  await hamsadhvaniWithAlapana(page);
  // Following: the Item's Raga on the row, then "+".
  await expect(
    row(page).getByRole('button', { name: 'Hamsadhvani, the Item’s, Alapana Raga, change' }),
  ).toBeVisible();

  await row(page).getByRole('button', { name: 'Add a Raga to Alapana' }).click();
  const sheet = page.getByRole('dialog', { name: 'Alapana, add a Raga' });
  await expect(sheet).toBeVisible();
  // Opened to type in: the box has the focus.
  await expect(sheet.getByRole('searchbox')).toBeFocused();

  await pick(page, 'Kanada');
  await expect.poll(() => alapana(page)).toEqual([null, 'Kanada']);
  // Still open, on the next slot, the box empty and focused for the next name.
  await expect(sheet).toBeVisible();
  await expect(sheet.getByText('Raga 3', { exact: true })).toBeVisible();
  await expect(sheet.getByRole('searchbox')).toHaveValue('');
  await expect(sheet.getByRole('searchbox')).toBeFocused();

  await pick(page, 'Todi');
  await expect.poll(() => alapana(page)).toEqual([null, 'Kanada', 'Todi']);
  await expect(sheet.getByText('Raga 4', { exact: true })).toBeVisible();

  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(
    row(page).getByRole('button', { name: 'Todi, Alapana Raga 3 of 3, change' }),
  ).toBeVisible();

  // A reload finds all three, in order.
  await page.reload();
  await expect(
    row(page).getByRole('button', {
      name: 'Hamsadhvani, the Item’s, Alapana Raga 1 of 3, change',
    }),
  ).toBeVisible();
  expect(await alapana(page)).toEqual([null, 'Kanada', 'Todi']);
});

test('removing the part’s own Raga brings it back to following the Item’s', async ({ page }) => {
  await hamsadhvaniWithAlapana(page, [null, value('Kanada')]);
  await row(page).getByRole('button', { name: 'Kanada, Alapana Raga 2 of 2, change' }).click();
  await expect(page.getByRole('dialog', { name: 'Alapana, Raga 2 of 2' })).toBeVisible();
  await page.getByRole('button', { name: 'Remove Kanada' }).click();

  // Only the Item's left: stored as following, an empty list.
  await expect.poll(() => alapana(page)).toEqual([]);
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(
    row(page).getByRole('button', { name: 'Hamsadhvani, the Item’s, Alapana Raga, change' }),
  ).toBeVisible();
  await page.reload();
  expect(await alapana(page)).toEqual([]);
});

test('changing the Raga a part follows gives it a list of its own', async ({ page }) => {
  await hamsadhvaniWithAlapana(page);
  await row(page)
    .getByRole('button', { name: 'Hamsadhvani, the Item’s, Alapana Raga, change' })
    .click();
  const sheet = page.getByRole('dialog', { name: 'Alapana' });
  // Its line names the Raga it follows, the Item's, and the box the Raga it changes.
  await expect(sheet.getByText('Hamsadhvani, the Item’s', { exact: true })).toBeVisible();
  await expect(sheet.getByRole('searchbox')).toHaveAttribute('placeholder', 'Change Hamsadhvani…');
  await pick(page, 'Kalyani');

  await expect.poll(() => alapana(page)).toEqual(['Kalyani']);
  // A change closes the sheet, as the Item's own Raga's does.
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(
    row(page).getByRole('button', { name: 'Kalyani, Alapana Raga 1 of 1, change' }),
  ).toBeVisible();
});

test('a Raga’s sheet closes when its list changes in another tab, rather than act on another Raga', async ({
  page,
  context,
}) => {
  await hamsadhvaniWithAlapana(page, [null, value('Kanada'), value('Todi')]);
  await row(page).getByRole('button', { name: 'Kanada, Alapana Raga 2 of 3, change' }).click();
  await expect(page.getByRole('dialog', { name: 'Alapana, Raga 2 of 3' })).toBeVisible();

  // The same Item in another tab: Kanada removed there, so Todi now stands in its place.
  const other = await context.newPage();
  await other.goto(page.url());
  await row(other).getByRole('button', { name: 'Kanada, Alapana Raga 2 of 3, change' }).click();
  await other.getByRole('button', { name: 'Remove Kanada' }).click();
  await expect.poll(() => alapana(page)).toEqual([null, 'Todi']);

  // The first tab's sheet, opened for Kanada, closes: its Remove can't land on Todi.
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(
    row(page).getByRole('button', { name: 'Todi, Alapana Raga 2 of 2, change' }),
  ).toBeVisible();
});

test('a part turned on grows from the height it had, its name still and its Raga showing', async ({
  page,
}) => {
  await hamsadhvaniWithAlapana(page);
  const part = page.getByRole('switch', { name: 'Alapana' });
  await part.click();
  await expect(part).toHaveAttribute('aria-checked', 'false');

  // Each moment of the growing is set by hand, so a slow machine reads the same as a fast one.
  const frames = await part.evaluate(async (off: HTMLElement) => {
    const row = off.closest('li')!;
    const rows = row.parentElement!;
    const place = Array.from(rows.children).indexOf(row);
    const measure = () => {
      const now = rows.children[place]!;
      const box = now.getBoundingClientRect();
      const texts = Array.from(now.querySelectorAll('span'));
      const at = (text: string) =>
        texts.find((span) => !span.children.length && span.textContent === text);
      const name = at('Alapana')!.getBoundingClientRect();
      const raga = at('Hamsadhvani')?.getBoundingClientRect();
      return {
        height: box.height,
        name: name.top - box.top,
        ragaShown: raga ? (box.bottom - raga.top) / raga.height : null,
      };
    };
    const before = measure();
    off.click();
    while (!rows.children[place]!.querySelector('[role="list"]')) {
      await new Promise(requestAnimationFrame);
    }
    const [grow] = rows.children[place]!.getAnimations({ subtree: true });
    if (!grow) throw new Error('The row does not grow');
    grow.pause();
    const seen = [0, 20, 100].map((time) => {
      grow.currentTime = time;
      return measure();
    });
    grow.finish();
    return { before, seen, after: measure() };
  });

  const { before, seen, after } = frames;
  expect(seen[0]!.height).toBeCloseTo(before.height, 0);
  expect(seen[1]!.height).toBeGreaterThan(before.height + 1);
  expect(seen[2]!.height).toBeGreaterThan(seen[1]!.height);
  expect(after.height).toBeGreaterThan(seen[2]!.height);
  for (const frame of [...seen, after]) {
    expect(frame.name).toBeCloseTo(before.name, 0);
    expect(frame.ragaShown).toBeGreaterThan(0.5);
  }
});
