// When each card shows (the Maintainer, 29 Dec 2026), each limit from both sides. The logs are
// invented and go through the app's own counting, so a rule can't pass on figures it never gets.

import { describe, expect, it } from 'vitest';
import {
  catalogValue,
  COLOURS,
  notApplicableValue,
  unknownValue,
  unresolvedValue,
  type DetailValue,
  type Item,
} from '../../src/model';
import { cardsFor } from '../../src/recap/cards';
import type { ComposerTable } from '../../src/recap/composer-dates';
import { countFigures } from '../../src/recap/figures';
import type { CardId } from '../../src/recap/gates';
import type { HeardEvent, Seen } from '../../src/recap/log';
import { fixtureCatalog, marked } from '../helpers';

/** Pantuvarali and Kamavardhini are linked here. */
const catalog = fixtureCatalog('catalog-v2.json', marked());
const DATED = ['One', 'Two', 'Three'].map((name) => `Sample ${name}`);
const TABLE: ComposerTable = {
  others: DATED.map((name) => ({ names: [name], born: 1800, died: 1860 })),
};

const typed = unresolvedValue;
const blank = unknownValue();
const na = notApplicableValue();

interface Song {
  ragas?: DetailValue[];
  composer?: DetailValue;
  subject?: DetailValue;
}
const item = ({ ragas = [], composer = blank, subject = blank }: Song) =>
  ({ title: 'Sample song', form: blank, ragas, composer, subject }) as Item;

/** One concert for each list of songs, and what else it had. */
const concert = (songs: Song[], part: Partial<HeardEvent> = {}): HeardEvent => ({
  event: { id: 'sample', kind: 'concert', date: '2026-12-14' } as HeardEvent['event'],
  items: songs.map(item),
  artists: [],
  sabha: null,
  ...part,
});
/** The cards under the first, My season, which shows whenever anything was heard. */
const shown = (...log: HeardEvent[]): CardId[] => {
  const [first, ...rest] = cardsFor(countFigures(log, catalog, TABLE)!).map(({ id }) => id);
  expect(first).toBe('my-season');
  return rest;
};

const times = <T>(n: number, one: (i: number) => T) => Array.from({ length: n }, (_, i) => one(i));
/** `n` songs, each in a Raga of its own that isn't in the catalog. */
const inRagas = (n: number): Song[] => times(n, (i) => ({ ragas: [typed(`Invented ${i}`)] }));

describe('the ragas', () => {
  it('needs five different ones', () => {
    expect(shown(concert(inRagas(4)))).not.toContain('top-ragas');
    expect(shown(concert([...inRagas(4), ...inRagas(4)]))).not.toContain('top-ragas');
    expect(shown(concert(inRagas(5)))).toContain('top-ragas');
  });

  it('counts two Linked ragas as one of the five', () => {
    const linked = ['Pantuvarali', 'Kamavardhini'].map((name) => ({
      ragas: [catalogValue(name, name)],
    }));
    expect(shown(concert([...linked, ...inRagas(3)]))).not.toContain('top-ragas');
    expect(shown(concert([...linked, ...inRagas(4)]))).toContain('top-ragas');
  });

  it('needs the same five for the rarest, and a rare one', () => {
    const rare = { ragas: [catalogValue('Kalyani', 'Kalyani')] };
    expect(shown(concert([rare, ...inRagas(3)]))).not.toContain('rarest-raga');
    expect(shown(concert([rare, ...inRagas(4)]))).toContain('rarest-raga');
    expect(shown(concert(inRagas(5)))).not.toContain('rarest-raga');
  });
});

describe('the composers', () => {
  const by = (...names: string[]) => names.map((name) => ({ composer: typed(name) }));

  it('needs three with dates, however many have none', () => {
    const undated = by('Invented A', 'Invented B', 'Invented C');
    expect(shown(concert([...by(...DATED.slice(0, 2)), ...undated]))).not.toContain('composers');
    expect(shown(concert(by(...DATED)))).toContain('composers');
  });

  it('needs ten songs by three with dates for the listening age', () => {
    const songs = (n: number, names = DATED) =>
      concert(by(...times(n, (i) => names[i % names.length]!)));
    expect(shown(songs(9))).not.toContain('listening-age');
    expect(shown(songs(10))).toContain('listening-age');
    expect(shown(songs(12, DATED.slice(0, 2)))).not.toContain('listening-age');
  });
});

