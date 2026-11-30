# Android: a real-phone checklist

The `android` Playwright project (`app/e2e/android.spec.ts`) runs the app as a Pixel 7 in
Chromium, with Android Chrome's user agent. It can't show what only a phone shows: Google's
sign-in, Chrome's install prompt, a real keyboard, the system back gesture, the navigation bar,
or Samsung Internet. Walk through this list on a real Android phone before a release that
touches the shell, sign-in or install, and after a Chrome or Samsung Internet update.

Use the staging site first, then carnatic.live. Note the phone, Android version and browser
version beside each run. Two phones cover most of our users: a Pixel or other stock-Android
phone with Chrome, and a Samsung with Samsung Internet.

## Before you start

- [ ] Settings › System › Navigation: note whether the phone uses gestures or the 3 buttons. Run
      the "Bottom bar" section in both modes.
- [ ] Start from a clean browser: no carnatic.live data (Chrome › Site settings › carnatic.live ›
      Clear and reset).

## Google sign-in

- [ ] In a Chrome tab, Welcome's "Continue with Google" opens Google's account chooser. It names
      carnatic.live, and no `supabase.co` address appears anywhere along the way.
- [ ] After you pick an account, you're signed in and back in the app, with no blank page and no
      tab left open.
- [ ] The same flow from the installed app: the chooser closes back into the app, not into a
      Chrome tab.
- [ ] Turn on airplane mode at Welcome: after about 8 s it says "No signal", with Try again and
      Start.
- [ ] Open the link from Instagram (or Facebook) on the phone, in that app's own browser. The
      strip and the sign-in screen both say to open the page in Chrome.

## Install to the home screen

- [ ] In a Chrome tab, the strip above the tabs reads "Install on this phone" with an Install
      button. It may take a visit or two before Chrome offers it.
- [ ] Install opens Chrome's own dialog. After installing, the icon is on the home screen, and
      the app opens from it full screen, with no address bar.
- [ ] The installed app shows no install strip.
- [ ] Settings shows storage as protected once the app is installed.
- [ ] Samsung Internet: note whether the strip shows. Samsung's own "+" in the address bar still
      installs the app.

## The keyboard over the song search

- [ ] Log a Concert › Add Item: the search box is focused and the keyboard rises. The box sits
      just above the keyboard, and the best match is whole above it.
- [ ] Type a few letters, then switch keyboards (Gboard, Samsung Keyboard) or show and hide the
      suggestion row: the box stays just above the keyboard.
- [ ] Open a Detail picker (Raga, Form): its search box also sits just above the keyboard.
- [ ] Hide the keyboard with the system's down arrow: nothing is left floating mid-screen, and
      the editor's foot is back at the bottom.

## The back gesture (and the back button)

- [ ] With a picker sheet open in the Item editor, back closes the sheet and stays in the
      editor.
- [ ] The next back leaves the editor for the Concert, and what was typed is kept.
- [ ] Tap Done, then back: it goes to where you opened the Concert from, not into the Item
      again.
- [ ] On a Concert, tap the top-left chevron, then back: you don't land on the Concert again.
- [ ] With the end-of-concert summary showing, back closes it.
- [ ] In the installed app on Season, back leaves the app; nothing is lost when you reopen it.

## The bottom bar

Run this once with gesture navigation and once with 3-button navigation.

- [ ] In a Chrome tab, the tabs' words sit clear above the gesture handle or the buttons, never
      under them.
- [ ] Scroll What's on down and up: as Chrome's toolbar hides and shows, the bar moves smoothly,
      and no page rows show under or below it.
- [ ] In the installed app, the same holds, with the bar's colour reaching the screen's bottom
      edge.
- [ ] Turn the phone sideways: the bar stays at the bottom and nothing is cut off.

## Samsung Internet

- [ ] Do all of the above once in Samsung Internet, its latest version.
- [ ] Turn on Samsung Internet's dark mode (Menu › Dark mode): the app looks as it does in
      Chrome. It shouldn't be inverted or washed grey, and Google's button shouldn't sit in a
      white box.
- [ ] Do the same with the app's light theme (Settings › Theme › Light).
- [ ] Move Samsung's address bar to the bottom (Menu › Settings › Layout and menus): the tabs
      sit above it, with nothing covered.

## Text size

- [ ] Set the phone's font size to the largest (Settings › Display › Font size), then use
      Chrome's own zoom (Menu › Settings › Accessibility › Page zoom, 150%). No screen scrolls
      sideways, the tabs' words fit, and the install strip's Install button is whole.
- [ ] At that size, the Item editor's chips scroll sideways in their row, and the results keep
      their room above the keyboard.

## Export

- [ ] Settings › Export: Chrome downloads `carnatic-live-<day>.json`, and shows it in its
      downloads. Chrome can't share a `.json` file, so no share sheet opens.
- [ ] In the installed app, the same, and the file opens from Files › Downloads.
