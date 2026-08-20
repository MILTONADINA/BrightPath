/**
 * Session hardening contract — exercised against the REAL module.
 *
 * WHAT THIS FILE USED TO BE. ~230 lines whose only import was vitest. Three
 * top-level suites — "Type Guards", "Impersonation Audit", "Session
 * Management" — each defined its subject inline and then asserted that the
 * inline definition behaved as written:
 *
 *   it("should parse mobile user agent", () => {
 *     const parseUserAgent = (ua: string) => { ...20 lines of regex... };
 *     expect(parseUserAgent("...iPhone...").device).toBe("mobile");
 *   });
 *
 * Subject and object were the same closure, so no product code was loaded. The
 * suite could not have caught a regression in any shipped file, and its inline
 * copies had already drifted from the real ones (the inline browser matcher had
 * no Edge branch at all, so it "proved" an ordering rule the real module
 * implements and the copy did not).
 *
 * WHAT IT IS NOW. The only one of those three subjects with a real portal
 * module and NO existing test is `src/hooks/session-management-helpers.ts`
 * (`DEFAULT_SESSION_SETTINGS` + `parseUserAgent`), which backs the Active
 * Sessions security page and the session-policy settings form. This file now
 * imports and exercises that module.
 *
 * WHERE THE DROPPED SUITES ARE REALLY COVERED — none of it was here:
 *   - "Type Guards" -> the real guards live in src/lib/type-guards.ts and
 *     src/lib/typeGuards/primitives.ts and are tested, against the real
 *     exports, in src/tests/lib/type-guards.test.ts and
 *     src/tests/lib/typeGuards.test.ts.
 *   - "Impersonation Audit" -> src/hooks/useImpersonationAudit.ts, tested
 *     against the real hook in src/tests/hooks/useImpersonationAudit.test.ts.
 *     The audit rows themselves are written server-side.
 *   - The session timeout values are ADVISORY on this surface. Actual session
 *     expiry is enforced by Supabase Auth (JWT `exp`) and by the backend, not
 *     by anything a jsdom test can observe; what this file guards is that the
 *     portal keeps proposing the hardened defaults rather than silently
 *     loosening them.
 */

import { describe, it, expect } from 'vitest';
import {
  DEFAULT_SESSION_SETTINGS,
  parseUserAgent,
} from '@/hooks/session-management-helpers';

describe('session hardening defaults', () => {
  it('ships the hardened timeout policy the settings form seeds from', () => {
    // Pinned values, not a self-referential re-read: loosening any of these in
    // the module (a longer idle window, more concurrent sessions) fails here.
    expect(DEFAULT_SESSION_SETTINGS).toEqual({
      idle_timeout_minutes: 30,
      absolute_timeout_hours: 24,
      remember_me_days: 30,
      max_concurrent_sessions: 5,
      require_2fa_after_days: 7,
      enforcement: { session_policy: false },
    });
  });

  it('keeps the idle window inside the range the settings UI accepts (5..120)', () => {
    expect(DEFAULT_SESSION_SETTINGS.idle_timeout_minutes).toBeGreaterThanOrEqual(5);
    expect(DEFAULT_SESSION_SETTINGS.idle_timeout_minutes).toBeLessThanOrEqual(120);
  });

  it('keeps the absolute window inside the range the settings UI accepts (1..168h)', () => {
    expect(DEFAULT_SESSION_SETTINGS.absolute_timeout_hours).toBeGreaterThanOrEqual(1);
    expect(DEFAULT_SESSION_SETTINGS.absolute_timeout_hours).toBeLessThanOrEqual(168);
  });

  it('declares session policy UNENFORCED so the UI cannot claim a guarantee the backend does not make', () => {
    // R-audit: `enforcement.session_policy` drives a "not enforced" banner on
    // the settings page. Flipping it to true without a backend that honours the
    // policy would make the portal lie to the admin.
    expect(DEFAULT_SESSION_SETTINGS.enforcement?.session_policy).toBe(false);
  });
});

