/**
 * Feature 42 FR-015 ("Revocation and expiry MUST apply exactly at the
 * configured idle, absolute and access boundary and skew") and FR-016 (R1 of
 * docs/evidence/recovery-revocation-verification-20261128.md): the session
 * cutoff refuses a session authenticated at or before `cutoff + tolerance`,
 * and the tolerance is the one the provider-token verifier applies, never a
 * second number. The engine-level boundary cases are in
 * web-ceremonies/fr-016-recovery-followups.pglite.repo-contract.test.ts.
 */
import { sign } from 'jsonwebtoken';
import {
  PROVIDER_TOKEN_CLOCK_TOLERANCE_SECONDS,
  supabaseTokenSettings,
  verifyBffProviderToken,
  verifySupabaseToken,
} from './supabase-token-verification.helper';
import { sessionAuthenticatedAtOrBeforeCutoff } from './session-tracking.helper';

const CUTOFF_MS = Date.UTC(2026, 10, 28, 12, 0, 0);

describe('FR-016 R1: the cutoff boundary with the provider clock tolerance', () => {
  it('no leeway is configured: the shared tolerance is zero seconds', () => {
    expect(PROVIDER_TOKEN_CLOCK_TOLERANCE_SECONDS).toBe(0);
  });

  it('at the configured tolerance: a sign-in at the cutoff is refused, one second later is admitted', () => {
    expect(sessionAuthenticatedAtOrBeforeCutoff(CUTOFF_MS, CUTOFF_MS)).toBe(
      true,
    );
    expect(
      sessionAuthenticatedAtOrBeforeCutoff(CUTOFF_MS - 1000, CUTOFF_MS),
    ).toBe(true);
    expect(
      sessionAuthenticatedAtOrBeforeCutoff(CUTOFF_MS + 1000, CUTOFF_MS),
    ).toBe(false);
  });

  it.each([1, 3, 30])(
    'with a %i s tolerance the boundary moves by exactly that tolerance, in both clock directions',
    (seconds) => {
      const edge = CUTOFF_MS + seconds * 1000;
      // Provider ahead: an old-password sign-in stamped inside the tolerance is refused.
      expect(
        sessionAuthenticatedAtOrBeforeCutoff(edge, CUTOFF_MS, seconds),
      ).toBe(true);
      // Just past the tolerance it is a session newer than the cutoff.
      expect(
        sessionAuthenticatedAtOrBeforeCutoff(edge + 1, CUTOFF_MS, seconds),
      ).toBe(false);
      // Provider behind: a sign-in stamped before the cutoff stays refused.
      expect(
        sessionAuthenticatedAtOrBeforeCutoff(
          CUTOFF_MS - seconds * 1000,
          CUTOFF_MS,
          seconds,
        ),
      ).toBe(true);
    },
  );

  it.each([-1, Number.NaN, Number.POSITIVE_INFINITY])(
    'an unusable tolerance (%p) fails closed',
    (seconds) => {
      expect(
        sessionAuthenticatedAtOrBeforeCutoff(
          CUTOFF_MS + 3_600_000,
          CUTOFF_MS,
          seconds,
        ),
      ).toBe(true);
    },
  );
});

describe('FR-016 R1: the verifier applies the same tolerance', () => {
  const previous = { ...process.env };
  const secret = 'unit-test-legacy-secret';
  const url = 'https://unit.supabase.co';
  const issuer = `${url}/auth/v1`;
  const nowSeconds = Math.floor(Date.UTC(2026, 10, 28, 12, 0, 0) / 1000);
  const token = (claims: Record<string, unknown>) =>
    sign(
      {
        sub: 'user-1',
        role: 'authenticated',
        session_id: 'session-1',
        aud: 'authenticated',
        iss: issuer,
        ...claims,
      },
      secret,
      { algorithm: 'HS256' },
    );

  beforeEach(() => {
    jest.useFakeTimers({ now: nowSeconds * 1000 });
    process.env.SUPABASE_URL = url;
    process.env.SUPABASE_JWT_SECRET = secret;
    process.env.AUTH_JWKS_VALIDATION = 'dual'; // F4: explicit legacy HS256 opt-in
  });
  afterEach(() => {
    process.env = { ...previous };
    jest.useRealTimers();
  });

  it('an access token expired one second beyond the tolerance is refused', async () => {
    const expired = token({
      iat: nowSeconds - 600,
      exp: nowSeconds - PROVIDER_TOKEN_CLOCK_TOLERANCE_SECONDS - 1,
    });
    await expect(
      verifySupabaseToken(expired, supabaseTokenSettings()),
    ).rejects.toThrow('Invalid provider session');
    const live = token({ iat: nowSeconds - 600, exp: nowSeconds + 60 });
    await expect(
      verifySupabaseToken(live, supabaseTokenSettings()),
    ).resolves.toMatchObject({ sub: 'user-1' });
  });

  it('a BFF provider token issued one second beyond the tolerance in the future is refused', async () => {
    const settings = supabaseTokenSettings();
    const future = token({
      iat: nowSeconds + PROVIDER_TOKEN_CLOCK_TOLERANCE_SECONDS + 1,
      exp: nowSeconds + 3600,
    });
    await expect(verifyBffProviderToken(future, settings)).rejects.toThrow(
      'Invalid provider session',
    );
    const atEdge = token({
      iat: nowSeconds + PROVIDER_TOKEN_CLOCK_TOLERANCE_SECONDS,
      exp: nowSeconds + 3600,
    });
    await expect(
      verifyBffProviderToken(atEdge, settings),
    ).resolves.toMatchObject({ sub: 'user-1' });
  });
});
