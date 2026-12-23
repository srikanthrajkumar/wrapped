// Heap held by one built index, per engine: node --expose-gc (through tsx).
import { buildIndex as buildMain } from '../../app/src/catalog/search';
import { loadCatalog } from './load';
import { buildWordIndex } from './words';
const gc = (globalThis as { gc?: () => void }).gc!;
const catalog = loadCatalog();
const which = process.argv[2] ?? 'words';
gc();
gc();
const before = process.memoryUsage().heapUsed;
const t = performance.now();
const index = which === 'main' ? buildMain(catalog) : buildWordIndex(catalog);
const ms = performance.now() - t;
index.search('nera nammi kanada');
gc();
gc();
const after = process.memoryUsage().heapUsed;
console.log(
  `${which}: build ${ms.toFixed(0)} ms, heap held ${((after - before) / 1e6).toFixed(1)} MB (catalog itself not counted)`,
);
void index;
