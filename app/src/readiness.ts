// "Ready to log offline" on first launch (eng review D4 and D8; design D10). Readiness is never
// trusted from a stored flag: the page asks the service worker, which checks its precache for
// every first-phase file of its build. While the worker installs it posts real progress, per
// file and as bytes arrive; 15 s with neither asks again, and an incomplete answer then means the
// download stopped. Try again asks the worker to fetch what its precache is missing, under the
// same 15 s rule, so a fetch that hangs comes back to Try again. Without a service worker there
// is no offline logging, and the rasika is told so and let in.
//
// A worker that answers with files missing while nothing installs has no download coming: a
// worker from an earlier visit whose files the phone evicted, or one whose newer build already
// waits. The same repair as Try again then starts at once, without waiting 15 s for progress
// that never comes (an iPhone opening the link from Instagram, 16 Dec). The 15 s clock runs only
// while the page is shown: a phone holding the page in the background holds the download too.
// Framework-free, with the worker injected, so tests/readiness.test.ts drives it.

import type { ReadyStatus } from './precache-phases';

export type Readiness =
  | { state: 'checking' }
  | { state: 'downloading'; cached: number; total: number }
  | { state: 'ready' }
  | { state: 'stopped' }
  /** No service worker in this browser (Firefox private mode): logging works, offline doesn't. */
  | { state: 'unavailable' };

export const STALL_MS = 15_000;

export interface ReadinessDeps {
  /** Ask the service worker for its status; null when there is no worker to ask yet. */
  ask(): Promise<ReadyStatus | null>;
  /** Keep the last answer, for display only (`db.meta` `readyToLog`). */
  remember(status: ReadyStatus | null): Promise<void>;
  /**
   * Start the download again after it stopped: the worker fetches the first-phase files missing
   * from its precache (an evicted file included), or installs again if there is no worker yet.
   */
  repair(): Promise<void>;
  /** Whether a worker is installing now, so its own download, with its progress, is coming. */
  installing(): Promise<boolean>;
}

const complete = (status: ReadyStatus | null): boolean =>
  status !== null && status.total > 0 && status.cached === status.total;

export class ReadinessTracker {
  private current: Readiness = { state: 'checking' };
  private timer: ReturnType<typeof setTimeout> | null = null;
  private listeners = new Set<() => void>();
  /** Bumped on each check, so a late answer to an earlier one is ignored. */
  private round = 0;
  /** The repair under way, from Try again or started by a check. */
  private repairing: Promise<void> | null = null;
  /** A check starts a repair only if none has run this launch; after that, Try again does. */
  private repaired = false;
  /** The page is in the background: the stall clock waits for it to be shown again. */
  private hidden = false;

  constructor(private deps: ReadinessDeps) {}

  get(): Readiness {
    return this.current;
  }

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => void this.listeners.delete(listener);
  };

  getSnapshot = (): Readiness => this.current;

  /** Ask once; until the answer is complete, wait for progress. */
  async start(): Promise<void> {
    await this.check({ stopIfIncomplete: false });
  }

  /** A first-phase file was cached by the installing worker. */
  progress(cached: number, total: number): void {
    if (this.current.state === 'ready' || this.current.state === 'unavailable') return;
    this.set({ state: 'downloading', cached, total });
    if (total > 0 && cached === total) {
      // Everything is in; confirm with the worker, which may still be activating.
      void this.check({ stopIfIncomplete: false });
    } else {
      this.arm();
    }
  }

  /** Bytes of a first-phase file arrived: one slow file is still a download, not a stall. */
  bytes(): void {
    if (this.current.state === 'downloading' || this.current.state === 'checking') this.arm();
  }

  /** The browser has no service worker, or refused to register one. */
  unavailable(): void {
    this.round += 1;
    this.disarm();
    this.set({ state: 'unavailable' });
  }

  /** A different worker took control (an update, or the first install finishing): ask it. */
  async workerChanged(): Promise<void> {
    await this.check({ stopIfIncomplete: false });
  }

  /** "Try again" after the download stopped: a repair with no progress for 15 s stops again. */
  async retry(): Promise<void> {
    this.set({ state: 'checking' });
    this.arm();
    await this.repair();
  }

  /** The page went to the background: no stall is counted while the phone holds it there. */
  hide(): void {
    this.hidden = true;
    this.disarm();
  }

  /** The page is shown again: the 15 s start over. */
  show(): void {
    this.hidden = false;
    if (this.current.state === 'downloading' || this.current.state === 'checking') this.arm();
  }

  /** One repair at a time: Try again during one started by a check waits for that one. */
  private async repair(): Promise<void> {
    this.repaired = true;
    this.repairing ??= this.deps
      .repair()
      .catch(() => undefined)
      .finally(() => {
        this.repairing = null;
      });
    await this.repairing;
    // A repair that finished after the stall stopped it still turns "stopped" into ready.
    await this.check({ stopIfIncomplete: this.current.state === 'stopped' });
  }

  /**
   * Files missing and no download coming: a worker answered, so it is not the first install, and
   * none installs. Repair now, as Try again would, rather than wait out the 15 s.
   */
  private async repairIfNothingComes(status: ReadyStatus | null, round: number): Promise<void> {
    if (status === null || this.repaired) return;
    if (await this.deps.installing().catch(() => false)) return;
    if (round !== this.round || this.repaired) return;
    await this.repair();
  }

  private async check({ stopIfIncomplete }: { stopIfIncomplete: boolean }): Promise<void> {
    if (this.current.state === 'unavailable') return;
    const round = ++this.round;
    this.disarm();
    const status = await this.deps.ask().catch(() => null);
    if (round !== this.round) return;
    await this.deps.remember(status).catch(() => undefined);
    if (round !== this.round) return;
    if (complete(status)) {
      this.set({ state: 'ready' });
    } else if (stopIfIncomplete) {
      this.set({ state: 'stopped' });
    } else {
      const was: Readiness = this.current;
      const before = was.state === 'downloading' ? was : { cached: 0, total: 0 };
      this.set({
        state: 'downloading',
        cached: status?.cached ?? before.cached,
        total: status?.total ?? before.total,
      });
      this.arm();
      void this.repairIfNothingComes(status, round);
    }
  }

  /** No progress and no bytes for STALL_MS: ask again, and stop if still incomplete. */
  private arm() {
    this.disarm();
    if (this.hidden) return;
    this.timer = setTimeout(() => {
      this.timer = null;
      void this.check({ stopIfIncomplete: true });
    }, STALL_MS);
  }

  private disarm() {
    if (this.timer !== null) clearTimeout(this.timer);
    this.timer = null;
  }

  private set(next: Readiness) {
    this.current = next;
    this.listeners.forEach((listener) => listener());
  }
}
