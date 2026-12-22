// The words the Item editor's Manodharma and Layavinyasam show (docs/design/item-editor.md §4-§6):
// a part's name, a value in a line, and a nadai in sentence case.

import type { DetailValue, ImprovisedKind } from '../model';
import { detailText } from './format';

export const PART_NAMES: Record<ImprovisedKind, string> = {
  alapana: 'Alapana',
  tanam: 'Tanam',
  niraval: 'Niraval',
  kalpana_swaram: 'Kalpanaswaram',
};

/** A value as plain text in a line: "Kalyani", "Kalyani (?)"; "?" for none. */
export function valueLine(value: DetailValue | null): string {
  if (!value) return '?';
  const text = value.state === 'na' ? 'Not applicable' : detailText(value);
  return value.guess ? `${text} (?)` : text;
}

/** A nadai's chip word, in sentence case like the Roles: "Tisra" (2026-11-19). */
export const nadaiName = (nadai: string) => nadai.charAt(0).toUpperCase() + nadai.slice(1);

/**
 * The Tala's nadai as a rasika names it ("Chatusra"), or null when the Tala is not known. With
 * no Nadai set, the Tala's usual nadai: chatusra (DESIGN.md "Detail input").
 */
export function talaNadaiName(tala: DetailValue, nadai: DetailValue): string | null {
  if (tala.state === 'unknown' || tala.state === 'na') return null;
  if (nadai.state === 'na') return nadaiName('chatusra');
  if (nadai.state === 'unknown') return null;
  return nadai.key ? nadaiName(nadai.key) : nadai.text;
}
