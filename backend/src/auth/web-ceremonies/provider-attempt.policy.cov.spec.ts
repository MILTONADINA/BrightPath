import {
  attemptDigests,
  decideProviderCallback,
  isSafeRedirectPath,
  type ProviderAttemptRecord,
  type ProviderCallbackPresentation,
} from './provider-attempt.policy';

const NOW = 1_000_000;
const presented: ProviderCallbackPresentation = {
  ceremony: 'OTP',
  state: 's',
  verifier: 'v',
  redirect: '/r',
  origin: 'https://app.example',
  flightKey: 'f',
};
const d = attemptDigests('OTP');
const record = (
  over: Partial<ProviderAttemptRecord> = {},
): ProviderAttemptRecord => ({
  id: 'a1',
  ceremony: 'OTP',
  stateDigest: d.state('s'),
  verifierDigest: d.verifier('v'),
  redirectDigest: d.redirect('/r'),
  origin: 'https://app.example',
  flightDigest: d.flight('f'),
  status: 'PENDING',
  expiresAt: new Date(NOW + 1000),
  ...over,
});
const decide = (r: ProviderAttemptRecord | null, p = presented) =>
  decideProviderCallback(r, p, NOW);

describe('decideProviderCallback', () => {
  it('accepts an exact match', () => {
    expect(decide(record())).toEqual({ ok: true });
  });

  it.each([
    ['UNKNOWN_ATTEMPT', null, presented],
    ['NOT_PENDING', record({ status: 'CONSUMED' }), presented],
    ['EXPIRED', record({ expiresAt: new Date(NOW) }), presented],
    [
      'CEREMONY_SUBSTITUTED',
      record({ ceremony: 'PASSWORD_LOGIN' as never }),
      presented,
    ],
    ['STATE_SUBSTITUTED', record(), { ...presented, state: 'x' }],
    ['VERIFIER_SUBSTITUTED', record(), { ...presented, verifier: 'x' }],
    ['REDIRECT_SUBSTITUTED', record(), { ...presented, redirect: '/x' }],
    [
      'ORIGIN_MISMATCH',
      record(),
      { ...presented, origin: 'https://evil.example' },
    ],
    ['FLIGHT_MISMATCH', record(), { ...presented, flightKey: 'x' }],
  ] as const)('denies %s', (reason, rec, p) => {
    expect(
      decide(
        rec as ProviderAttemptRecord | null,
        p as ProviderCallbackPresentation,
      ),
    ).toEqual({
      ok: false,
      reason,
    });
  });
});

describe('isSafeRedirectPath', () => {
  it.each(['/portal', '/a/b?x=1'])('accepts %s', (v) =>
    expect(isSafeRedirectPath(v)).toBe(true),
  );
  it.each([
    42,
    '',
    'portal',
    '//evil.example',
    '/a\\b',
    '/a\u0001b',
    '/a/../b',
    '/javascript:alert(1)',
    '/' + 'a'.repeat(512),
  ])('rejects %p', (v) => expect(isSafeRedirectPath(v)).toBe(false));
});
