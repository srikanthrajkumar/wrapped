// Loads the live catalog snapshot for the search-words prototype (not shipped).
import { readFileSync } from 'node:fs';
import { decodeSnapshot, type Catalog } from '../../app/src/catalog/load';

export const SNAPSHOT =
  process.env.SNAPSHOT ??
  '/opt/carnatic/logger/pipeline/karnatik/catalog-snapshots/catalog.6904801c11f7887760b76227c8fa722f200722025e0a28a842efe60a412b46a3.json';

export function loadCatalog(): Catalog {
  return decodeSnapshot(JSON.parse(readFileSync(SNAPSHOT, 'utf8')));
}
