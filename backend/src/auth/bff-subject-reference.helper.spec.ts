import { createHmac } from 'node:crypto';
import { ServiceUnavailableException } from '@nestjs/common';
import {
  BFF_SUBJECT_REFERENCE_ENV,
  BffSubjectReference,
  subjectReferenceKey,
} from './bff-subject-reference.helper';
import { loadBffConfig } from './bff-config.helper';
import { createBffWebSessionRuntime } from './bff-web-session.runtime';

const key = (fill: number, bytes = 32) =>
  Buffer.alloc(bytes, fill).toString('base64url');
const accountA = '20000000-0000-4000-8000-000000000001';
const accountB = '20000000-0000-4000-8000-000000000002';
const refusal = (run: () => unknown): unknown => {
  try {
    run();
  } catch (error) {
    return error;
  }
  return undefined;
};

describe('ADR-007 §7 subject reference (TRUST-R4, CTO choice 2)', () => {
  const env = (value: string | undefined) => ({
    [BFF_SUBJECT_REFERENCE_ENV.key]: value,
  });

  it('is HMAC-SHA-256 over the account id, base64url without padding', () => {
    const subjects = BffSubjectReference.fromEnv(env(key(9)));
    const expected = createHmac('sha256', Buffer.alloc(32, 9))
      .update(accountA, 'utf8')
      .digest('base64url');
    expect(subjects.of(accountA)).toBe(expected);
    expect(subjects.of(accountA)).toMatch(/^[A-Za-z0-9_-]{43}$/);
  });

  it('gives the same account the same reference across sign-ins and distinct accounts distinct ones', () => {
    const first = BffSubjectReference.fromEnv(env(key(9)));
    const second = BffSubjectReference.fromEnv(env(key(9)));
    expect(first.of(accountA)).toBe(second.of(accountA));
    expect(first.of(accountA)).not.toBe(first.of(accountB));
    expect(first.of(accountA)).not.toContain(accountA);
  });

  it('changes every reference when the key changes (the owner rotation consequence)', () => {
    expect(BffSubjectReference.fromEnv(env(key(9))).of(accountA)).not.toBe(
      BffSubjectReference.fromEnv(env(key(10))).of(accountA),
    );
  });

  it.each([
    ['missing', undefined],
    ['empty', ''],
    ['too short (31 bytes)', key(9, 31)],
    ['padded', `${key(9)}=`],
    ['not base64url', `${key(9).slice(0, 42)}+`],
  ])('a %s key refuses with the typed unavailable answer', (_name, value) => {
    const subjects = BffSubjectReference.fromEnv(env(value));
    for (const run of [
      () => subjects.assertConfigured(),
      () => subjects.of(accountA),
    ]) {
      const error = refusal(run);
      expect(error).toBeInstanceOf(ServiceUnavailableException);
      expect((error as ServiceUnavailableException).getStatus()).toBe(503);
      // The refusal names no variable, key or account.
      expect(String((error as Error).message)).not.toMatch(/BFF_|KEY|2000/);
    }
  });

  it('accepts a key of exactly 32 bytes and longer', () => {
    expect(subjectReferenceKey(key(9))).not.toBeNull();
    expect(subjectReferenceKey(key(9, 64))).not.toBeNull();
    expect(subjectReferenceKey(key(9, 31))).toBeNull();
  });

  it('the runtime reads the key from server-only config and never generates one at boot', () => {
    const base = {
      BFF_WEB_SESSION_ENABLED: 'true',
      BFF_SESSION_ACTIVE_KEY_ID: 'v1',
      BFF_SESSION_KEYS: 'v1',
      BFF_HANDLE_KEY_V1: key(1),
      BFF_ENCRYPTION_KEY_V1: key(2),
      BFF_IDLE_TIMEOUT_SECONDS: '900',
      BFF_ABSOLUTE_TIMEOUT_SECONDS: '3600',
      BFF_PORTAL_ORIGIN: 'https://portal.brightpath.example',
      BFF_LOGIN_ATTEMPT_SECONDS: '30',
      BFF_REFRESH_ATTEMPT_SECONDS: '30',
      BFF_PROVIDER_TIMEOUT_MS: '10000',
      SUPABASE_INTERNAL_URL: 'https://identity.brightpath.example',
      SUPABASE_URL: 'https://identity.brightpath.example',
      SUPABASE_ANON_KEY: key(3),
    };
    const db = { $queryRaw: jest.fn() };
    const strategy = { validateProviderAccessToken: jest.fn() };
    const unkeyed: Record<string, string | undefined> = { ...base };
    // Boot is not refused: sign-in and refresh are.
    const runtime = createBffWebSessionRuntime(
      loadBffConfig(unkeyed),
      unkeyed,
      db,
      strategy,
    );
    expect(unkeyed).toEqual(base);
    expect(
      refusal(() => runtime!.subjectReference.of(accountA)),
    ).toBeInstanceOf(ServiceUnavailableException);
    // The session keys are never reused as the subject-reference key.
    const keyed = { ...base, [BFF_SUBJECT_REFERENCE_ENV.key]: key(9) };
    const live = createBffWebSessionRuntime(
      loadBffConfig(keyed),
      keyed,
      db,
      strategy,
    );
    expect(live!.subjectReference.of(accountA)).toBe(
      BffSubjectReference.fromEnv(env(key(9))).of(accountA),
    );
    for (const sessionKey of [key(1), key(2)]) {
      expect(live!.subjectReference.of(accountA)).not.toBe(
        BffSubjectReference.fromEnv(env(sessionKey)).of(accountA),
      );
    }
  });
});
