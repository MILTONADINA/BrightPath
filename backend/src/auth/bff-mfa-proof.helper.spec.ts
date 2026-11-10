import {
  ELEVATION_CLOCK_SKEW_SECONDS,
  ELEVATION_WINDOW_SECONDS,
  hasFreshElevation,
} from './bff-mfa-proof.helper';

const T0 = Date.UTC(2026, 10, 9, 12, 0, 0);
const at = (ms: number) => Math.floor(ms / 1000);

describe('hasFreshElevation (BP-SESSION-ELEVATE-001, 15-minute window)', () => {
  const both = (t: number) => [
    { method: 'password', timestamp: at(t) },
    { method: 'totp', timestamp: at(t) },
  ];

  it('is true at the start and at exactly 900 s', () => {
    expect(hasFreshElevation(both(T0), T0)).toBe(true);
    expect(
      hasFreshElevation(both(T0), T0 + ELEVATION_WINDOW_SECONDS * 1000),
    ).toBe(true);
  });

  it('is false at 901 s', () => {
    expect(
      hasFreshElevation(both(T0), T0 + (ELEVATION_WINDOW_SECONDS + 1) * 1000),
    ).toBe(false);
  });

  it('tolerates only the documented clock skew into the future', () => {
    const future = T0 + ELEVATION_CLOCK_SKEW_SECONDS * 1000;
    expect(hasFreshElevation(both(future), T0)).toBe(true);
    expect(hasFreshElevation(both(future + 1000), T0)).toBe(false);
  });

  it('requires both a password and a TOTP event', () => {
    expect(hasFreshElevation([{ method: 'totp', timestamp: at(T0) }], T0)).toBe(
      false,
    );
    expect(
      hasFreshElevation([{ method: 'password', timestamp: at(T0) }], T0),
    ).toBe(false);
  });

  it('ignores malformed amr entries and a missing claim', () => {
    expect(hasFreshElevation(undefined, T0)).toBe(false);
    expect(
      hasFreshElevation(
        [{ method: 'password', timestamp: 'now' }, { method: 'totp' }],
        T0,
      ),
    ).toBe(false);
  });
});
