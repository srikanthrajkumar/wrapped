---
status: accepted
---

# Recap's cards are drawn with Canvas 2D

Recap's cards (User Story 5) are drawn by our own code on the browser's canvas, at
1080 by 1920, and turned into a PNG by the browser. No drawing library is added. This settles the
choice research.md left open under "Share-card rendering" (T088). Decided by the Maintainer on
26 Dec 2026.

## Why

- **The approved drawings are canvas code already.** The cards the Maintainer approved on
  25 Dec 2026 were made with it: woven cloth drawn thread by thread, digits cut out of cloth, text
  fitted to its row. The app's code draws the same pixels: of 32 invented seasons and hard cases,
  31 matched the approved code exactly, and one differs on purpose (a composer with no dates is
  kept).
- **Nothing to download but our own code.** The libraries are WebAssembly of 1.5 MB (Satori with
  resvg) and 1.7 MB (Takumi), of the 3 MB the second download may use. Recap's whole part is
  21 KB, and 69 KB of Tamil and Devanagari letters.
- **One drawing.** The page shows the very picture that is shared. A library takes HTML-like
  markup, but only some of CSS, so the page and the picture would be two renderings to keep alike.
- **The weave doesn't fit a library.** They lay out boxes and text; thousands of threads would go in
  as a picture, drawn on a canvas anyway.
- **It is fast enough.** Measured in the production build with an invented season of 38 concerts,
  in Chromium on a server (not a phone):

  | | Full speed | 4 times slower | 6 times slower |
  | --- | --- | --- | --- |
  | First card drawn | 69 ms | 308 ms | 448 ms |
  | All eight drawn | 291 ms | 1.3 s | 2.1 s |
  | One card's PNG | 48 to 68 ms | 227 to 319 ms | 356 to 489 ms |

  They are made one at a time as Recap opens, the nearest to the top first, so none is waited for
  but the first (2026-12-30).
  In the app itself, opened from the Diary at 4 times slower, the first card shows after 0.7 s and
  Share on it is ready after 0.9 to 1.1 s. The two behind it are ready by 1.7 s and the next by
  2.9 s; the rest come as the pile is swiped ("Kept apart from the app"). No tap or swipe waited to
  see a card, a swipe every 350 ms included; with those, Share waited up to half a second on 3 of
  56 cards (2026-12-30).

## Considered options

- **Satori and resvg-wasm.** Text laid out by CSS rules, but resvg-wasm has had no release since
  March 2024, and it reads no canvas-drawn weave except as an image.
- **Takumi.** One file, quick, and maintained; the largest download of the three.

## Consequences

- **Layout is written by hand:** sizes, wrapping and fitting are ours (`app/src/recap/cloth.ts`,
  `cards/`). A new card costs more than one written in markup would.
- **Fonts must be loaded before drawing.** A canvas doesn't wait for one and never corrects itself,
  so `picture.ts` loads what the words need first. Scripts other than Latin, Tamil and Devanagari
  are drawn in the phone's own fonts and can look different from phone to phone.
- **Text in a picture can't be read out,** so each card also says its lines, and the page holds
  them as text.
- **Memory:** an open canvas holds about 8 MB. Each is let go once its picture is made, and at most
  three are held at once.
- **The PNGs are made in a worker** (2026-12-30), since Chromium makes a canvas's in the page's idle
  time and put one off for up to seven seconds after a tap. A phone without a worker canvas (before
  iOS 16.4) makes them on the page.
- **Changing our mind is cheap.** A card is a function of the season's figures; another renderer
  would replace `app/src/recap/cards/` and leave the counting and the page alone.

## Kept apart from the app

Recap is opened a few times a season and logging every evening, so Recap may cost logging nothing
(the Maintainer, 2026-12-30).

- **Its own file, in the second download.** The app's first download holds only the Diary's card and
  the page's frame, with two small files of `app/src/recap/` they need: `kinds.ts` and `range.ts`.
  `recapApartPlugin` in `app/vite.config.ts` fails the build if anything else of Recap's gets in.
- **Fetched when nothing else is happening.** With the Diary open, Recap's code is fetched once the
  page is idle, or at once when its card is touched or reached by keyboard.
- **Its own error boundary.** If Recap breaks, its page says so with Try again, and the rest of the
  app stays as it is. A lost store is still handled by the app's own rescue.
- **Nothing left behind.** On leaving, the worker, the canvases, the cloth and the pictures all go.
- **Less asked of a slow phone.** The time the first card takes to draw decides, before anything
  shows, since no browser reliably tells how fast a phone is. Over 150 ms, the first card fades in with no
  cloth to open, and only the top card and the three under it are made ahead, the rest as they come
  near. The cards, the swipe, the tilt and the shadows are the same for everyone. The verdict holds
  until the app is loaded again. In slowed Chromium the first card takes 63 ms at full speed, 109 ms
  at half, where the cloth opens smoothly, and 204 ms at a quarter, where it stumbles. A Redmi
  Note 5 is to settle the number.

- **What it costs the everyday screens.** Against the build before Recap, with thirty concerts logged,
  in Chromium on a server: the Diary opened cold came out 0.01 to 0.02 s slower at full speed and
  0.05 to 0.09 s at 4 times slower, with a wide spread, which the Maintainer accepted. With the two
  builds' places and profiles swapped the gap was 0.003 s, and two copies of one build differed by
  0.03 s, so most or all of it is the measuring. The log screen showed no difference. Season opened
  cold came out 0.04 s slower at full speed, with a spread as wide as that, and no slower at 4 times
  slower. The first download grew by 2.5 KB, to 841 KB.

## Not known yet

It has not been seen on a real phone. The speeds are a slowed server's, and the iPhone 16 and
the Redmi Note 5 have to be tried before release.
