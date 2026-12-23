// A handmade catalog for the rules of Item search (docs/design/search-words.md), which CI, with no
// snapshot (ADR 0008), runs on: a few well-known songs, and the names that are easily confused.

import { decodeSnapshot } from '../../src/catalog/load';

const ragas: [string, ...string[]][] = [
  ['Kanada', 'kAnaDA', 'kAnaDAAdi'],
  ['Kannada', 'kannaDa'],
  ['Behag', 'bEhAg'],
  ['Khamas', 'khamAs'],
  ['Kalyani', 'kalyANi', 'Mechakalyani'],
  ['Hamsadhvani', 'hamsadhvani'],
  ['Mohana', 'mOhana'],
  ['Ritigaula', 'rItigauLa'],
  ['Kambhoji', 'kAmbhOji'],
  ['Todi', 'tODi'],
  ['Tilang', 'tilang'],
];
const composers: [string, ...string[]][] = [
  ['Poochi Srinivasa Iyengar', 'Ramnad Srinivasa Iyengar'],
  ['Tyagaraja', 'tyAgarAja'],
  ['Muthuswami Dikshitar', 'muttusvAmi dIkSitar'],
  ['Koteeswara Iyer', 'kOTIshvara ayyar'],
  ['Lalgudi Jayaraman'],
  ['Syama Sastri', 'shyAmA shAstri'],
];
const forms = ['kriti', 'varnam', 'tillana', 'javali'];

interface SmallSong {
  title: string;
  raga: string;
  composer: string;
  form?: string;
  aliases?: string[];
  firstLine?: string;
}
const songs: SmallSong[] = [
  {
    title: 'Neranammiti',
    raga: 'Kanada',
    composer: 'Poochi Srinivasa Iyengar',
    form: 'varnam',
    firstLine: 'nera nammiti nI pAdamulE',
  },
  { title: 'Sukhi Evaro', raga: 'Kanada', composer: 'Tyagaraja', firstLine: 'sukhi evarO' },
  { title: 'Tyagaraja Dhyana', raga: 'Kannada', composer: 'Koteeswara Iyer' },
  { title: 'Ninnada Nela', raga: 'Kannada', composer: 'Tyagaraja' },
  { title: 'Nidhichala Sukhama', raga: 'Kalyani', composer: 'Tyagaraja', aliases: ['nidhi cAla'] },
  { title: 'Kala Nidhi', raga: 'Kalyani', composer: 'Koteeswara Iyer' },
  {
    title: 'Vatapi',
    raga: 'Hamsadhvani',
    composer: 'Muthuswami Dikshitar',
    firstLine: 'vAtApi gaNapatim bhajEham',
  },
  { title: 'Shri Subrahmanyaya', raga: 'Kambhoji', composer: 'Muthuswami Dikshitar' },
  { title: 'Talli Ninnu Nera', raga: 'Kalyani', composer: 'Syama Sastri' },
  { title: 'Dhim Tanadhim', raga: 'Behag', composer: 'Lalgudi Jayaraman', form: 'tillana' },
  { title: 'Tom Dru Tani', raga: 'Kanada', composer: 'Lalgudi Jayaraman', form: 'tillana' },
  { title: 'Sarasamulade', raga: 'Behag', composer: 'Tyagaraja' },
  { title: 'Apudu Manasu', raga: 'Khamas', composer: 'Poochi Srinivasa Iyengar', form: 'javali' },
  { title: 'O Rama Ni', raga: 'Mohana', composer: 'Tyagaraja' },
  { title: 'Rama Rama', raga: 'Mohana', composer: 'Tyagaraja' },
  { title: 'Kaddanuvariki', raga: 'Todi', composer: 'Tyagaraja' },
];

/** The snapshot, as the logger's export would write it. */
export const smallSnapshot = {
  format: 1,
  version: '2026.12.23-1',
  ragas: {
    key: ragas.map(([name]) => name),
    display: ragas.map(([name]) => name),
    aliases: ragas.map(([, ...aliases]) => aliases),
    groupKey: ragas.map(([name]) => name.toLowerCase()),
    mela: ragas.map(() => -1),
  },
  composers: {
    key: composers.map(([name]) => name),
    display: composers.map(([name]) => name),
    aliases: composers.map(([, ...aliases]) => aliases),
  },
  talas: { key: ['adi'], display: ['Adi'] },
  languages: { key: [] },
  subjects: { key: [] },
  forms: { key: forms },
  songs: {
    kritiId: songs.map((_, i) => `s${i + 1}`),
    title: songs.map((song) => song.title),
    titleAliases: songs.map((song) => song.aliases ?? []),
    firstLine: songs.map((song) => song.firstLine ?? ''),
    raga: songs.map((song) => ragas.findIndex(([name]) => name === song.raga)),
    tala: songs.map(() => 0),
    composer: songs.map((song) => composers.findIndex(([name]) => name === song.composer)),
    language: songs.map(() => -1),
    subject: songs.map(() => -1),
    form: songs.map((song) => forms.indexOf(song.form ?? 'kriti')),
    ragamalika: songs.map(() => []),
  },
};

export const smallCatalog = () => decodeSnapshot(smallSnapshot);

/** The snapshot's bytes, as the page hands them to the worker. */
export const smallBytes = () =>
  new TextEncoder().encode(JSON.stringify(smallSnapshot)).buffer as ArrayBuffer;
