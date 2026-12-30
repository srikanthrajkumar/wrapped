# Carnatic Wrapped

The language of logging the Carnatic concerts, lecdems, dances and harikathas one rasika attends in Chennai's December season, and of the Wrapped built from that log.

## Language

**Rasika**:
The person who attends Events and keeps the log.
_Avoid_: user, listener, audience member

**Maintainer**:
The person who runs the app and curates the Shared lists. Not a kind of Rasika.
_Avoid_: admin, moderator, operator

**Shared lists**:
The Artists and Sabhas every Rasika starts from, curated by the Maintainer. A Rasika's own hand-created entries link to them once promoted.
_Avoid_: seed list, master list, directory

### Events

**Event**:
Something the rasika attends, put on by a Sabha at a given time: a Concert, a Lecdem, a Dance or a Harikatha.
_Avoid_: programme, performance, show, kutcheri

**Sabha**:
The organisation that puts on an Event, whether in its own hall or in someone else's. The hall itself is not recorded.
_Avoid_: venue, hall, organiser

**Concert**:
An Event in which musicians perform a sequence of pieces.
_Avoid_: kutcheri, recital

**Lecdem**:
An Event in which presenters discuss a titled musical topic, with or without demonstration.
_Avoid_: lecture, talk, lec-dem

**Dance**:
An Event in which dancers perform to live Carnatic music, led by a nattuvanar.
_Avoid_: recital, Bharatanatyam (one style, not the term)

**Harikatha**:
An Event in which one performer tells a sacred story in song and speech, with accompanists. A spoken discourse (upanyasam) is not a Harikatha and is not logged.
_Avoid_: kathakalakshepam, discourse

**Schedule**:
The published list of upcoming Events across Sabhas, supplied by the logger project.
_Avoid_: listings, calendar, reckoner (the printed source, not the term)

**Shortlist**:
The Events the rasika would like to go to, picked from the Schedule. Shortlisting is not a commitment: logging is.
_Avoid_: Plan, Interested, Saved, wishlist, my schedule

**Listed / Shortlisted / Heard**:
The three stages an Event passes through for one rasika: Listed on the Schedule, Shortlisted, then Heard once the rasika logs it. A Heard Event is an Attended one.
_Avoid_: Planned (the stored word, below), going, booked

**Shortlisted / Attended / Missed**:
The status of an Event. It is Shortlisted until the rasika logs it (Attended) or its time passes unlogged (Missed). Only Attended Events count in the Wrapped; a Missed one is kept and shown nowhere. The store keeps the status under its first names, `planned`, `attended` and `missed` (ADR 0010).
_Avoid_: skipped, cancelled (a cancellation is the Sabha's, not the rasika's)

**What's on**:
The full list of the Schedule from now on: what is under way, what starts next, then later today and the days ahead.
_Avoid_: timeline, listings, the Season page

**Diary**:
Every Event the rasika has heard, newest first.
_Avoid_: History, Past, log

### What is performed

**Item**:
One piece performed at an Event, in its place in the running order. An Item may perform a Composition or be improvised, such as an RTP.
_Avoid_: song, piece, number, track

