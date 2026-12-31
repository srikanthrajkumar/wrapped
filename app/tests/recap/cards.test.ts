// Every card on hard data: what it draws stays on the picture, and nothing it draws has a size
// below nothing. The letters are measured roughly, a canvas being the browser's own; how a card
// looks is the approved pictures' business, not this test's.

import { describe, expect, it } from 'vitest';
import { COLOURS } from '../../src/model';
import { CARDS, cardsFor } from '../../src/recap/cards';
import type { Said } from '../../src/recap/cards/card';
import { LINE_SIZE } from '../../src/recap/cards/card';
import { Pen, TEXT_WIDTH, W, type Song } from '../../src/recap/cloth';
import type { Figures } from '../../src/recap/figures-types';
import { atHome, words } from '../../src/recap/cards/age';
import { LINES, lineFor } from '../../src/recap/lines';

/** Writes down the edges of what is drawn instead of drawing it. */
class NotingPen extends Pen {
  readonly out: string[] = [];
  constructor() {
    super({ strokeRect: () => undefined } as unknown as CanvasRenderingContext2D, 3);
  }
  override width(text: string, size: number, weight: number) {
    return [...text].length * size * (weight >= 600 ? 0.55 : 0.5);
  }
  /** All the words, each with its box: capitals stand about 0.7 of the size over the line. */
  readonly words: {
    text: string;
    size: number;
    left: number;
    right: number;
    top: number;
    foot: number;
  }[] = [];
  override text(...[text, x, y, size, weight, , align]: Parameters<Pen['text']>) {
    const width = this.width(text, size, weight);
    const left = align === 'right' ? x - width : align === 'center' ? x - width / 2 : x;
    if (left < 0 || left + width > W) this.out.push(`"${text}" from ${left} to ${left + width}`);
    // Over the line with the dates, which is the frame's.
    if (y > 500) this.out.push(`"${text}" down at ${y}`);
    const [top, foot] = [y - size * 0.7, y + size * 0.2];
    this.words.push({ text, size, left, right: left + width, top, foot });
  }
  override rect(x: number, y: number, w: number, h: number) {
    if (!(w >= 0 && h >= 0)) this.out.push(`a box ${w} by ${h} at ${x}, ${y}`);
  }
  override weave(x: number, y: number, w: number, h: number) {
    this.rect(x, y, w, h);
  }
}

const read = (said: Said[]) => said.map((one) => (typeof one === 'string' ? one : one.text));

const LONG = 'An Invented Name Much Longer Than Any Card Has Ever Had Room To Hold On One Line';
const songs = (n: number): Song[] => Array.from({ length: n }, (_, i) => [`typed:${i % 9}`]);

function figures(change: Partial<Figures>): Figures {
  return {
    heard: { concert: 5, dance: 0, harikatha: 0 },
    items: 5,
    known: {
      raga: { songs: 5, of: 5 },
      composer: { songs: 5, of: 5 },
      subject: { songs: 5, of: 5 },
    },
    range: '1–5 Dec 2026',
    lastYear: 2026,
    season: [songs(5)],
    ragas: [],
    rare: [],
    catalogSongs: 28326,
    composers: [],
    age: null,
    artists: [],
    sabhas: [],
    topics: [],
    colours: [],
    outfits: 0,
    outfitsSeen: 0,
    ...change,
  };
}

const sabha = (name: string, n: number) => ({
  name,
  n,
  events: Array.from({ length: n }, () => songs(5)),
});
const rows = (counts: number[], name = LONG) =>
  counts.map((n, i) => ({ key: `typed:${i}`, name: `${i} ${name}`, others: [], n }));
const worn = (counts: number[]): Partial<Figures> => {
  const outfits = counts.reduce((sum, n) => sum + n, 0);
  return {
    colours: counts.map((n, i) => ({ colour: COLOURS[i]!, n })),
    outfits,
    outfitsSeen: outfits,
  };
};

