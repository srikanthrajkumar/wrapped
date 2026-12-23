// Item search by Raga (docs/design/item-search-filter.md): a Raga tapped is saved and the search
// stays open, narrowed to its songs; a Composer narrows further; unticking widens and keeps the
// Raga saved; a Raga-only Item reopens narrowed. Over the real catalog snapshot, so like the
// search timing test and the golden set it runs locally and before each deploy, and skips in CI,
// whose build has no snapshot (ADR 0008). The narrowing itself is covered in CI by
// tests/catalog/search.test.ts.

import { expect, test, type Page } from '@playwright/test';
import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { finishFirstLaunch, logConcert } from './helpers';

/** The snapshot the build under test holds: none in CI. */
const builtCatalog = (() => {
  try {
    const dir = join(import.meta.dirname, '../public/catalog');
    return readdirSync(dir).find((name) => /^catalog\.[0-9a-f]{64}\.json$/.test(name)) ?? null;
  } catch {
    return null;
  }
})();

test.skip(!builtCatalog, 'needs the catalog snapshot in app/public/catalog/');

/** Results are ignored for 500ms after the filter changes (§2), so a double tap picks nothing. */
const pastTheGuard = (page: Page) => page.waitForTimeout(600);

/**
 * Wait until the search is of the whole catalog, not yet in the first seconds after a launch: the
 * results change as it takes over, which arms the same guard.
 */
async function searchReady(page: Page) {
  const box = page.getByRole('searchbox', { name: 'Search songs, Ragas and Composers' });
  await box.fill('kanada nera nammi');
  await expect(page.getByRole('button', { name: /^Neranammiti/ })).toBeVisible({ timeout: 20_000 });
  await pastTheGuard(page);
  await box.fill('');
}

test('a Raga tapped is saved and narrows the search to its songs', async ({ page }) => {
  await page.goto('/');
  await finishFirstLaunch(page);
  await logConcert(page);
  await page.getByRole('link', { name: 'Add Item' }).click();
  await searchReady(page);

  // As today: the Raga among the results, with its kind word.
  const box = page.getByRole('searchbox', { name: 'Search songs, Ragas and Composers' });
  await box.fill('kalyani');
  await page.getByRole('button', { name: /^Kalyani\s*Raga$/ }).click();

  // The Item is made, and its Composition sheet opens narrowed to Kalyani, the form chips and
  // "? Don't know" stepped aside.
  await expect(page).toHaveURL(/\/item\/(?!new)/);
  const sheet = page.getByRole('dialog', { name: 'Composition' });
  await expect(sheet).toBeVisible();
  const raga = sheet.getByRole('button', { name: 'Kalyani, Raga, filter' });
  await expect(raga).toHaveAttribute('aria-pressed', 'true');
  const search = sheet.getByRole('searchbox', { name: 'Search songs, Ragas and Composers' });
  await expect(search).toHaveAttribute('placeholder', 'Song in Kalyani…');
  await expect(search).toHaveValue('');
  await expect(sheet.getByRole('button', { name: 'RTP' })).toHaveCount(0);
  await expect(sheet.getByRole('button', { name: '? Don’t know' })).toHaveCount(0);

  // Only Kalyani's songs: Nagumomu (Abheri) is not found, and the line names the filter.
  await search.fill('nagumomu');
  await expect(sheet.getByText('Nothing in Kalyani matches “nagumomu”')).toBeVisible();

  // A Composer typed is a row; picked, it pins and narrows further.
  await search.fill('tyagaraja');
  await pastTheGuard(page);
  await sheet.getByRole('button', { name: /^Tyagaraja\s*Composer$/ }).click();
  const composer = sheet.getByRole('button', { name: 'Tyagaraja, Composer, filter' });
  await expect(composer).toHaveAttribute('aria-pressed', 'true');
  await expect(search).toHaveValue('');
  await expect(search).toHaveAttribute('placeholder', 'Song in Kalyani by Tyagaraja…');
  // In the order picked: the Raga stays above.
  expect((await raga.boundingBox())!.y).toBeLessThan((await composer.boundingBox())!.y);

  // Unticking the Raga widens the search, and it stays put, unticked.
  const at = (await raga.boundingBox())!.y;
  await raga.click();
  await expect(raga).toHaveAttribute('aria-pressed', 'false');
  expect((await raga.boundingBox())!.y).toBe(at);
  await expect(search).toHaveAttribute('placeholder', 'Song by Tyagaraja…');
  await search.fill('nagumomu');
  await expect(sheet.getByRole('button', { name: /^Nagumomu/ }).first()).toBeVisible();

  // Closing leaves the Item with the Raga only.
  await page.keyboard.press('Escape');
  await expect(sheet).toBeHidden();
  await expect(page.getByRole('button', { name: 'Composition, Kalyani, change' })).toBeVisible();

  // A reload doesn't reopen the sheet.
  await page.reload();
  await expect(page.getByRole('button', { name: 'Composition, Kalyani, change' })).toBeVisible();
  await expect(page.getByRole('dialog', { name: 'Composition' })).toHaveCount(0);

  // Reopened from its title, a Raga-only Item has its Raga pinned, with the chips as today.
  await page.getByRole('button', { name: 'Composition, Kalyani, change' }).click();
  await expect(sheet.getByRole('button', { name: 'Kalyani, Raga, filter' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await expect(sheet.getByRole('button', { name: 'RTP' })).toBeVisible();

  // A word of the song, then the song: it fills the Item and the sheet closes.
  await sheet.getByRole('searchbox').fill('nidhichala');
  await pastTheGuard(page);
  await sheet
    .getByRole('button', { name: /^Nidhichala Sukhama/ })
    .first()
    .click();
  await expect(sheet).toBeHidden();
  await expect(
    page.getByRole('button', { name: 'Composition, Nidhichala Sukhama, change' }),
  ).toBeVisible();
});

test('a Composer narrows a new Item’s search and saves nothing', async ({ page }) => {
  await page.goto('/');
  await finishFirstLaunch(page);
  await logConcert(page);
  await page.getByRole('link', { name: 'Add Item' }).click();
  await searchReady(page);

  const box = page.getByRole('searchbox', { name: 'Search songs, Ragas and Composers' });
  await box.fill('tyagaraja');
  await page.getByRole('button', { name: /^Tyagaraja\s*Composer$/ }).click();
  await expect(page.getByRole('button', { name: 'Tyagaraja, Composer, filter' })).toBeVisible();
  await expect(box).toHaveAttribute('placeholder', 'Song by Tyagaraja…');
  // Nothing is made: still the new Item's page.
  await expect(page).toHaveURL(/\/item\/new/);

  // Then a Raga: the Item is made, and the sheet opens with both pinned.
  await box.fill('kalyani');
  await pastTheGuard(page);
  await page.getByRole('button', { name: /^Kalyani\s*Raga$/ }).click();
  const sheet = page.getByRole('dialog', { name: 'Composition' });
  await expect(sheet.getByRole('button', { name: 'Tyagaraja, Composer, filter' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await expect(sheet.getByRole('button', { name: 'Kalyani, Raga, filter' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await expect(sheet.getByRole('searchbox')).toHaveAttribute(
    'placeholder',
    'Song in Kalyani by Tyagaraja…',
  );
});