**Detail**:
Any fact the rasika records about an Item: its Composition, Raga, Tala, Nadai, Composer, language, Subject and form, the Manodharma parts heard (alapana, tanam, niraval and kalpanaswaram, each through one or more Ragas, by default the Item's), and the Layavinyasam.
_Avoid_: field, attribute, property

**Composition**:
A work in the catalog, with its own raga, tala, composer, language and subject as the catalog records them. The same Composition can be performed as an Item in a different raga.
_Avoid_: song, kriti (as a general word)

**Kriti**:
One form of Composition, alongside varnam, thillana, javali and the others. It is never the general word for a Composition.

**Layavinyasam**:
The percussion solo in a Concert, played after an Item and in that Item's tala. It belongs to the Item it follows, but is not itself an Item. It may move through several nadais besides the Tala's.
_Avoid_: Laya vinyasam (two words), tani avartanam, tani, percussion solo

**Nadai**:
The subdivision of the beat that a Tala is played in: tisra, chatusra, khanda, misra or sankeerna. It qualifies the Tala of an Item, as in "Adi (khanda nadai)", and the Layavinyasam.
_Avoid_: gati

### Ragas

**Raga**:
The melodic framework an Item is sung in. Most Items have one Raga. A ragamalika or an RTP can have several, in order.
_Avoid_: ragam (in writing), scale, mode

**Alias**:
Another spelling of the same Raga's name, such as Purvikalyani for Poorvikalyani. Aliases always collapse to one Raga.
_Avoid_: variant, synonym, linked raga

**Linked ragas**:
Two or more distinct Raga names the rasika has ruled are related, such as Pantuvarali and Kamavardhini. They are never merged and never treated as unrelated. The Wrapped counts them together, while each Item keeps its own name.
_Avoid_: name-pair (the logger project's term), sibling raga, same raga

### Doubt

**Unknown**:
A value the rasika doesn't know, entered as "?". The Wrapped leaves it out of every count of names.
_Avoid_: blank, missing, n/a

**Not applicable**:
A Detail that has no value for this Item, such as the tala of a viruttam. It counts nowhere and is never Unknown.
_Avoid_: "-", "?", none

**Guess**:
A value the rasika marked as not sure, such as "Vararaga (?)". It counts as that value in the Wrapped and stays marked until confirmed.
_Avoid_: tentative, probable, hedge

**Unresolved**:
A value the rasika typed that is not yet matched to the catalog. It counts under the text as typed until it is matched.
_Avoid_: unmatched, unknown, free text

**Override**:
An Item's value that differs from what its Composition's catalog entry says, such as a kriti sung in another Raga. The Override is what counts.
_Avoid_: correction, edit, deviation

### People

**Artist**:
A person who performs or presents at Events, the same person across the whole season.
_Avoid_: performer, musician, presenter (as a kind of person)

**Role**:
What an Artist does at one Event: vocal, vocal support, violin, viola, veena, chitravina, madhuraveena, flute, nagaswaram, saxophone, clarinet, mandolin, guitar, keyboard, piano, sitar, sarod, santoor, jalatarangam, harmonium, mridangam, thavil, tabla, kanjira, ghatam, morsing, konnakol, dancer, nattuvangam, or presenter. Every instrument has its own Role: nobody is put under "other", which is kept only on rows stored before 2026-11-19. It may be left blank when unknown. A Role says what someone did, not how important they were: no Role ranks above another.
_Avoid_: instrument, slot, lead, main artist, accompanist

**Appearance**:
One Artist in one Role at one Event, with the Colour they wore. The same Artist has a new Appearance at every Event. An Event's Appearances are listed by Role, as in a printed kutcheri listing (dancer, nattuvangam, vocal, vocal support, veena, chitravina, madhuraveena, flute, nagaswaram, saxophone, clarinet, mandolin, guitar, keyboard, piano, sitar, sarod, santoor, jalatarangam, harmonium, violin, viola, mridangam, thavil, tabla, ghatam, kanjira, morsing, konnakol, other, presenter, then no Role), and in the order added within a Role. The Event is known by its vocal or lead melody Artists (veena, chitravina, madhuraveena, flute, nagaswaram, saxophone, clarinet, mandolin, guitar, keyboard, piano, sitar, sarod, santoor, jalatarangam) (a Lecdem or a Harikatha by its presenters, a Dance by its dancers); a Concert with none of those by all its violinists, as equals; or else by the first Artist listed, with a Group shown by its name. An Artist billed as support (a support violinist, "Violin with support", or a vocal support singer) never names the Event but stays on Stage in their own Role. The listing orders what is shown; no Role ranks above another.
_Avoid_: performance, booking, credit

**Group**:
Artists billed together under one name, such as the Malladi Brothers. The name is shown in place of theirs; each member is still their own Artist, with their own Appearance, and counts on their own in the Wrapped.
_Avoid_: band, ensemble, duo

**Colour**:
What an Artist wore at one Appearance: a primary colour from a fixed palette, plus an optional second colour for a two-tone outfit.
_Avoid_: outfit, attire, dress

**Composer**:
The person the catalog credits with a Composition. For an RTP, it is whoever wrote the pallavi, often the performer, when the rasika knows. A Composer can also be an Artist, as when a performer sings their own Composition, but the two are different terms.
_Avoid_: vaggeyakara (in writing), author, pallavi author

### Subjects

**Subject**:
What a Composition is about as the catalog records it, often a specific deity or shrine, such as Kamakshi or Nataraja.
_Avoid_: theme, deity

**Topic**:
A broad grouping of Subjects used by the Wrapped, such as Devi for Kamakshi or Shiva for Nataraja.
_Avoid_: category, theme

### The Wrapped

**Season**:
The yearly Chennai music season around December, named by its years, such as 2026-27. It is a name, not a boundary: Events are never cut off by it. On screen the word names only the first tab, the hub that answers what can still be caught.
_Avoid_: Margazhi (a month within it), festival, year

**Wrapped**:
The statistics and Cards built from the Concerts, Dances and Harikathas heard within a Wrapped range. They open from the top of the Diary. On screen it is always Recap, never Wrapped; the code calls it `recap` too.
_Avoid_: summary, report, stats

**Concert summary**:
What one Event added to the season: its Items and Ragas counted, its first Ragas and new Composers. It shows once, as a modal, the next time the app opens after the Event ends. An Event ends on its own, by its time and the rasika's logging, so nothing finishes it by hand.
_Avoid_: Done with this Concert, What it added, recap

**Wrapped range**:
The dates a Wrapped covers. The rasika chooses it when opening the Wrapped, starting from a suggested range that fits the Events they attended.
_Avoid_: season dates, period, window

**Card**:
One shareable image from the Wrapped, such as the colours card or the composer timeline.
_Avoid_: slide, story, tile, poster
