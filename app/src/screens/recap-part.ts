// Recap's own code, in the second download (precache-phases.ts): read ahead once the Diary is up and
// the phone has nothing else to do, so the page opens at once, and kept on the phone for offline.
// Nothing else of Recap is in the first download but the few files vite.config.ts names.

type Part = typeof import('../recap/phase2-recap');

let loading: Promise<Part> | null = null;

export function loadRecap(): Promise<Part> {
  loading ??= import('../recap/phase2-recap').catch((error: unknown) => {
    // Asked again next time.
    loading = null;
    throw error;
  });
  return loading;
}

/** Read it ahead when the page is next idle, never in the way of what shows. Returns its undoing. */
export function loadRecapWhenIdle(): () => void {
  const load = () => void loadRecap().catch(() => undefined);
  // Safari has no idle callback.
  if (!('requestIdleCallback' in window)) {
    const timer = setTimeout(load, 1500);
    return () => clearTimeout(timer);
  }
  const idle = requestIdleCallback(load);
  return () => cancelIdleCallback(idle);
}
