// Which names count together on the card "Who the songs were about" (settled by the Maintainer,
// 25 Dec 2026). For that card only: the catalog keeps every name as it is. The names are the
// catalog's own Subject keys. One not listed counts by itself, as Rama, Ganesha and Venkateshwara
// do; plain "Tyagaraja", which can mean the deity or the composer, does too.

import { foldName } from '../catalog/fold-name';

/** The name shown, and the others that count under it. */
// prettier-ignore
const FORMS: Record<string, readonly string[]> = {
  Devi: [
    'Meenakshi', 'Kamakshi', 'Lalita', 'Parvati', 'Rajarajeshvari', 'Tripurasundari', 'Durga',
    'Bhadrakali', 'Parashakti', 'Bhuvaneshvari', 'Mookambika', 'Lalitambika', 'Karpagambal',
    'Shakti', 'Brhannayaki', 'Chamundeshwari', 'Akhilandeshvari', 'Annapurna', 'Ambika', 'Kali',
    'Karpakambika', 'Mangalambika', 'Kamalambika', 'Abhirami', 'Karpakavalli', 'Gauri', 'Gomati',
    'Madurai Meenakshi', 'Devi Meenakshi', 'Shivakamasundari', 'Periyanayaki', 'Mahadevi', 'Uma',
    'Bhavani', 'Jagadishvari', 'Shivakamavalli', 'Bala Tripurasundari', 'Saraswati', 'Sharada',
    'Sharadambika', 'Sharadamba', 'Vagadishvari', 'Lakshmi', 'Varalakshmi', 'Gajalakshmi',
    'Ranganayaki', 'Padmavati', 'Alamelumanga', 'Mariamman', 'Muttumari Amman', 'Karumari Amman',
    'Muttumari', 'Mahamari',
  ],
  Vishnu: [
    'Hari', 'Ranganatha', 'Narayana', 'Padmanabha', 'Keshava', 'Varadaraja', 'Ranga', 'Madhava',
    'Adikeshava', 'Satyanarayana', 'Varadaraja Perumal', 'Sarangapani', 'Lakshminarayana',
    'Govindarāja', 'Janardhana', 'Achyuta', 'Purushottama', 'Oppiliappan', 'Narasimha',
    'Narahari', 'Hayagriva', 'Lakshmi Narasimha', 'Varaha', 'Parashurama', 'Vamana', 'Kalki',
    'Vasudeva', 'Govinda', 'Mukunda', 'Hayavadana', 'Parimalaranga',
  ],
  Shiva: [
    'Nataraja', 'Tyagaraja (deity)', 'Brihadishwara', 'Dakshinamurti', 'Shankara',
    'Kapaleeshwara', 'Sundaresha', 'Arunachaleswara', 'Sadashiva', 'Annamalaiyar', 'Vaidyanatha',
    'Vishveshvara', 'Manjunatha', 'Vishvanatha',
  ],
  Krishna: [
    'Venugopala', 'Guruvayurappan', 'Rajagopala', 'Parthasarathy', 'Gopala', 'Muvvagopala',
  ],
  Murugan: [
    'Guruguha', 'Subramanya', 'Skanda',
  ],
  Vitthala: [
    'Purandara Vittala', 'Vijaya Vittala', 'Jagannatha Vithala', 'Ranga Vitthala',
  ],
  Ayyappa: [
    'Shastha', 'Dharma Shastha',
  ],
  Dattatreya: [
    'Datta', 'Gurudatta',
  ],
  Dharmapurishwara: [
    'Dharmapurishudu',
  ],
};

const shownAs = new Map(
  Object.entries(FORMS).flatMap(([shown, names]) =>
    [shown, ...names].map((name) => [foldName(name), shown] as const),
  ),
);

/** The name a Subject counts under. */
export const topicOf = (subject: string): string => shownAs.get(foldName(subject)) ?? subject;
