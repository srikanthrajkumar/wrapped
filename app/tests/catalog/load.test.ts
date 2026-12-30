// The loader refuses a snapshot whose bytes don't match its name and keeps the previous
// version (contracts/catalog-snapshot.md, "Hash and integrity").

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { CatalogError, decodeSnapshot, loadCatalog, sha256Hex } from '../../src/catalog/load';

const fixture = (name: string) => {
  const bytes = readFileSync(join(import.meta.dirname, '../fixtures', name));
  return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
};

async function named(bytes: ArrayBuffer) {
  return `catalog.${await sha256Hex(bytes)}.json`;
}

describe('catalog loader', () => {
  it('loads a snapshot whose hash matches its name', async () => {
    const v1 = fixture('catalog-v1.json');
    const file = await named(v1);
    const loaded = await loadCatalog([file], async () => v1);

    expect(loaded.file).toBe(file);
    if (loaded.file === null) return;
    const { catalog } = loaded;
    expect(catalog.version).toBe('2026.11.10-1');
    expect(catalog.songs).toHaveLength(21);
    expect(catalog.songByKritiId.get('c0016')).toMatchObject({
      raga: null,
      tala: { key: 'rupakam' },
    });
    expect(catalog.songByKritiId.get('c0016')?.ragamalika.map((raga) => raga.key)).toEqual([
      'Saveri',
      'Mohanam',
      'Kalyani',
    ]);
    expect(catalog.songByKritiId.get('c0015')?.composer).toBeNull();
  });

  it('refuses a valid file whose bytes do not match its name, and keeps the previous version', async () => {
    const v1 = fixture('catalog-v1.json');
    const v2 = fixture('catalog-v2.json');
    const previous = await named(v1);
    // v2's name over v1's bytes: a snapshot that decodes, so only the hash check refuses it.
    const mismatched = await named(v2);
    const bytes: Record<string, ArrayBuffer> = { [mismatched]: v1, [previous]: v1 };

    const loaded = await loadCatalog([mismatched, previous], async (file) => bytes[file]!);
    expect(loaded.file).toBe(previous);
  });

  it('refuses a ragamalika that lists no raga (-1) as a member', () => {
    const raw = JSON.parse(new TextDecoder().decode(fixture('catalog-v1.json')));
    const c0016 = raw.songs.kritiId.indexOf('c0016');
    raw.songs.ragamalika[c0016] = [13, -1];
    expect(() => decodeSnapshot(raw)).toThrow(CatalogError);
  });

  it("decodes each song's title aliases", () => {
    const catalog = decodeSnapshot(
      JSON.parse(new TextDecoder().decode(fixture('catalog-v1.json'))),
    );
    expect(catalog.songByKritiId.get('c0002')).toMatchObject({
      title: 'Vatapi Ganapatim',
      titleAliases: ['Vathapi Ganapathim', 'Vatapi Ganapatim Bhajeham'],
    });
    expect(catalog.songByKritiId.get('c0003')?.titleAliases).toEqual([]);
  });

  it('takes a snapshot with either, both or neither of the two newer Raga columns, and guesses none', () => {
    const v2 = () => JSON.parse(new TextDecoder().decode(fixture('catalog-v2.json')));
    const count = v2().ragas.key.length;
    const kind = Array<string>(count).fill('joined');
    const unsure = Array<boolean>(count).fill(true);
    const first = (columns: object) => {
      const raw = v2();
      Object.assign(raw.ragas, columns);
      const { kind, unsure } = decodeSnapshot(raw).ragas[0]!;
      return { kind, unsure };
    };
    expect(first({})).toEqual({ kind: undefined, unsure: undefined });
    expect(first({ kind })).toEqual({ kind: 'joined', unsure: undefined });
    expect(first({ unsure })).toEqual({ kind: undefined, unsure: true });
    expect(first({ kind, unsure })).toEqual({ kind: 'joined', unsure: true });

    expect(() => first({ kind: kind.slice(1) })).toThrow(/ragas.kind has/);
    expect(() => first({ kind: kind.with(0, 'tala') })).toThrow(CatalogError);
    expect(() => first({ unsure: unsure.map(String) })).toThrow(CatalogError);
  });

  it('refuses title aliases that are missing, short a song, or not lists of names', () => {
    const v1 = () => JSON.parse(new TextDecoder().decode(fixture('catalog-v1.json')));
    const missing = v1();
    delete missing.songs.titleAliases;
    expect(() => decodeSnapshot(missing)).toThrow(CatalogError);

    const short = v1();
    short.songs.titleAliases.pop();
    expect(() => decodeSnapshot(short)).toThrow(/songs.titleAliases has 20 entries/);

    const notNames = v1();
    notNames.songs.titleAliases[0] = ['Nagumomu', 7];
    expect(() => decodeSnapshot(notNames)).toThrow(CatalogError);
  });

  it('reports why when no file loads', async () => {
    const loaded = await loadCatalog(['catalog.json'], async () => new ArrayBuffer(0));
    expect(loaded).toEqual({
      file: null,
      errors: ['catalog.json is not named catalog.<sha256>.json'],
    });
  });

  it('decodes the v2 changes the fixtures were made for', async () => {
    const v2 = fixture('catalog-v2.json');
    const loaded = await loadCatalog([await named(v2)], async () => v2);
    if (loaded.file === null) throw new Error(loaded.errors.join('; '));
    const { catalog } = loaded;

    expect(catalog.ragaByKey.has('Sankarabharanam')).toBe(false);
    expect(catalog.remap.ragas).toEqual({
      Sankarabharanam: 'Dheerasankarabharanam',
      Jonpuri: null,
    });
    expect(catalog.remap.songs).toEqual({ c0021: null });
    expect(catalog.songByKritiId.has('c0021')).toBe(false);
    expect(catalog.ragaByKey.get('Kamavardhini')?.groupKey).toBe(
      catalog.ragaByKey.get('Pantuvarali')?.groupKey,
    );
  });
});
