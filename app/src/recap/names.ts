/**
 * A typed name with its case, accents, spaces and marks gone, so "Kalyāṇī" and "kalyani" meet.
 * Unlike search's fold (catalog/fold.ts), which keeps only a to z, it keeps the letters and vowel
 * signs of every script, so names in Tamil or Devanagari don't all become one.
 */
export const foldName = (name: string): string =>
  name
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^\p{L}\p{M}\p{N}]/gu, '');
