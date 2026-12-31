// Every system message on the logging screens, copied verbatim from the Messages table in
// DESIGN.md (design D28). This file is their only home in code: screens import from here, and
// tests/screens/messages.test.ts checks that each row of the table appears.

export const MESSAGES = {
  welcome: {
    // The Maintainer, 2026-11-25.
    title: 'carnatic.live',
    sentence: 'Log your sabha hopping and get your Margazhi recapped.',
    action: 'Continue with Google',
    // Under Google's button: what signing in is for.
    reassure: 'Signing in keeps your diary backed up.',
    // The link to the public policy at /privacy, under it (Google's brand verification).
    privacy: 'Privacy policy',
  },
  signIn: {
    cancelled: 'Sign-in was cancelled. You need to sign in once before logging.',
    noSignal: 'No signal. Sign-in needs a connection, once, on this phone.',
    googleError: "Google couldn't sign you in just now.",
  },
  // The Maintainer's words, 2026-11-25.
  consent1: {
    question: "Help us keep the app's lists complete?",
    reason:
      'If you type in an artist, sabha, or concert we missed, we only see the name and how many people added it. We never see who you are or what you logged, and you can change this anytime in Settings.',
  },
  consent2: {
    question: 'Count your concerts in the December season totals?',
    reason:
      "We sometimes share anonymous totals across the whole season, like the most-heard ragas, to test the season's burning theories with data. You can change this anytime in Settings.",
  },
  gettingReady: {
    downloading: 'Getting ready to log offline…',
    done: 'Ready to log offline.',
    stopped: 'The download stopped. Logging needs it once, with a connection.',
    unavailable:
      "Offline logging isn't available in this browser. You can still log while you have signal.",
  },
  /** Kept for sync (Phase 7): until then home shows no status line (decided 2026-11-03). */
  homeStatus: {
    changesWaiting: (count: number) =>
      `Saved on this phone · ${count} ${count === 1 ? 'change' : 'changes'} not yet backed up`,
    allSynced: 'All backed up',
  },
  /**
   * The Diary's Recap card, its sheet before Recap opens (the Maintainer, 2026-11-27), and the
   * Recap page. Never "Wrapped" on screen; the public name is carnatic.live.
   */
  recap: {
    title: 'Recap',
    opensAfter: 'Opens after five concerts',
    sheet: {
      title: 'Opens after five concerts',
      lede: 'Recap will tell your season back to you, from your own diary:',
      lines: [
        'The ragas, composers and artists you heard most',
        'Your listening age',
        'Cards to share',
      ],
    },
    /** The card's second line once Recap is open, and the first card's totals. */
    total: (count: number, word: string) => (count === 1 ? word : `${word}s`),
    place: (at: number, of: number) => `${at} of ${of}`,
    /** The arrows beside Share, for a screen reader. */
    previousCard: 'Previous card',
    nextCard: 'Next card',
    share: 'Share',
    thisSeason: 'This season',
    chooseDates: 'Choose dates',
    from: 'From',
    to: 'To',
    noEvents: 'No events in these dates',
    /** Recap's part of the app hasn't reached this phone yet. */
    notHere: "Recap hasn't downloaded yet. Connect to the internet and try again.",
    /** Recap itself broke; the rest of the app goes on (the Maintainer, 2026-12-30). */
    broke: "Recap couldn't open.",
    tryAgain: 'Try again',
    /** On a card the phone couldn't draw, "Try again" in Share's place (the Maintainer, 2026-12-30). */
    notDrawn: "Couldn't draw this card",
  },
  /** The tab bar (the Maintainer, 2026-11-11). */
  tabs: { season: 'Season', shortlist: 'Shortlist', diary: 'Diary', settings: 'Settings' },
  /**
   * The Season spine's words (docs/designs/season-spine.md). Placeholders: the Maintainer has
   * approved none of them yet, bar the tabs' names and "Shortlist" / "Shortlisted".
   */
  spine: {
    whatsOn: "What's on",
    /** The hub's +, and What's on's mark beside its search (the Maintainer, 2026-12-03). */
    logConcert: 'Log a Concert',
    /** The hero's choice between Shortlisted concerts in one slot. */
    pick: (slot: string) => `Pick your ${slot}`,
    /** A concert inside the hour, on a row, the hero and the Shortlist's line. */
    inMinutes: (minutes: number) => `in ${minutes} min`,
    inCount: (count: number, minutes: number) => `${count} in ${minutes} min`,
    onNow: 'On now',
    /** A concert under way an hour after its start (the Maintainer, 2026-11-25). */
    startedAt: (time: string) => `Started at ${time}`,
    /** The "+N" after a row's or the hero's presenters, as it is spoken (ADR 0013). */
    andMore: (count: number) => `and ${count} more`,
    /** A cancelled concert's row, in its time's place (the row spec, 2026-11-16). */
    cancelled: 'Cancelled',
    shortlist: 'Shortlist',
    shortlisted: 'Shortlisted',
    /** The listing sheet's second button, and for a concert whose time has passed. */
    here: "I'm here",
    wasThere: 'I was there',
    /** The hub's Shortlist line. */
    nothingYet: 'Nothing yet',
    at: (count: number, time: string) => `${count} at ${time}`,
    onDay: (count: number, day: string) => `${count} on ${day}`,
    onNowCount: (count: number) => `${count} on now`,
    /** Tomorrow, as the hub names it everywhere (the hub spec's decision 2). */
    tomorrowCount: (count: number) => `${count} tomorrow`,
    /** The last row of the hub's Today, into What's on (the Maintainer, 2026-12-03). */
    seeAll: (count: number, when: string) =>
      count === 1 ? `See the 1 ${when}` : `See all ${count} ${when}`,
    seeAllWhen: { today: 'left today', tomorrow: 'tomorrow', on: (day: string) => `on ${day}` },
    /** Earlier today, folded to one line on What's on. */
    earlier: 'Earlier today',
    /**
     * "Did you attend?" (docs/design/did-you-go.md, decision 5, the Maintainer, 2026-12-18): no
     * rasika-facing word says "go".
     */
    lapse: {
      question: 'Did you attend?',
      /** The tick's name, heard by screen readers. */
      attendedSpoken: (name: string) => `I attended ${name}`,
      /** The answer under the rows, by how many are still on the card. */
      notAttended: (count: number) =>
        count === 1 ? "I didn't attend" : count === 2 ? 'Neither' : 'None of these',
      /** The bar after "Neither": "Missed · 2 concerts". */
      concerts: (count: number) => `${count} concerts`,
      /** On the concert's page, after the tick. */
      heard: 'Heard · in your Diary',
      firstSong: 'Add the first song',
    },
    empty: {
      today: {
        title: 'Nothing more today',
      },
      /** Nothing ahead but the hero's own concert (the hub spec's decision 1). */
      nothingElse: { title: 'Nothing else ahead' },
      season: { title: 'Nothing listed yet', line: 'Concerts show here once the Schedule is out.' },
      shortlist: {
        title: 'Nothing shortlisted',
        line: "Shortlist a concert from What's on to keep it here.",
      },
      diary: { title: 'Nothing heard yet', line: 'Every concert you log is kept here.' },
      items: { title: 'No Items yet', line: 'Add each piece as it is sung.' },
      search: { title: 'Nothing here matches' },
      /** From today, under a filter that matches nothing ahead (What's on decision 3). */
      searchAhead: { title: 'Nothing ahead matches' },
    },
    tomorrow: 'Tomorrow',
    settingsToFix: 'Settings, something to fix',
  },
  /** Season's hero, strip of days and filter (the Maintainer, 2026-11-09; DESIGN.md "Season"). */
  season: {
    /** The hero's word for the rasika's concert: on now, or their next Planned one. */
    now: 'Now',
    next: 'Next',
    /** The strip of days, and its first two stops. */
    days: 'Days',
    pastLabel: 'Past',
    today: 'Today',
    /** The days gone, as a region, when the strip's Past shows them. */
    past: 'Past',
    /** The list with nothing in it, spoken by its quiet calendar mark. */
    empty: { ahead: 'Nothing ahead', past: 'Nothing yet' },
    /** The strip's calendar, and its month sheet's arrows. */
    calendar: 'Pick a day',
    previousMonth: 'Previous month',
    nextMonth: 'Next month',
    filterLabel: 'Find an Artist or Sabha',
    /** The search bar with a filter on, spoken with what is on. */
    filterOn: (what: string) => `Filter: ${what}`,
    filterPlaceholder: 'Artist or Sabha…',
    suggestions: 'Suggestions, best match last',
    /** The names picked, pinned at the top of the search. */
    picked: 'Picked',
    remove: (name: string) => `Remove ${name}`,
    /** What a suggestion is, under its name. */
    nameKind: { artist: 'Artist', group: 'Group', sabha: 'Sabha' },
    /** Over the names heard most, before typing (docs/design/search.md, decision 2). */
    oftenHeard: 'Often heard',
    noMatch: 'Nothing here matches.',
    clear: 'Clear filters',
    /** An empty list from today, when the days gone hold something (What's on decision 3). */
    showPast: 'Show Past',
    /** Over a What's on search that finds nothing (E2, docs/design/log-entry.md). */
    notListedStart: 'Not listed? Start a Concert',
  },
  /** A blank Concert offering the listings near its time (G, docs/design/log-entry.md). */
  offer: {
    title: 'Is it one of these?',
    /** Only when the Concert's time isn't now: the rows are near it, not near the clock. */
    near: (time: string) => `Near ${time}`,
  },
  /** Home, while the app isn't ready for offline; Settings shows it always. */
  offline: {
    ready: 'Ready offline',
    gettingReady: 'Getting ready for offline…',
  },
  /** Settings: whether the browser has promised to keep the phone's storage. */
  storage: {
    protected: 'Storage protected',
    notProtected: 'Storage not protected',
    /**
     * Under "Storage not protected", what helps (the Maintainer, 2026-12-17). On iPhone the line
     * shows the install strip's words and marks, read as its name; on Android, its words.
     */
    openInChrome: 'Open this page in Chrome',
    signIn: 'Sign in to back up your season',
  },
  /** Settings' Export row: the day of the last Export, as "2 Nov". */
  lastExport: (day: string) => `Last: ${day}`,
  neverExported: '—',
  /** Settings' version lines, each label before its version: "App 0.1.0". */
  versions: { app: 'App', catalog: 'Catalog' },
  /**
   * Settings' "Send feedback" row (2026-11-28): a mailto: link to the project's inbox. The mail
   * starts with blank lines to write in, then this footer: the version and the kind of phone and
   * browser, nothing else.
   */
  feedback: {
    title: 'Send feedback',
    address: 'info@carnatic.live',
    subject: 'carnatic.live feedback',
    footer: (version: string, device: string) => ['—', `carnatic.live ${version}`, device],
    installed: 'installed',
    inBrowser: 'browser tab',
  },
  /** The install row, on a phone with the app open in a browser tab (eng review D15). */
  install: {
    iPhone: 'Add to Home Screen:',
    android: 'Install on this phone',
    name: 'Install the app so your season stays on this phone. Tap Share, then Add to Home Screen.',
    /** Android's Install button: the name without Safari's steps. */
    why: 'Install the app so your season stays on this phone.',
    action: 'Install',
    /**
     * Android, inside another app's own browser (Instagram, Facebook): Google won't sign in
     * there, and what is logged stays in that app, apart from the phone's browser. Drafted
     * 2026-11-30 for the Maintainer to edit.
     */
    inApp:
      'This page is open inside another app. Open it in Chrome to sign in and keep your season.',
  },
  sessionEnded: 'Sign in again to keep backing up. Logging still works.',
  anotherPhone: 'Your season is now being logged on another phone. Changes here are kept.',
  /**
   * Sign-in, sync and account words the Messages table doesn't have yet (T081-T083), drafted
   * 2026-11-24 for the Maintainer to edit; they join the table once approved. "Update the app to
   * keep syncing" and "Make this the writing device again" are the spec's own (T078, FR-022).
   */
  account: {
    /** A sign-in refused because this phone holds another account's season (FR-021). */
    otherAccount: "This phone holds another account's season. Sign in with that account.",
    /** A sign-in refused because the last account's consent change couldn't be sent yet. */
    consentWaiting:
      'Still saving the privacy choice from your previous Google account. Please sign in with that account first so it can finish.',
    /** Settings' row to the page with both consent questions (FR-042, FR-049). */
    privacy: 'Privacy',
    updateRequired: 'Update the app to keep syncing.',
    writeHere: 'Make this the writing device again',
    notSignedIn: 'Not signed in',
    signOutOthers: 'Sign out other devices',
    signedOutOthers: 'Other devices signed out.',
    signOutOthersFailed: "Other devices weren't signed out. Try again with signal.",
    /** Settings' one Account row, and the page it opens (2026-11-28). */
    title: 'Account',
    /**
     * The deletion contact, on the Account page (FR-046; India's DPDP Act wants a clear way to
     * ask): a mailto: row, its address on the line under it.
     */
    deleteTitle: 'Request account deletion',
    deleteLine: (contact: string) => `Email ${contact}`,
    deleteSubject: 'Delete my carnatic.live account',
    deleteBody: (who: string | null) =>
      who
        ? `Please delete my carnatic.live account, ${who}, and everything in it.`
        : 'Please delete my carnatic.live account and everything in it.',
  },
  /** The full sentences, for screen readers; the rows show the short labels below. */
  saveFailed: 'Not saved on this phone.',
  /** Failed saves with no field on screen to show them (a new Concert, a move, an Artist added). */
  notSavedCount: (count: number) =>
    `${count} ${count === 1 ? 'change' : 'changes'} not saved on this phone.`,
  moveFailed: 'Not moved on this phone.',
  deleteFailed: 'Not deleted on this phone.',
  repickFailed: 'Not changed on this phone.',
  exportFailed: "The Export couldn't be made on this phone.",
  /** The journal can't be written (storage full or blocked): values live only in memory. */
  journalBlocked:
    "This phone can't keep a copy of what you enter until it's saved. Export now to keep it.",
  /** After a rescue Export made while the store was still opening: the Export button's name. */
  exportStoreSlow:
    'This Export holds only the changes not saved. Your season was still opening; export again once it opens.',
  /** After a rescue Export from a store that couldn't be read: the Export button's name. */
  exportStoreUnreadable:
    "This Export holds only the changes not saved. The stored season couldn't be read; it's still on this phone.",
  /** The short labels of the icon-led rows (decided by the Maintainer 2026-11-02). */
  short: {
    notSaved: 'Not saved',
    notMoved: 'Not moved',
    notDeleted: 'Not deleted',
    notKept: 'Not kept on this phone',
    notChanged: 'Not changed',
    exportFailed: 'Export failed',
    count: (count: number) => `${count} not saved`,
    more: (count: number) => `${count} more`,
    stillOpening: 'Still opening your season…',
    exported: 'Exported',
    concert: 'Concert',
  },
  /** Clear asks first: only an Export the rasika confirms is saved is cleared. */
  clearConfirm: {
    question: 'Is the Export saved where you can find it?',
    detail: (count: number) =>
      `Clearing removes ${count} ${count === 1 ? 'change' : 'changes'} from this phone.`,
    yes: 'Yes, clear',
    no: 'Not yet',
  },
  /** The screen shown when the phone's database won't open. */
  rescue: {
    title: "Can't open your season",
  },
  /** The screen shown when a newer version of the app has the store, from another tab. */
  replaced: {
    title: 'A newer version is open in another tab',
  },
  /** Asked before a reload (Reload, Try again, Update) would lose values only memory holds. */
  reloadLoses: "Reloading loses what isn't kept. Export it first.",
  newCatalog: 'An updated song catalog is ready.',
  /** Not in the table: the app update without a new catalog (T028's wording, kept). */
  appUpdate: 'A new version is ready.',
  search: {
    /**
     * In the best match's place, the same in every search (docs/design/search.md), naming the
     * filter when one is on: "Nothing in Kalyani matches “zzqx”"
     * (docs/design/item-search-filter.md).
     */
    nothingMatches: (typed: string, within?: string) =>
      within ? `Nothing ${within} matches “${typed}”` : `Nothing matches “${typed}”`,
    /** The box's clear mark. */
    clear: 'Clear search',
    noCatalog:
      'Catalog not on this phone yet. What you type is kept and can be matched later in Tidy.',
    /** Spoken once typing pauses. */
    results: (count: number, within?: string) =>
      count === 0
        ? within
          ? `No matches ${within}`
          : 'No matches'
        : `${count} ${count === 1 ? 'result' : 'results'}`,
  },
  /** Item search, narrowed by a Raga and a Composer (docs/design/item-search-filter.md). */
  itemSearch: {
    label: 'Search songs, Ragas and Composers',
    placeholder: 'Song, Raga or Composer…',
    /** "Song in Kalyani…", "Song by Tyagaraja…", "Song in Kalyani by Tyagaraja…". */
    narrowedPlaceholder: (within: string) => `Song ${within}…`,
    /** What the filter narrows to: "in Kalyani", "by Tyagaraja", "in Kalyani by Tyagaraja". */
    within: (raga: string | null, composer: string | null) =>
      [raga && `in ${raga}`, composer && `by ${composer}`].filter(Boolean).join(' '),
    resultsLabel: (within: string) => `Results ${within}, best match last`,
    filters: 'Filters',
    raga: 'Raga',
    composer: 'Composer',
    /** A pinned Raga or Composer, a toggle: "Kalyani, Raga, filter". */
    pin: (name: string, kind: string) => `${name}, ${kind}, filter`,
    ragaSaved: (raga: string) => `${raga} saved. Search its songs.`,
    ragaStillSaved: (raga: string) => `Filter off. ${raga} is still saved.`,
    filterOff: 'Filter off.',
    filterOn: (name: string) => `Filter on: ${name}.`,
  },
  undo: {
    itemDeleted: (number: number) => `Item ${number} deleted`,
    artistRemoved: 'Artist removed',
    concertDeleted: 'Concert deleted',
    /** After an answer to "Did you attend?": "Heard · Ranjani & Gayatri", "Missed · 2 concerts". */
    answered: (status: 'attended' | 'missed', label: string) =>
      `${status === 'attended' ? 'Heard' : 'Missed'} · ${label}`,
    /** What a screen reader hears after a delete. */
    spoken: (bar: string) => `${bar}. Undo available.`,
    /** What a failed Undo's bar names: the Item, Artist or Concert it would bring back. */
    subject: {
      item: (number: number) => `Item ${number}`,
      artist: 'Artist',
      concert: 'Concert',
    },
    /** The Undo itself could not be written: the bar stays, with Try again. */
    failedShort: (subject: string) => `Undo failed · ${subject}`,
    failed: (subject: string) => `Undo failed: ${subject}. Not saved on this phone.`,
    /** A rule refused the Undo, as "a Lecdem has at most 6 presenters". */
    refusedShort: (subject: string, rule: string) => `Undo failed · ${subject} · ${rule}`,
    refused: (subject: string, rule: string) => `Undo failed: ${subject}, ${rule}.`,
    /** The "+1" on the newest failed Undo bar, naming the others. */
    more: (count: number) => `+${count}`,
  },
  actions: {
    tryAgain: 'Try again',
    reload: 'Reload',
    reloadAnyway: 'Reload anyway',
    tryAgainAnyway: 'Try again anyway',
    updateAnyway: 'Update anyway',
    yes: 'Yes',
    no: 'No',
    start: 'Start',
    signIn: 'Sign in',
    details: 'Details',
    export: 'Export',
    update: 'Update',
    later: 'Later',
    undo: 'Undo',
    dismiss: 'Dismiss',
    clear: 'Clear',
  },
} as const;
