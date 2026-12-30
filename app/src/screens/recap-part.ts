// Recap's own code, in the second download (precache-phases.ts): fetched when the Diary first
// shows its open card, so the page opens at once, and kept on the phone for offline.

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
