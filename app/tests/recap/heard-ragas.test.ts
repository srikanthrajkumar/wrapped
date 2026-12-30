// Which Ragas each kind of Item counts for (the Maintainer, 29 Dec 2026: "A, whole songs only"),
// through both screens that count them: Recap and the Concert summary must give one answer.

import { describe, expect, it } from 'vitest';
import type { Catalog } from '../../src/catalog/load';
import {
  catalogValue,
  notApplicableValue,
  unknownValue,
  unresolvedValue,
  type DetailValue,
} from '../../src/model';
import { countFigures } from '../../src/recap/figures';
import { readLog } from '../../src/recap/log';
import { createEvent } from '../../src/store/events';
import { addItem, addRtp, setDetail, setImprovised, setRagas } from '../../src/store/items';
import { countRagas, listItems, whatItAdded } from '../../src/store/queries';
import { fixtureCatalog, freshDb, marked } from '../helpers';

const plain = fixtureCatalog('catalog-v2.json');
const raga = (key: string) => catalogValue(key, key);
const typed = unresolvedValue;

interface Case {
  ragas: DetailValue[];
  form?: 'rtp' | 'ragamalika' | 'varnam' | 'viruttam' | 'kriti';
}

/** The Ragas one Item counts for, as each screen has it. */
async function counted({ ragas, form = 'kriti' }: Case, catalog: Catalog | null = plain) {
  const db = freshDb();
  const event = await createEvent({ kind: 'concert', date: '2026-12-14' }, { db });
  const { id } =
    form === 'rtp' ? await addRtp(event.id, { db }) : await addItem(event.id, {}, { db });
  if (form !== 'rtp') await setDetail(id, 'form', catalogValue(form, form), { db });
  await setRagas(id, ragas, { db });
  const recap = countFigures(await readLog(db), catalog, {})!;
  const summary = await whatItAdded(event.id, db, catalog);
  expect(countRagas(await listItems(event.id, db), catalog)).toBe(recap.ragas.length);
  expect([...summary.ragas].sort()).toEqual(recap.ragas.map(({ name }) => name).sort());
  expect(recap.items).toBe(1);
  return recap.ragas.map(({ name }) => name);
}

describe('the Ragas an Item counts for', () => {
  it.each<[string, Case, string[]]>([
    ['one Raga', { ragas: [raga('Todi')] }, ['Todi']],
    ['a viruttam in one', { form: 'viruttam', ragas: [raga('Todi')] }, ['Todi']],
    ['two Linked names', { ragas: [raga('Kamavardhini'), raga('Pantuvarali')] }, ['Kamavardhini']],
    ['an RTP in one', { form: 'rtp', ragas: [raga('Todi')] }, ['Todi']],
    [
      'a dwiragam RTP',
      { form: 'rtp', ragas: [raga('Todi'), raga('Kalyani')] },
      ['Kalyani', 'Todi'],
    ],
    ['an RTP with one Unknown', { form: 'rtp', ragas: [unknownValue(), raga('Todi')] }, ['Todi']],
    ['a ragamalika', { form: 'ragamalika', ragas: [raga('Todi'), raga('Kalyani')] }, []],
    [
      'a navaragamalika varnam',
      { form: 'varnam', ragas: ['Todi', 'Kalyani', 'Bhairavi', 'Begada'].map(raga) },
      [],
    ],
    ['a viruttam in two', { form: 'viruttam', ragas: [raga('Todi'), typed('Sample')] }, []],
    ['a kriti listed in two', { ragas: [raga('Todi'), raga('Kalyani')] }, []],
    ['a second one Unknown', { ragas: [raga('Todi'), unknownValue()] }, []],
    ['"Ragamalika" typed', { ragas: [typed('Ragamalika')] }, []],
    ['a typed one', { ragas: [typed('Sample Raga')] }, ['Sample Raga']],
    ['Unknown', { ragas: [unknownValue()] }, []],
    ['"Unknown" typed', { ragas: [typed('Unknown')] }, []],
    ['Not applicable', { ragas: [notApplicableValue()] }, []],
    ['none', { ragas: [] }, []],
  ])('%s', async (_, item, names) => {
    expect(await counted(item)).toEqual(names);
  });

  it('leaves out a Raga only in the tanam, the niraval or the swarams', async () => {
    const db = freshDb();
    const event = await createEvent({ kind: 'concert', date: '2026-12-14' }, { db });
    const { id } = await addItem(event.id, {}, { db });
    await setRagas(id, [raga('Todi')], { db });
    const parts = (['tanam', 'niraval', 'kalpana_swaram'] as const).map((kind) => ({
      kind,
      ragas: [raga('Kalyani')],
    }));
    await setImprovised(id, parts, { db });
    expect((await listItems(event.id, db))[0]!.improvised).toHaveLength(3);
    expect(countRagas(await listItems(event.id, db), plain)).toBe(1);
    expect(countFigures(await readLog(db), plain, {})!.ragas).toHaveLength(1);
  });

  it('counts only what the catalog says is a Raga, where it says', async () => {
    const says = fixtureCatalog('catalog-v2.json', marked({ Todi: 'joined', Saveri: 'none' }));
    expect(await counted({ ragas: [raga('Kalyani')] }, says)).toEqual(['Kalyani']);
    expect(await counted({ ragas: [raga('Todi')] }, says)).toEqual([]);
    expect(await counted({ ragas: [raga('Saveri')] }, says)).toEqual([]);
    // An unsure one is still what was heard; a typed one isn't the catalog's to say.
    const unsure = fixtureCatalog('catalog-v2.json', marked({}, ['Todi']));
    expect(await counted({ ragas: [raga('Todi')] }, unsure)).toEqual(['Todi']);
    expect(await counted({ ragas: [typed('Saveri')] }, says)).toEqual(['Saveri']);
  });

  it('shows the name in the catalog now, and the saved one with no catalog', async () => {
    const renamed = fixtureCatalog('catalog-v2.json', ({ ragas }) => {
      ragas.display[ragas.key.indexOf('Todi')] = 'Hanumatodi';
    });
    const item = { ragas: [raga('Todi')] };
    expect(await counted(item, renamed)).toEqual(['Hanumatodi']);
    expect(await counted(item, null)).toEqual(['Todi']);
  });
});
