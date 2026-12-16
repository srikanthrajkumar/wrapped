// Try again for a value copied back from before a relaunch (docs/adr/0007): the page that made
// the write is gone, so the value is re-applied, absolute as entered, through the same store
// action its field's screen uses, with the same options. Only plain values of a record: a new
// record, a delete, a move, a repick, an Item's search text, a schedule answer, a "were you
// there?" answer and a Concert's kind are not, and stay offered for Export. A kind is written
// with its title, a field of its own that may have been saved anew since (Codex, 2026-12-16).

import { currentCatalog } from '../catalog/use-catalog';
import type { DetailValue, Improvised, Role } from '../model';
import { editEvent } from '../store/events';
import {
  removePiece,
  setDetail,
  setImprovised,
  setLayaNadais,
  setLayaNote,
  setRagas,
  type DetailField,
} from '../store/items';
import type { WrappedDB } from '../store/db';
import { editAppearance, renameArtist } from '../store/people';
import type { JournalEntry } from './save-feedback';

const DETAILS = new Set(['form', 'tala', 'nadai', 'composer', 'language', 'subject']);

/**
 * The catalog as the Item editor passes it, read as the write starts, never waited for: a wait
 * would let a newer value of the same field save first and then be written over.
 */
const catalog = () => currentCatalog() ?? undefined;

/** The write that re-applies `entry`'s value, or null for one that isn't re-applied. */
export function reapplyWrite(
  entry: JournalEntry,
  { db }: { db?: WrappedDB } = {},
): (() => Promise<unknown>) | null {
  const { table, id, field, value } = entry;
  if (table === 'items') {
    if (DETAILS.has(field)) {
      return () =>
        setDetail(id, field as DetailField, value as DetailValue, { db, catalog: catalog() });
    }
    if (field === 'ragas') {
      return () => setRagas(id, value as DetailValue[], { db, catalog: catalog() });
    }
    if (field === 'improvised') return () => setImprovised(id, value as Improvised[], { db });
    if (field === 'layaVinyasam') {
      const laya = value as { nadais: DetailValue[] } | null;
      return laya === null
        ? () => removePiece(id, { field: 'layaVinyasam' }, { db })
        : () => setLayaNadais(id, laya.nadais, { db });
    }
    if (field === 'layaNote') return () => setLayaNote(id, (value as string | null) ?? '', { db });
    return null;
  }
  if (table === 'events') {
    if (field === 'note') {
      return () =>
        editEvent(id, { note: value === '' || value === null ? null : String(value) }, { db });
    }
    if (field === 'title') return () => editEvent(id, { title: value as string | null }, { db });
    if (field === 'date' || field === 'startTime') {
      return () => editEvent(id, { [field]: value as string | null }, { db });
    }
    if (field === 'sabhaId') {
      return () => editEvent(id, { sabhaId: (value as { id: string } | null)?.id ?? null }, { db });
    }
    return null;
  }
  if (table === 'appearances') {
    if (field === 'colours') {
      return () =>
        editAppearance(
          id,
          value as Pick<Parameters<typeof editAppearance>[1], 'colourPrimary' | 'colourSecondary'>,
          { db },
        );
    }
    if (field === 'role') return () => editAppearance(id, { role: value as Role | null }, { db });
    return null;
  }
  if (table === 'artists' && field === 'name')
    return () => renameArtist(id, value as string, { db });
  return null;
}