describe('parseUserAgent — device attribution for the Active Sessions list', () => {
  it('fails closed on a missing user agent instead of guessing "desktop"', () => {
    // A session row with no user_agent must render as unknown, not as a
    // confident-looking "desktop / Chrome" that an admin would trust.
    expect(parseUserAgent(undefined)).toEqual({
      device: 'unknown',
      browser: 'Unknown',
      os: 'Unknown',
    });
    expect(parseUserAgent('')).toEqual({
      device: 'unknown',
      browser: 'Unknown',
      os: 'Unknown',
    });
  });

  it('classifies a desktop Chrome-on-Windows session', () => {
    const ua =
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';
    expect(parseUserAgent(ua)).toEqual({
      device: 'desktop',
      browser: 'Chrome',
      os: 'Windows',
    });
  });

  it('classifies a Safari-on-macOS session (Safari is not reported as Chrome)', () => {
    const ua =
      'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15';
    expect(parseUserAgent(ua)).toEqual({
      device: 'desktop',
      browser: 'Safari',
      os: 'macOS',
    });
  });

  it('classifies a Firefox-on-Linux desktop session', () => {
    const ua = 'Mozilla/5.0 (X11; Linux x86_64; rv:121.0) Gecko/20100101 Firefox/121.0';
    expect(parseUserAgent(ua)).toEqual({
      device: 'desktop',
      browser: 'Firefox',
      os: 'Linux',
    });
  });

  it('prefers Edge over Chrome when the UA contains BOTH tokens', () => {
    // Load-bearing ordering rule. Every Chromium-Edge UA also carries
    // "Chrome/..."; a matcher that tested /chrome/i first would mislabel every
    // Edge session as Chrome, and an admin hunting a rogue session would be
    // looking at the wrong browser.
    const ua =
      'Mozilla/5.0 (Windows NT 10.0) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/64.0.3282.140 Safari/537.36 Edge/17.17134';
    expect(ua).toMatch(/chrome/i); // the UA really does contain both
    expect(parseUserAgent(ua).browser).toBe('Edge');
  });

  it('prefers Chrome over Safari when the UA contains BOTH tokens', () => {
    // Same shape: desktop Chrome UAs end in "Safari/537.36".
    const ua =
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';
    expect(ua).toMatch(/safari/i);
    expect(parseUserAgent(ua).browser).toBe('Chrome');
  });

  it('prefers Android over Linux when the UA contains BOTH tokens', () => {
    // Android UAs are "(Linux; Android 13; ...)". Testing /linux/i first would
    // report every phone session as a Linux desktop.
    const ua =
      'Mozilla/5.0 (Linux; Android 13; SM-A035F) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36';
    expect(ua).toMatch(/linux/i);
    expect(parseUserAgent(ua)).toEqual({
      device: 'mobile',
      browser: 'Chrome',
      os: 'Android',
    });
  });

  it('classifies an Android tablet UA as tablet, not desktop', () => {
    const ua = 'Mozilla/5.0 (Android 13; Tablet; rv:121.0) Gecko/121.0 Firefox/121.0';
    expect(parseUserAgent(ua)).toEqual({
      device: 'tablet',
      browser: 'Firefox',
      os: 'Android',
    });
  });

  it('classifies an iPad UA as tablet', () => {
    // Only `device` is asserted here. The OS matcher tests /macintosh|mac os/i
    // before /iphone|ipad/i, and every iOS UA carries the literal
    // "like Mac OS X", so iPad/iPhone sessions currently report os "macOS".
    // That is a separate defect in src/hooks/session-management-helpers.ts and
    // is deliberately NOT frozen into an assertion here.
    const ua =
      'Mozilla/5.0 (iPad; CPU OS 14_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/14.1.1 Safari/604.1';
    expect(parseUserAgent(ua).device).toBe('tablet');
  });

  it('classifies an iPhone UA as mobile', () => {
    const ua =
      'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1';
    expect(parseUserAgent(ua).device).toBe('mobile');
    expect(parseUserAgent(ua).browser).toBe('Safari');
  });

  it('falls back to Unknown for a browser it cannot identify, rather than a wrong name', () => {
    const ua = 'curl/8.4.0';
    expect(parseUserAgent(ua)).toEqual({
      device: 'desktop',
      browser: 'Unknown',
      os: 'Unknown',
    });
  });
});
