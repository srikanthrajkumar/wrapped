// A Raga's colour on the Recap cards. It is the same on every phone and in every season, so once
// released the three lists below are frozen: adding a Raga, adding a dye or changing an order would
// change colours rasikas have already shared. A new Raga needs no entry: the last rule covers it.
//
// No two of the listed Ragas look the same. A Raga outside the list can look like one in it, so a
// coloured chip always stands beside its Raga's name.

/** A thread's dye, and the fine second thread down its middle if it has one. */
export type Dye = readonly [dye: string, second?: string];

/** The 30 dyes, all deep or earthy enough to sit together; none near the undyed thread or gold. */
// prettier-ignore
const DYES = [
  '#B9282D', '#1F5599', '#2C7F54', '#DB6A25', '#63408F', '#E3B23C', '#D67A9C', '#EFEBE6', '#75472B', '#1C7F80',
  '#97193F', '#6AA6CC', '#86A644', '#A93E86', '#2F3F8F', '#E78E6C', '#14614A', '#9A7BC0', '#D9503F', '#357FBA',
  '#A8512A', '#C93A68', '#D98F35', '#5FAF98', '#742331', '#7D45A8', '#A9C3D6', '#5F7F2C', '#E2A9B4', '#23647C',
] as const;

const PALE = '#F3ECE0';
const DARK = '#1B1517';
const YELLOW = '#E3B23C';

/**
 * The catalog's 72 commonest Ragas by group key, commonest first, as they stood on 25 Dec 2026.
 * `unknown` is a catalog entry that no card shows; it stays so the ones after it don't move.
 */
// prettier-ignore
export const COMMON_RAGAS = [
  'shankarAbharaNa', 'kalyANi', 'kAmbhOji', 'tODi', 'bhairavi', 'mukhAri', 'mOhana', 'Anandabhairavi',
  'madhyamAvati', 'shrI', 'dhanyAsi', 'kAmavardhani', 'kEdAragauLa', 'khamAs', 'nAdanAmakriyA', 'sAvEri',
  'kApi', 'suraTi', 'kharaharapriyA', 'bilahari', 'bauLi', 'aThANA', 'Arabhi', 'nATa', 'hindOLa', 'behAg',
  'saurASTra', 'bEgaDa', 'sAmanta', 'lalitA', 'varALi', 'kAnaDA', 'Ahiri', 'pUrvikalyANi', 'SaNmukhapriyA',
  'mAyAmALavagauLa', 'yadukulakAmbhOji', 'shahAnA', 'sindhubhairavi', 'hamsadhvani', 'pADi', 'rAmakriyA',
  'vasantA', 'punnAgavarALi', 'naaTTai kurinji', 'cenjuruTi', 'dEvagAndhAri', 'gauLa', 'simhEndramadhyam',
  'rItigauLa', 'AbhOgi', 'nIlAmbari', 'hamsAnandi', 'kIravANi', 'sArangA', 'cakravAka', 'husEni',
  'shrIranjani', 'bhUpALa', 'sAma', 'sAlanganATa', 'asAvEri', 'darbAr', 'kEdAra', 'unknown',
  'kuntalavarALi', 'yamunAkalyANi', 'ranjani', 'harikAmbhOji', 'dEshalam', 'shuddhasAvEri', 'bAgEshrI',
] as const;

/**
 * Looks of their own for the rarer Ragas of the list, which by the rule for the rest would look the
 * same as commoner ones (the Maintainer, 26 Dec 2026).
 */
const OWN = new Map<string, Dye>([
  ['sAlanganATa', ['#2C7F54', PALE]],
  ['asAvEri', ['#6AA6CC', DARK]],
  ['darbAr', ['#B9282D', PALE]],
  ['kEdAra', ['#86A644', PALE]],
  ['kuntalavarALi', ['#63408F', PALE]],
  ['yamunAkalyANi', ['#357FBA', DARK]],
  ['ranjani', ['#5FAF98', DARK]],
  ['harikAmbhOji', ['#D9503F', PALE]],
  ['dEshalam', ['#5F7F2C', DARK]],
  ['shuddhasAvEri', ['#D98F35', PALE]],
  ['bAgEshrI', ['#1C7F80', DARK]],
]);

const place = new Map<string, number>(COMMON_RAGAS.map((key, index) => [key, index]));

function lightness(colour: string): number {
  const n = parseInt(colour.slice(1), 16);
  return 0.3 * (n >> 16) + 0.59 * ((n >> 8) & 255) + 0.11 * (n & 255);
}

/** FNV-1a over the key's UTF-8 bytes, then mixed so near keys land far apart. */
function hash(key: string): number {
  let h = 0x811c9dc5;
  for (const byte of new TextEncoder().encode(key)) {
    h ^= byte;
    h = Math.imul(h, 0x01000193);
  }
  h ^= h >>> 15;
  h = Math.imul(h, 0x2c1b3c6d);
  h ^= h >>> 12;
  return h >>> 0;
}

/** The second thread wanted, or another where it would not show on the dye. */
function secondOn(dye: string, wanted: string): string {
  const light = lightness(dye);
  let second = wanted;
  if (second === PALE && light > 165) second = DARK;
  if (second === DARK && light < 80) second = PALE;
  if (second === YELLOW && light > 140) second = DARK;
  return second;
}

function work(key: string): Dye {
  const own = OWN.get(key);
  if (own) return own;
  const index = place.get(key);
  if (index !== undefined && index < DYES.length) return [DYES[index]!];
  if (index !== undefined) {
    const dye = DYES[(index * 7 + 3) % DYES.length]!;
    return [dye, secondOn(dye, index % 2 === 0 ? PALE : DARK)];
  }
  const h = hash(key);
  const dye = DYES[h % DYES.length]!;
  return [dye, secondOn(dye, [PALE, DARK, YELLOW][(h >>> 8) % 3]!)];
}

const worked = new Map<string, Dye>();

/** The colour of a Raga, by its group key, or `typed:` and its folded name for one typed. */
export function ragaColour(key: string): Dye {
  let dye = worked.get(key);
  if (!dye) worked.set(key, (dye = work(key)));
  return dye;
}
