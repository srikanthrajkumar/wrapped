// What Settings' Storage row tells a rasika whose storage the browser hasn't promised to keep
// (FR-023; the Maintainer, 2026-12-17). An iPhone refuses the promise to a browser tab and gives
// it mainly to a Home Screen app, so nearly every iPhone in a tab sees this row: it is drawn
// calm, as any other row, and says what helps. That is the install strip's step where there is
// one, and signing in where the build has a server and nobody is signed in, so the season is
// backed up. Otherwise there is nothing to do: an installed app still refused, a desktop,
// Android before Chrome offers to install. A signed-in season's backup shows on the row below.

import type { InstallState } from '../install';

/** The install strip's step: Safari's, Chrome's Install, or "open it in Chrome"; or none. */
export type StorageRoute = 'ios' | 'android' | 'inApp' | null;

export interface StorageAdvice {
  route: StorageRoute;
  /** Sign in, so the season is backed up. */
  signIn: boolean;
}

export function storageAdvice({
  install,
  hasServer,
  signedIn,
}: {
  install: InstallState;
  /** The build has a server to back up to. */
  hasServer: boolean;
  /** Someone is signed in and the session hasn't ended. */
  signedIn: boolean;
}): StorageAdvice {
  return { route: routeOf(install), signIn: hasServer && !signedIn };
}

/** The same step the install strip shows, so the row and the strip never disagree. */
function routeOf({ way, canPrompt, inApp }: InstallState): StorageRoute {
  if (way === 'ios') return 'ios';
  if (way === 'android' && inApp) return 'inApp';
  if (way === 'android' && canPrompt) return 'android';
  return null;
}
