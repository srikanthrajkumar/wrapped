// Required (constitution II, IV; ADR 0007): a "Not saved" line never stays for good with Export
// as its only way out, as one did for a rasika on Android (2026-12-09).
// - A value copied back from before the page was ended, for an Item still there, says what it
//   is ("Not saved · RTP, Raga") and Try again saves it.
// - One for an Item deleted since stays on the line, offered for Export, as before.

import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { finishFirstLaunch, readTable } from './helpers';

interface StoredItem {
  id: string;
  deletedAt: string | null;
  tala: { state: string; key: string | null };
  ragas: { state: string; key: string | null }[];
}

/** The journal's keys in localStorage. */
const journalled = (page: Page) =>
  page.evaluate(() =>
    Object.keys(localStorage).filter((key) => key.startsWith('wrapped.notSaved.v1:')),
  );

/** The row's short label (its sentence is for screen readers). */
const notSaved = (page: Page) => page.locator('span[aria-hidden]', { hasText: /^Not saved/ });

async function newRtp(page: Page) {
  await page.goto('/');
  await finishFirstLaunch(page);
  await page.getByRole('button', { name: 'Log a Concert' }).click();
  await page.getByRole('link', { name: 'Add Item' }).click();
  await page.getByRole('button', { name: 'RTP', exact: true }).click();
  await expect(page.getByRole('button', { name: /^Tala,/ })).toBeVisible();
  const [item] = await readTable<StoredItem>(page, 'items');
  return item!;
}

async function deleteTheItem(page: Page) {
  await page.getByRole('button', { name: 'Item actions' }).click();
  await page.getByRole('menuitem', { name: 'Delete Item' }).click();
  await expect(page.getByRole('button', { name: 'Undo', exact: true })).toBeVisible();
}

test('a value copied back after the page was ended says what it is, and Try again saves it', async ({
  page,
}) => {
  const item = await newRtp(page);
  await page.getByRole('link', { name: 'Done' }).click();
  // The page was ended while the Raga picked for the RTP was being written: its copy is all
  // that is left of it.
  const raga = { state: 'catalog', key: 'Kalyani', text: 'Kalyani', guess: false };
  await page.evaluate(
    ({ id, raga }) =>
      localStorage.setItem(
        `wrapped.notSaved.v1:items:${id}:ragas`,
        JSON.stringify({
          table: 'items',
          id,
          field: 'ragas',
          value: [raga],
          enteredAt: new Date(Date.now() - 60_000).toISOString(),
          state: 'saving',
          kind: 'value',
        }),
      ),
    { id: item.id, raga },
  );
  await page.reload();

  await expect(notSaved(page)).toHaveText('Not saved · RTP, Raga');
  await page.getByRole('button', { name: /^Try again/ }).click();
  await expect(notSaved(page)).toHaveCount(0);
  await expect
    .poll(async () => (await readTable<StoredItem>(page, 'items'))[0]?.ragas.map((r) => r.key))
    .toEqual(['Kalyani']);
  await expect(page.getByText('Kalyani')).toBeVisible();
});

test('a value copied back for an Item deleted since stays on the line, offered for Export', async ({
  page,
}) => {
  const item = await newRtp(page);
  await page.evaluate(
    ({ id }) =>
      localStorage.setItem(
        `wrapped.notSaved.v1:items:${id}:tala`,
        JSON.stringify({
          table: 'items',
          id,
          field: 'tala',
          value: { state: 'na', key: null, text: '', guess: false },
          enteredAt: new Date(Date.now() - 60_000).toISOString(),
          state: 'saving',
          kind: 'value',
        }),
      ),
    { id: item.id },
  );
  await deleteTheItem(page);
  await page.reload();

  // Its record is gone, so there is nothing to save it to: no Try again, and Export keeps it.
  await expect(notSaved(page)).toHaveText('Not saved · RTP, Tala');
  await expect(page.getByRole('button', { name: /^Try again/ })).toHaveCount(0);
  expect(await journalled(page)).toEqual([`wrapped.notSaved.v1:items:${item.id}:tala`]);
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: /^Export/ }).click();
  const file = JSON.parse(readFileSync((await (await download).path())!, 'utf8'));
  expect(file.notSaved).toEqual([
    expect.objectContaining({ table: 'items', id: item.id, field: 'tala' }),
  ]);
});
