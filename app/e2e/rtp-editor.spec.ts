// An RTP's Ragas in the Item editor, as a rasika on Android met them (2026-12-09): the RTP
// starts with one Raga, "?", and the + beside it added a second, so the Raga they picked went
// in after the "?". And Remove, in a Raga's own sheet, has to be in reach with the keyboard up
// or down, typed into or not.

import { expect, test, type Page } from '@playwright/test';
import { finishFirstLaunch, readTable } from './helpers';

interface StoredItem {
  ragas: { state: string; text: string | null }[];
}

const ragas = async (page: Page) => {
  const [item] = await readTable<StoredItem>(page, 'items');
  return item?.ragas.map((raga) => (raga.state === 'unknown' ? '?' : raga.text)) ?? [];
};

async function newRtp(page: Page) {
  await page.goto('/');
  await finishFirstLaunch(page);
  await page.getByRole('button', { name: 'Log a Concert' }).click();
  await page.getByRole('link', { name: 'Add Item' }).click();
  await page.getByRole('button', { name: 'RTP', exact: true }).click();
  await expect.poll(() => ragas(page)).toEqual(['?']);
}

// "Use what I typed", which is there with or without a catalog: CI builds with none.
async function pick(page: Page, raga: string) {
  const box = page.getByRole('searchbox').last();
  await box.fill(raga);
  await page.getByRole('button', { name: `Use what I typed: “${raga}”` }).click();
}

const ragaList = (page: Page) => page.getByRole('list', { name: 'Ragas, in order' });

test('an RTP’s first Raga is picked from its “?”, with no + beside it to add a second', async ({
  page,
}) => {
  await newRtp(page);
  const list = ragaList(page);
  await expect(list.getByRole('button', { name: 'Add Raga' })).toHaveCount(0);

  await list.getByRole('button', { name: '?, Raga 1 of 1' }).click();
  await pick(page, 'Kalyani');
  await expect.poll(() => ragas(page)).toEqual(['Kalyani']);

  // A ragamalika: once the first is known, the + adds the next.
  await list.getByRole('button', { name: 'Add Raga' }).click();
  await expect(page.getByRole('dialog', { name: 'Raga 2 of 2' })).toBeVisible();
  await pick(page, 'Todi');
  await expect.poll(() => ragas(page)).toEqual(['Kalyani', 'Todi']);
});

test('Remove is in reach in a Raga’s sheet, with the keyboard up or down', async ({ page }) => {
  await newRtp(page);
  const list = ragaList(page);
  await list.getByRole('button', { name: '?, Raga 1 of 1' }).click();
  await pick(page, 'Kalyani');
  await list.getByRole('button', { name: 'Add Raga' }).click();
  await pick(page, 'Todi');
  await expect.poll(() => ragas(page)).toEqual(['Kalyani', 'Todi']);

  const { width, height } = page.viewportSize()!;
  const remove = page.getByRole('button', { name: 'Remove Todi' });
  for (const keyboard of [0, 280, 340, 420]) {
    await page.setViewportSize({ width, height: height - keyboard });
    await list.getByRole('button', { name: 'Todi, Raga 2 of 2' }).click();
    const box = page.getByRole('searchbox').last();
    for (const typed of ['', 'k', 'kal']) {
      await box.fill(typed);
      await expect(remove, `a ${keyboard}px keyboard, “${typed}” typed`).toBeInViewport({
        ratio: 1,
      });
    }
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toHaveCount(0);
  }
  await page.setViewportSize({ width, height: height - 340 });
  await list.getByRole('button', { name: 'Todi, Raga 2 of 2' }).click();
  await page.getByRole('searchbox').last().fill('kal');
  await remove.click();
  await expect.poll(() => ragas(page)).toEqual(['Kalyani']);
});

test('the Layavinyasam shows as the mridangam: in its editor row, then in the running order', async ({
  page,
}) => {
  await newRtp(page);
  await ragaList(page).getByRole('button', { name: '?, Raga 1 of 1' }).click();
  await pick(page, 'Kalyani');
  await page.getByRole('switch', { name: 'Layavinyasam' }).click();
  await expect(page.getByRole('switch', { name: 'Layavinyasam', checked: true })).toBeVisible();
  await page.getByRole('link', { name: 'Done' }).click();
  // The row's mark, spoken by its name, so a screen reader hears what the drum means.
  const row = page.getByRole('link', { name: /^1 RTP/ });
  await expect(row.getByRole('img', { name: 'Layavinyasam' })).toBeVisible();
});
