import {
  manifestDigest,
  type AdmissionContext,
} from './manifest-admission.helper';
import {
  closedOperatorSession,
  OperatorSessionControlAuthority,
} from './release-authority-operator-session.adapter';
import {
  TEST_CATALOGUE_DIGEST,
  TEST_CATALOGUE_IDS,
  TEST_TARGET,
  testPolicy,
} from './testing/release-authority.fixtures';

/**
 * ADR-007 D-CP-2: the adapter turns an answer it cannot trust into a closed
 * OperatorSession or null, and adds no authority. Pure boundary tests: no
 * database, no file outside backend/ (the PostgreSQL-backed flow is the
 * repository-contract test of the same name).
 */
const complete = () => ({
  principal: 'operator-1',
  owner: true,
  platform_operator: true,
  mfa_stepped_up: true,
  channel: 'BFF',
  csrf_verified: true,
  rate_limit_allowed: true,
  idempotency_key: 'intent-1',
  evidence_digest: 'sha256:evidence',
});

describe('closedOperatorSession', () => {
  it('returns exactly the nine typed fields of a complete session', () => {
    expect(closedOperatorSession(complete())).toEqual(complete());
    expect(
      closedOperatorSession({ ...complete(), channel: 'OPERATOR' }),
    ).toEqual({ ...complete(), channel: 'OPERATOR' });
  });

  it.each([
    ['not an object', 'session'],
    ['null', null],
    ['an array', [complete()]],
    ['a missing field', (({ owner: _owner, ...rest }) => rest)(complete())],
    ['an extra field', { ...complete(), widened: true }],
    ['a flag that is not a boolean', { ...complete(), mfa_stepped_up: 'yes' }],
    ['an empty text field', { ...complete(), principal: '' }],
    [
      'a text field that is not a string',
      { ...complete(), idempotency_key: 7 },
    ],
    ['an unknown channel', { ...complete(), channel: 'HEADER' }],
  ])('refuses %s', (_label, raw) => {
    expect(closedOperatorSession(raw)).toBeNull();
  });

  it('keeps a false flag false: a session is described, never upgraded', () => {
    const session = closedOperatorSession({
      ...complete(),
      owner: false,
      mfa_stepped_up: false,
      csrf_verified: false,
    });
    expect(session).toMatchObject({
      owner: false,
      mfa_stepped_up: false,
      csrf_verified: false,
      platform_operator: true,
    });
  });
});

describe('OperatorSessionControlAuthority', () => {
  const context: AdmissionContext = {
    policy: testPolicy([]),
    policy_digest: manifestDigest(testPolicy([])),
    target: TEST_TARGET,
    catalogue_digest: TEST_CATALOGUE_DIGEST,
    catalogue_ids: TEST_CATALOGUE_IDS,
    now: new Date('2026-12-01T00:00:00.000Z'),
  };

  it('resolves a reference through the source and closes the answer', async () => {
    const seen: string[] = [];
    const authority = new OperatorSessionControlAuthority(
      {
        resolve: async (reference) => {
          seen.push(reference);
          return complete();
        },
      },
      { resolve: async () => null },
    );
    await expect(authority.session('opaque-ref')).resolves.toEqual(complete());
    expect(seen).toEqual(['opaque-ref']);
  });

  it('answers null for an empty reference without asking the source', async () => {
    const resolve = jest.fn();
    const authority = new OperatorSessionControlAuthority(
      { resolve },
      { resolve: async () => null },
    );
    await expect(authority.session('')).resolves.toBeNull();
    expect(resolve).not.toHaveBeenCalled();
  });

  it('answers null when the source fails or returns an open shape', async () => {
    const failing = new OperatorSessionControlAuthority(
      {
        resolve: async () => {
          throw new Error('session store unavailable');
        },
      },
      { resolve: async () => null },
    );
    await expect(failing.session('opaque-ref')).resolves.toBeNull();
    const open = new OperatorSessionControlAuthority(
      { resolve: async () => ({ ...complete(), extra: 1 }) },
      { resolve: async () => null },
    );
    await expect(open.session('opaque-ref')).resolves.toBeNull();
  });

  it('passes the verified context through and answers null when it fails', async () => {
    const ok = new OperatorSessionControlAuthority(
      { resolve: async () => null },
      { resolve: async () => context },
    );
    await expect(ok.context()).resolves.toBe(context);
    const failing = new OperatorSessionControlAuthority(
      { resolve: async () => null },
      {
        resolve: async () => {
          throw new Error('boot policy unreadable');
        },
      },
    );
    await expect(failing.context()).resolves.toBeNull();
  });
});
