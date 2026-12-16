// What a value not saved was entered for, in the season-wide row's words: "RTP, Raga",
// "Concert, Mon 2 Nov, Note", "Sikkil Gurucharan, Colours" (screens/components/feedback.tsx).
// Read from the phone store, which still holds a deleted record's last state.

import { db as defaultDb, type WrappedDB } from '../store/db';
import { itemTitle, dayText, timeText } from './format';
import { MESSAGES } from './messages';
import type { Target } from './save-feedback';

const FIELDS: Record<string, Record<string, string>> = {
  items: {
    form: 'Form',
    tala: 'Tala',
    nadai: 'Nadai',
    composer: 'Composer',
    language: 'Language',
    subject: 'Subject',
    ragas: 'Raga',
    improvised: 'Manodharma',
    layaVinyasam: 'Layavinyasam',
    layaNote: 'Layavinyasam note',
    pick: 'Song',
  },
  events: {
    note: 'Note',
    title: 'Title',
    kind: 'Kind',
    sabhaId: 'Sabha',
    date: 'Date',
    startTime: 'Time',
    scheduleChanged: 'Schedule',
    status: 'Were you there',
  },
  appearances: { colours: 'Colours', role: 'Role' },
};

/** What a field entry names, or null when its record can't be read or its field has no name. */
export async function fieldWords(
  { table, id, field }: Target,
  db: WrappedDB = defaultDb,
): Promise<string | null> {
  const name = FIELDS[table]?.[field];
  if (!name) return null;
  if (table === 'items') {
    const item = await db.items.get(id);
    return item ? `${itemTitle(item)}, ${name}` : name;
  }
  if (table === 'events') {
    const event = await db.events.get(id);
    if (!event) return name;
    return [
      MESSAGES.short.concert,
      dayText(event.date),
      event.startTime && timeText(event.startTime),
    ]
      .filter(Boolean)
      .concat(name)
      .join(', ');
  }
  const appearance = await db.appearances.get(id);
  const artist =
    appearance &&
    ((await db.artists.get(appearance.artistId)) ??
      (await db.sharedArtists.get(appearance.artistId)));
  return artist?.name ? `${artist.name}, ${name}` : name;
}

/** The words for each field entry in `targets`, by its key (`table/id/field`). */
export async function fieldsWords(
  targets: readonly Target[],
  db: WrappedDB = defaultDb,
): Promise<Record<string, string>> {
  const words: Record<string, string> = {};
  for (const target of targets) {
    if (target.field === '*' || target.field === 'deletedAt') continue;
    const said = await fieldWords(target, db).catch(() => null);
    if (said) words[`${target.table}/${target.id}/${target.field}`] = said;
  }
  return words;
}