const HARD: [string, string, Partial<Figures>][] = [
  [
    'my-season',
    'four figures in every total',
    {
      heard: { concert: 1200, dance: 34, harikatha: 0 },
      items: 9876,
      ragas: rows(Array<number>(1111).fill(1)),
      composers: rows(Array<number>(1000).fill(1)).map((row) => ({ ...row, dates: null })),
    },
  ],
  // Only here: no catalog the browser tests run on has a rarest Raga yet.
  [
    'rarest-raga',
    'long names, three of them',
    {
      ragas: rows([1, 1, 1, 1, 1]),
      rare: [1, 12, 25].map((songs, i) => ({
        key: `typed:${i}`,
        name: `${i} ${LONG}`,
        songs,
        heard: [LONG],
      })),
    },
  ],
  [
    'top-ragas',
    'long typed names, one of them alone in the next group',
    { ragas: rows([5, 4, 3, 2, 1]) },
  ],
  ['top-ragas', 'forty ragas once each', { ragas: rows(Array<number>(40).fill(1)) }],
  ['top-ragas', 'long names in the next group', { ragas: rows([9, 8, 7, 6, 1, 1, 1, 1, 1, 1]) }],
  [
    'composers',
    'long names',
    {
      composers: rows([120, 4, 4, 1]).map((row) => ({ ...row, dates: { born: 1484, died: 1564 } })),
    },
  ],
  [
    'artists',
    'one name with no space in it, and one of 300 letters',
    { artists: rows([3], `${'Sample'.repeat(14)} ${'Invented '.repeat(33)}`) },
  ],
  ['artists', 'long names, a hundred times each', { artists: rows([100, 100, 2, 2, 2]) }],
  ['sabhas', 'two, one with 40 concerts', { sabhas: [sabha('One', 40), sabha('Two', 1)] }],
  ['sabhas', 'two, one with 150 concerts', { sabhas: [sabha(LONG, 150), sabha('Two', 1)] }],
  ['sabhas', 'one with 200 concerts', { sabhas: [sabha('One', 200)] }],
  [
    'sabhas',
    'thirty of one each',
    {
      sabhas: Array.from({ length: 30 }, (_, i) => sabha(`${i} ${LONG}`, 1)),
    },
  ],
  [
    'who-the-songs-were-about',
    'long names',
    {
      topics: rows([90, 2, 1]).map((row) => ({
        ...row,
        songs: songs(row.n),
        top: { name: LONG, n: row.n },
      })),
    },
  ],
  ['colours', 'all twelve, most of them once', worn([60, 20, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1])],
  ['colours', 'every colour alike', worn(Array<number>(12).fill(2))],
  ['colours', 'one colour', worn([5])],
];

/** What a card says of the first it shows. */
const FIRST: Record<string, (figures: Figures) => unknown[]> = {
  'my-season': () => ['1234 events', '1111 ragas', '9876 items', '1000 composers'],
  'top-ragas': ({ ragas: [first] }) => [expect.stringContaining(first!.name)],
  'rarest-raga': ({ rare: [first] }) => [
    first!.name,
    expect.stringMatching(/^Just 1 song of/),
    `I heard: ${first!.heard[0]}`,
  ],
  composers: ({ composers: [first] }) => [expect.stringMatching(`^${first!.name}, ${first!.n},`)],
  artists: ({ artists: [first] }) => [
    expect.stringMatching(`^${first!.n} times: ${first!.name.trim()}`),
  ],
  sabhas: ({ sabhas: [first] }) => [`${first!.name}, ${first!.n}`],
  'who-the-songs-were-about': ({ topics: [first] }) => [`${first!.name}, ${first!.n}`],
  colours: ({ colours: [first] }) => [`White, ${first!.n}`],
};

describe('My season', () => {
  const card = CARDS[0]!;
  const draw = (change: Partial<Figures>) => {
    const pen = new NotingPen();
    return { said: card.draw(pen, figures(change)), pen };
  };

  it('is the first card, and its totals are read out as they are written', () => {
    expect(card.id).toBe('my-season');
    const composers = rows([3, 2]).map((row) => ({ ...row, dates: null }));
    const { said, pen } = draw({ items: 61, ragas: rows([2, 1, 1]), composers });
    expect(said).toEqual(['5 concerts', '3 ragas', '61 items', '2 composers']);
    expect(pen.words.slice(1).map(({ text }) => text)).toEqual(
      said.flatMap((line) => String(line).split(' ')),
    );
  });

  it('says one of a thing as one, and nothing of a total of none', () => {
    const one = { ...rows([1])[0]!, dates: null };
    expect(draw({ items: 1, ragas: [one], composers: [one] }).said).toEqual([
      '5 concerts',
      '1 raga',
      '1 item',
      '1 composer',
    ]);
    expect(draw({ items: 0 }).said).toEqual(['5 concerts']);
  });

  it('writes every number at one size, however long the longest', () => {
    const { pen } = draw({ items: 9876, ragas: rows([1]) });
    const sizes = pen.words.filter(({ text }) => /^\d+$/.test(text)).map(({ size }) => size);
    expect(sizes).toHaveLength(3);
    expect(new Set(sizes).size).toBe(1);
  });
});