describe('the Artists, the Sabhas and what was worn', () => {
  const seen = (id: string, colour: Seen['colour'] = null): Seen => ({ id, name: id, colour });

  it('needs one Artist seen twice', () => {
    const once = concert([], { artists: [seen('a'), seen('b')] });
    expect(shown(once, concert([], { artists: [seen('c')] }))).not.toContain('artists');
    expect(shown(once, concert([], { artists: [seen('a')] }))).toContain('artists');
  });

  it('needs three Events with a Sabha, at one or several', () => {
    const at = (...names: (string | null)[]) =>
      names.map((name) => concert([], { sabha: name === null ? null : { id: name, name } }));
    expect(shown(...at('One', 'Two', null, null))).not.toContain('sabhas');
    expect(shown(...at('One', 'Two', 'Three'))).toContain('sabhas');
    expect(shown(...at('One', 'One', 'One'))).toContain('sabhas');
  });

  it('needs five outfits, and a third of those seen', () => {
    const stage = (worn: number, plain: number) =>
      concert([], {
        artists: times(worn + plain, (i) => seen(`${i}`, i < worn ? COLOURS[i % 4]! : null)),
      });
    expect(shown(stage(4, 0))).not.toContain('colours');
    expect(shown(stage(5, 0))).toContain('colours');
    expect(shown(stage(5, 10))).toContain('colours');
    expect(shown(stage(5, 11))).not.toContain('colours');
  });
});

describe('who the songs were about', () => {
  const about = (...names: string[]) =>
    shown(concert(names.map((name) => ({ subject: typed(name) }))));
  const card = 'who-the-songs-were-about';

  it('needs three names, one deity being one name', () => {
    expect(about('Rama', 'Rama', 'Krishna')).not.toContain(card);
    expect(about('Rama', 'Rama', 'Kamakshi', 'Meenakshi')).not.toContain(card);
    expect(about('Rama', 'Rama', 'Krishna', 'Devi')).toContain(card);
  });

  it('needs two songs about the first', () => {
    expect(about('Rama', 'Krishna', 'Devi')).not.toContain(card);
    expect(about('Kamakshi', 'Meenakshi', 'Rama', 'Krishna')).toContain(card);
  });
});

describe('enough known', () => {
  // Twelve songs that pass every other rule for the cards that count songs.
  const known = times(12, (i) => ({
    ragas: [i === 0 ? catalogValue('Kalyani', 'Kalyani') : typed(`Invented ${i}`)],
    composer: typed(DATED[i % 3]!),
    subject: typed(['Rama', 'Krishna', 'Devi'][i % 3]!),
  }));
  const CARDS_OF: [keyof Song, CardId[]][] = [
    ['ragas', ['top-ragas', 'rarest-raga']],
    ['composer', ['listening-age', 'composers']],
    ['subject', ['who-the-songs-were-about']],
  ];
  const without = (detail: keyof Song, value: DetailValue): Song => ({
    ...known[1],
    [detail]: detail === 'ragas' ? [value] : value,
  });

  it.each(CARDS_OF)('needs the %s on half the songs, exactly half being enough', (detail, ids) => {
    const cards = (blanks: number) =>
      shown(concert([...known, ...times(blanks, () => without(detail, blank))]));
    expect(cards(12)).toEqual(expect.arrayContaining(ids));
    for (const id of ids) expect(cards(13)).not.toContain(id);
    // Only the cards that count that Detail go.
    expect(cards(13)).toHaveLength(5 - ids.length);
  });

  it.each(CARDS_OF)('leaves a song out where its %s is Not applicable', (detail, ids) => {
    const log = concert([
      ...known,
      ...times(12, () => without(detail, blank)),
      ...times(20, () => without(detail, na)),
    ]);
    expect(shown(log)).toEqual(expect.arrayContaining(ids));
    // Nor does it make up for one that is blank.
    log.items.push(item(without(detail, blank)));
    for (const id of ids) expect(shown(log)).not.toContain(id);
  });

  it('takes "Unknown (Traditional)" and no Raga at all as blanks', () => {
    const traditional = without('composer', typed('Unknown (Traditional)'));
    expect(shown(concert([...known, ...times(13, () => traditional)]))).not.toContain('composers');
    const none = { ...known[1], ragas: [] };
    expect(shown(concert([...known, ...times(13, () => none)]))).not.toContain('top-ragas');
  });
});

describe('thin seasons', () => {
  it('has no card but the first for five concerts with nothing logged, or one song among them', () => {
    const empty = times(5, () => concert([]));
    expect(shown(...empty)).toEqual([]);
    const song = {
      ragas: [catalogValue('Kalyani', 'Kalyani')],
      composer: typed(DATED[0]!),
      subject: typed('Rama'),
    };
    expect(shown(concert([song]), ...empty)).toEqual([]);
  });
});
