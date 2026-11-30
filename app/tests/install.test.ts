import { describe, expect, it } from 'vitest';
import { inAppBrowser } from '../src/install';

const CHROME =
  'Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36';
const SAMSUNG =
  'Mozilla/5.0 (Linux; Android 14; SM-S918B) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/26.0 Chrome/122.0.0.0 Mobile Safari/537.36';
const WEBVIEW =
  'Mozilla/5.0 (Linux; Android 14; Pixel 7; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/131.0.0.0 Mobile Safari/537.36';
const IPHONE_INSTAGRAM =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Instagram 309.0.0';

describe('inAppBrowser', () => {
  it('knows another app’s browser on Android', () => {
    expect(inAppBrowser(WEBVIEW)).toBe(true);
    expect(inAppBrowser(`${WEBVIEW} Instagram 309.0.0.40.113 Android`)).toBe(true);
    expect(inAppBrowser(`${CHROME} [FB_IAB/FB4A;FBAV/490.0.0.0;]`)).toBe(true);
  });

  it('leaves Chrome and Samsung Internet alone, and every iPhone', () => {
    expect(inAppBrowser(CHROME)).toBe(false);
    expect(inAppBrowser(SAMSUNG)).toBe(false);
    expect(inAppBrowser(IPHONE_INSTAGRAM)).toBe(false);
  });
});