describe('hard data stays on the card', () => {
  it.each(HARD)('%s: %s', (id, _, change) => {
    const pen = new NotingPen();
    const card = CARDS.find((card) => card.id === id)!;
    const data = figures(change);
    expect(cardsFor(data).map((card) => card.id)).toContain(id);
    const said = card.draw(pen, data);
    expect(pen.out).toEqual([]);
    expect(read(said).join()).not.toMatch(/undefined|NaN/);
    // For a screen reader: whole, though the card may cut it, and with its count.
    for (const line of FIRST[id]!(data)) expect(read(said)).toContainEqual(line);
  });

  it('names a second Sabha however many concerts the first had', () => {
    const data = figures({ sabhas: [sabha('One', 40), sabha('Two', 1)] });
    const card = CARDS.find(({ id }) => id === 'sabhas')!;
    expect(read(card.draw(new NotingPen(), data))).toContain('Two, 1');
  });

  // Long enough for three lines, for two, and for one; the last has no space to break at.
  const NAMES = [
    'Example Rasika Ranjani Sabha, Large Invented Hall',
    'Invented Gana Sabha, Sample Hall',
    'Sample Sabha',
    LONG,
    'Inventedsangeethasamajam',
  ];
  it.each(Array.from({ length: 13 }, (_, i) => i + 1))(
    "keeps each Sabha's name clear of the next, %i with one concert each",
    (count) => {
      const card = CARDS.find(({ id }) => id === 'sabhas')!;
      const mixed = Array.from({ length: count }, (_, i) => NAMES[i % NAMES.length]!);
      for (const names of [mixed, ...NAMES.map((name) => mixed.map(() => name))]) {
        const pen = new NotingPen();
        const said = read(card.draw(pen, figures({ sabhas: names.map((name) => sabha(name, 1)) })));
        expect(pen.out).toEqual([]);
        expect(said).toContain(`${names[0]}, 1`);
        for (const [i, one] of pen.words.entries()) {
          for (const next of pen.words.slice(i + 1)) {
            const clear =
              one.right <= next.left ||
              next.right <= one.left ||
              one.foot <= next.top ||
              next.foot <= one.top;
            expect(clear, `${one.text} on ${next.text}, ${count}`).toBe(true);
          }
        }
      }
    },
  );
});

describe('My sabhas', () => {
  it('gives every name on two lines one size', () => {
    const names = ['Invented Gana Sabha, Sample Hall', 'Example Rasika Ranjani Sabha, Large Hall'];
    const card = CARDS.find(({ id }) => id === 'sabhas')!;
    for (const count of [4, 6, 8]) {
      const pen = new NotingPen();
      const all = Array.from({ length: count }, (_, i) => sabha(names[i % 2]!, 1));
      card.draw(pen, figures({ sabhas: all }));
      // The words of a name, not the title, the counts or the line about the rest.
      const lines = pen.words.filter(({ text }) => names.some((name) => name.startsWith(text)));
      const rest = pen.words.filter(({ text }) =>
        names.some((name) => name.endsWith(text) && !name.startsWith(text)),
      );
      expect(rest.length, `${count}`).toBeGreaterThan(1);
      expect(new Set([...lines, ...rest].map(({ size }) => size)).size, `${count}`).toBe(1);
    }
  });
});

// The two longest in the catalog (2026.11.28-1), each way round.
const PAIRS = [
  ['Shubhapantuvarali', 'Shivapantuvarali'],
  ['Shivapantuvarali', 'Shubhapantuvarali'],
  ['Jhankaradhvani', 'Jhankarabhramanri'],
  ['Jhankarabhramanri', 'Jhankaradhvani'],
] as const;

