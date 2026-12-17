// Settings' Storage row, not protected (FR-023; the Maintainer, 2026-12-17): it says what helps,
// the install strip's step and signing in, in each state the Maintainer approved.

import { describe, expect, it } from 'vitest';
import type { InstallState } from '../../src/install';
import { storageAdvice } from '../../src/screens/storage-advice';

const IPHONE_TAB: InstallState = { way: 'ios', canPrompt: false, inApp: false };
const ANDROID_OFFERED: InstallState = { way: 'android', canPrompt: true, inApp: false };
const ANDROID_NOT_OFFERED: InstallState = { way: 'android', canPrompt: false, inApp: false };
const ANDROID_IN_APP: InstallState = { way: 'android', canPrompt: false, inApp: true };
/** Installed, or a desktop: the strip shows nothing. */
const NO_WAY: InstallState = { way: null, canPrompt: false, inApp: false };

describe('storageAdvice', () => {
  it('signed in, in a browser tab: the install strip’s step alone', () => {
    expect(storageAdvice({ install: IPHONE_TAB, hasServer: true, signedIn: true })).toEqual({
      route: 'ios',
      signIn: false,
    });
    expect(storageAdvice({ install: ANDROID_OFFERED, hasServer: true, signedIn: true })).toEqual({
      route: 'android',
      signIn: false,
    });
  });

  it('not signed in, in a browser tab: the step, then signing in', () => {
    expect(storageAdvice({ install: IPHONE_TAB, hasServer: true, signedIn: false })).toEqual({
      route: 'ios',
      signIn: true,
    });
    expect(storageAdvice({ install: ANDROID_OFFERED, hasServer: true, signedIn: false })).toEqual({
      route: 'android',
      signIn: true,
    });
  });

  it('no Home Screen route, signed in: nothing to do', () => {
    for (const install of [NO_WAY, ANDROID_NOT_OFFERED]) {
      expect(storageAdvice({ install, hasServer: true, signedIn: true })).toEqual({
        route: null,
        signIn: false,
      });
    }
  });

  it('no Home Screen route, not signed in: signing in alone', () => {
    for (const install of [NO_WAY, ANDROID_NOT_OFFERED]) {
      expect(storageAdvice({ install, hasServer: true, signedIn: false })).toEqual({
        route: null,
        signIn: true,
      });
    }
  });

  it('inside another app’s browser on Android: open it in Chrome, as the strip says', () => {
    expect(storageAdvice({ install: ANDROID_IN_APP, hasServer: true, signedIn: false })).toEqual({
      route: 'inApp',
      signIn: true,
    });
    // The browser's offer doesn't change it: nothing installs inside another app.
    expect(
      storageAdvice({
        install: { ...ANDROID_IN_APP, canPrompt: true },
        hasServer: true,
        signedIn: true,
      }),
    ).toEqual({ route: 'inApp', signIn: false });
  });

  it('a build with no server never asks to sign in', () => {
    expect(storageAdvice({ install: IPHONE_TAB, hasServer: false, signedIn: false })).toEqual({
      route: 'ios',
      signIn: false,
    });
    expect(storageAdvice({ install: NO_WAY, hasServer: false, signedIn: false })).toEqual({
      route: null,
      signIn: false,
    });
  });
});
