// Android's back (the gesture, or the back button) and the app's own ways back. On Android the
// rasika expects back to close what is open over the page, a sheet or a dialog, and only then to
// leave the page; and to go back through the pages they came by, not round again. Only Android
// is changed: an iPhone has no system back, and its browser tab's swipe goes back through the
// history as it always did.
//
// - A sheet or dialog open on Android holds a CloseWatcher (Chrome 120 on, Samsung Internet on
//   the same engine), which the back gesture closes in place of going back a page. Where there
//   is none, back leaves the page as before, and nothing is lost: a sheet's picks save at once.
// - The back chevron and the Item editor's Done went to their page as a new history entry, so
//   back from there came back to the page just left (Done, then back, opened the Item again).
//   On Android, when the page they go to is the history entry under this one, they go back to
//   it instead. The entries are mirrored here from the app's own moves (wouter's pushState and
//   replaceState events) and the browser's (popstate); after a reload nothing is known under
//   the page, and the link goes forward as before.

import { useEffect, useRef } from 'react';

/** Set in index.html before anything draws, from the browser's user agent. */
export const onAndroid = (): boolean =>
  typeof document !== 'undefined' && document.documentElement.hasAttribute('data-android');

const where = () => location.pathname + location.search;

let entries: string[] = [];
let index = 0;
/** A back asked for and not yet arrived: a second tap waits for it rather than going two. */
let goingBack = false;
let watching = false;

/** Mirror the history from now on (main.tsx, before the first render). */
export function watchHistory(): void {
  if (watching) return;
  watching = true;
  entries = [where()];
  index = 0;
  addEventListener('pushState', () => {
    entries = [...entries.slice(0, index + 1), where()];
    index = entries.length - 1;
  });
  addEventListener('replaceState', () => {
    entries[index] = where();
  });
  addEventListener('popstate', () => {
    goingBack = false;
    const now = where();
    // The gesture goes back one; a browser's Forward, one on. Anything else starts over, and so
    // does a page both before and after this one, where which way it went can't be told.
    const backOne = index > 0 && entries[index - 1] === now;
    const onOne = entries[index + 1] === now;
    if (backOne && !onOne) index -= 1;
    else if (onOne && !backOne) index += 1;
    else {
      entries = [now];
      index = 0;
    }
  });
}

/**
 * On Android, go back to `href` if it is the entry under this one; true when that was done (or
 * is under way), so the link goes nowhere itself.
 */
export function backTo(href: string): boolean {
  if (!onAndroid() || !watching) return false;
  if (goingBack) return true;
  if (index === 0 || entries[index - 1] !== href) return false;
  goingBack = true;
  // A back that never arrives (the page unloading, say) doesn't hold the next tap.
  setTimeout(() => (goingBack = false), 1_000);
  history.back();
  return true;
}

/** Chrome's CloseWatcher, which no TypeScript lib describes yet. */
interface CloseWatcherLike {
  onclose: (() => void) | null;
  destroy(): void;
}
type CloseWatcherClass = new () => CloseWatcherLike;

/** While `open` on Android, back closes it (`close`) instead of leaving the page. */
export function useCloseOnBack(open: boolean, close: () => void): void {
  const latest = useRef(close);
  useEffect(() => {
    latest.current = close;
  });
  useEffect(() => {
    const Watcher = (globalThis as { CloseWatcher?: CloseWatcherClass }).CloseWatcher;
    if (!open || !onAndroid() || !Watcher) return;
    let watcher: CloseWatcherLike;
    try {
      watcher = new Watcher();
    } catch {
      // A browser that refuses one: back leaves the page, as it did.
      return;
    }
    watcher.onclose = () => latest.current();
    return () => {
      watcher.onclose = null;
      watcher.destroy();
    };
  }, [open]);
}