describe('a Linked pair logged under both names', () => {
  interface Drawn {
    words: string;
    left: number;
    right: number;
    y: number;
    size: number;
  }
  const draw = (counts: number[], pairAt: number, [name, other]: readonly [string, string]) => {
    const drawn: Drawn[] = [];
    const pen = new NotingPen();
    pen.text = (words, x, y, size, weight, _, align) => {
      const width = pen.width(words, size, weight);
      const left = align === 'right' ? x - width : x;
      drawn.push({ words, left, right: left + width, y, size });
    };
    const ragas = rows(counts, 'Raga').map((row, i) =>
      i === pairAt ? { ...row, name, others: [other] } : row,
    );
    const card = CARDS.find(({ id }) => id === 'top-ragas')!;
    const said = read(card.draw(pen, figures({ ragas })));
    const find = (words: string) => drawn.find((one) => one.words === words)!;
    return { drawn, said, big: find(name), small: find(other) };
  };
  const PLACES: [string, number[], number][] = [
    ['alone at the top', [12, 4, 3, 2, 1], 0],
    ['in a row', [5, 4, 3, 2, 1], 1],
    ['in the last of eight rows', [9, 8, 7, 6, 5, 4, 3, 2, 1, 1], 7],
    ['with a count of three figures', [120, 110, 100, 9, 8], 2],
    ['once each', [1, 1, 1, 1, 1], 0],
    ['in the group named below', [9, 8, 7, 6, 5, 2, 2, 2, 2, 2, 2], 6],
  ];

  it.each(PLACES)('shows both whole, clear of all else, %s', (_, counts, at) => {
    for (const pair of PAIRS) {
      const { drawn, big, small } = draw(counts, at, pair);
      expect([big, small], pair.join()).not.toContain(undefined);
      // The size it would have by itself.
      const alone = draw(counts, at, [pair[0], '']);
      expect(big.size).toBe(alone.big.size);
      expect(small.size).toBeLessThan(big.size);
      expect(small.right).toBeLessThanOrEqual(W - 24);
      // Capitals stand about 0.66 of the size over the line, and tails hang 0.2 under it.
      for (const one of drawn.filter((one) => one !== small && one.words !== '')) {
        const beside = one.right <= small.left || one.left >= small.right;
        const above = one.y + one.size * 0.2 <= small.y - small.size * 0.66;
        const below = small.y + small.size * 0.2 <= one.y - one.size * 0.66;
        expect(beside || above || below, `${small.words} on ${one.words}`).toBe(true);
      }
    }
  });

  it('puts the other beside where there is room, and under where there is none', () => {
    const near = draw([5, 4, 3, 2, 1], 1, ['Todi', 'Hanumatodi']);
    expect(near.small.y).toBe(near.big.y);
    const far = draw([5, 4, 3, 2, 1], 1, PAIRS[0]);
    expect(far.small.y).toBeGreaterThan(far.big.y);
    expect(far.small.left).toBe(far.big.left);
  });

  it('says both names, with one count', () => {
    expect(draw([5, 4, 3, 2, 1], 1, ['Todi', 'Hanumatodi']).said).toContain('Todi (Hanumatodi), 4');
    const group = draw([9, 8, 7, 6, 5, 2, 2, 2, 2], 6, ['Todi', 'Hanumatodi']).said;
    expect(group.at(-1)).toContain('Todi (Hanumatodi)');
  });
});

describe('the listening age', () => {
  const says = (age: number, dates: Figures['composers'][number]['dates'] = null) => {
    const main = { age, year: 2026 - age };
    const composers = [{ key: 'a', name: 'Sample Composer', n: 2, dates }];
    return words(atHome(figures({ age: { main, second: null }, composers }), main));
  };

  it('has words of its own under 10', () => {
    expect(says(0)).toBe('Your ears are in the here and now.');
    expect(says(9)).toBe('Your ears are in the here and now.');
    expect(says(10)).toBe('You were most at home around 2016.');
  });

  it('names who was alive then, either way', () => {
    const living = { born: 1950, living: true as const };
    expect(says(9, living)).toBe('Your ears are in the here and now, with Sample Composer.');
    expect(says(10, living)).toBe('You were most at home around 2016, with Sample Composer.');
  });
});

describe('the line under the title', () => {
  const topic = (name: string): Partial<Figures> => ({
    topics: [{ name, n: 1, songs: songs(1), top: null }],
  });
  const text = (card: string, change: Partial<Figures>) =>
    lineFor(card, figures(change))?.text ?? null;

  // Roughly here, on the wide side; e2e/recap.spec.ts measures them in the cards' own font.
  it.each(LINES.map(({ text }) => text))('fits its width: %s', (words) => {
    expect(new NotingPen().width(words, LINE_SIZE, 400)).toBeLessThanOrEqual(TEXT_WIDTH);
  });

  it('follows the top colour, and there is one for every colour', () => {
    expect(text('colours', worn([3, 1]))).toBe('Vellai thamarai');
    for (const colour of COLOURS) {
      expect(text('colours', { colours: [{ colour, n: 1 }] }), colour).not.toBeNull();
    }
  });

  it('follows the first name, however typed, and is left out for one with no line', () => {
    expect(text('who-the-songs-were-about', topic('Shiva'))).toBe('Shambho Mahadeva');
    expect(text('who-the-songs-were-about', topic('ganesha'))).toBe('Vatapi Ganapatim');
    expect(text('who-the-songs-were-about', topic('Vishnu'))).toBe('O Rangashayi');
    expect(text('who-the-songs-were-about', topic('Hanuman'))).toBeNull();
  });

  it('is on no other card', () => {
    expect(text('rarest-raga', {})).toBeNull();
    expect(text('listening-age', {})).toBeNull();
  });

  it('leaves the rest of the card where it is when there is none', () => {
    const drawn = (name: string) => {
      const at: string[] = [];
      const pen = new NotingPen();
      pen.text = (words, x, y) => void at.push(`${words === name ? 'name' : words} ${x} ${y}`);
      CARDS.find(({ id }) => id === 'who-the-songs-were-about')!.draw(pen, figures(topic(name)));
      return at;
    };
    const line = `Shambho Mahadeva 24 134`;
    expect(drawn('Shiva')).toContain(line);
    expect(drawn('Shiva').filter((one) => one !== line)).toEqual(drawn('Hanuman'));
  });
});
