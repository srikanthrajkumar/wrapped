---
status: accepted
---

# Recap's cards are drawn with Canvas 2D

Recap's eight cards (User Story 5) are drawn by our own code on the browser's canvas, at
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
  16 KB, and 69 KB of Tamil and Devanagari letters.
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

  The page draws a card only as it comes near the screen, so all eight are never waited for.
  In the app itself, opened from the Diary, the first card shows after 0.1 s, or 0.3 s at 4 times
  slower. Share on it is ready after 0.2 to 0.4 s, or 1.7 to 2.9 s: Chromium makes the PNG in its
  idle moments. If that proves slow on the Redmi Note 5, the PNG can be made in a worker.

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
- **Memory:** an open canvas holds about 8 MB. Each is let go once its picture is made.
- **Changing our mind is cheap.** A card is a function of the season's figures; another renderer
  would replace `app/src/recap/cards/` and leave the counting and the page alone.

## Not known yet

It has not been seen on a real phone. The speeds are a slowed server's, and the iPhone 16 and
the Redmi Note 5 have to be tried before release.
