import { randomBytes } from 'node:crypto';
import { ServiceUnavailableException } from '@nestjs/common';
import { PendingMigrationException } from '../common/pending-schema.helper';
import { BffCeremonyStore } from './bff-ceremony.store';
import { BffSessionCrypto } from './bff-session-crypto.helper';

const ORIGIN = 'https://portal.brightpath.example';
const USER = '20000000-0000-4000-8000-000000000001';
const CHALLENGE = '40000000-0000-4000-8000-000000000001';

describe('INV-SEC-030 ceremony challenge custody adapter', () => {
  const crypto = new BffSessionCrypto('k1', [
    { id: 'k1', handleKey: randomBytes(32), encryptionKey: randomBytes(32) },
  ]);
  const db = { $queryRaw: jest.fn() };
  const store = new BffCeremonyStore(db, crypto, ORIGIN, 3);
  const sqlOf = (call: number) => {
    const sql = db.$queryRaw.mock.calls[call][0] as {
      strings: string[];
      values: unknown[];
    };
    return { text: sql.strings.join('?'), values: sql.values };
  };
  const row = (over: Record<string, unknown> = {}) => ({
    id: CHALLENGE,
    purpose: 'recovery',
    user_id: USER,
    mailbox_digest: crypto.mailboxDigest('teacher@school.example'),
    state: 'CLAIMED',
    claim_id: 'placeholder',
    attempts: 1,
    expires_at: new Date(Date.now() + 600_000),
    ...over,
  });
  beforeEach(() => db.$queryRaw.mockReset());

  it('issues through one routine, storing digests and the issuing origin, never the token', async () => {
    db.$queryRaw.mockResolvedValueOnce([{ ok: true }]);
    const token = await store.issue({
      purpose: 'recovery',
      userId: USER,
      email: 'Teacher@School.Example',
      expiresAt: new Date('2026-10-08T00:00:00.000Z'),
      windowSeconds: 3600,
      limit: 3,
    });
    expect(token).toMatch(/^k1\.[A-Za-z0-9_-]{43}$/);
    const { text, values } = sqlOf(0);
    expect(text).toContain('public.web_ceremony_issue(');
    expect(values).toContain(USER);
    expect(values).toContain(ORIGIN);
    expect(values).toContain(crypto.digestCeremonyToken('recovery', token!));
    expect(values).toContain(crypto.mailboxDigest('teacher@school.example'));
    expect(JSON.stringify(values)).not.toContain(token!);
    expect(JSON.stringify(values)).not.toContain('school.example');
  });

  it('answers null, with no token, when the per-account budget is spent', async () => {
    db.$queryRaw.mockResolvedValueOnce([{ ok: false }]);
    await expect(
      store.issue({
        purpose: 'account_setup',
        userId: USER,
        email: 'teacher@school.example',
        expiresAt: new Date(Date.now() + 1000),
        windowSeconds: 60,
        limit: 1,
      }),
    ).resolves.toBeNull();
  });

  it('claims a token by its purpose-bound digest and the configured origin only', async () => {
    const { token, digest } = crypto.createCeremonyToken('recovery');
    db.$queryRaw.mockImplementationOnce(() => {
      const claimId = (sqlOf(0).values as string[]).find(
        (v) => /^[0-9a-f-]{36}$/.test(v) && v !== CHALLENGE,
      )!;
      return Promise.resolve([row({ claim_id: claimId })]);
    });
    const claim = await store.claim('recovery', token);
    const { text, values } = sqlOf(0);
    expect(text).toContain('public.web_ceremony_claim(');
    expect(values).toEqual(
      expect.arrayContaining([digest, 'recovery', ORIGIN]),
    );
    expect(text).toContain('::integer)');
    expect(values).toContain(3); // the attempt cap reaches the claim routine
    expect(JSON.stringify(values)).not.toContain(token);
    expect(claim).toMatchObject({
      id: CHALLENGE,
      userId: USER,
      purpose: 'recovery',
      attempts: 1,
    });
    expect(claim!.claimId).toMatch(/^[0-9a-f-]{36}$/);
    expect(store.mailboxMatches(claim!, 'TEACHER@school.example')).toBe(true);
    expect(store.mailboxMatches(claim!, 'someone@else.example')).toBe(false);
  });

  it('is identical for every refusal: no rows, and no I/O at all for a malformed token', async () => {
    db.$queryRaw.mockResolvedValueOnce([]);
    const { token } = crypto.createCeremonyToken('recovery');
    await expect(store.claim('recovery', token)).resolves.toBeNull();
    for (const bad of ['', 'k1.short', 'k9.' + 'A'.repeat(43), 'a.b.c'])
      await expect(store.claim('recovery', bad)).resolves.toBeNull();
    await expect(store.claim('login' as never, token)).resolves.toBeNull();
    expect(db.$queryRaw).toHaveBeenCalledTimes(1);
  });

  it('refuses to trust a claim row that does not prove this exact claim', async () => {
    const { token } = crypto.createCeremonyToken('account_setup');
    const bad = [
      row({ state: 'ISSUED' }),
      row({ claim_id: '99999999-9999-4999-8999-999999999999' }),
      row({ purpose: 'recovery' }), // asked for account_setup
      row({ expires_at: 'tomorrow' }),
      row({ attempts: 1.5 }),
    ];
    for (const one of bad) {
      db.$queryRaw.mockResolvedValueOnce([one]);
      await expect(store.claim('account_setup', token)).rejects.toBeInstanceOf(
        ServiceUnavailableException,
      );
    }
    db.$queryRaw.mockResolvedValueOnce([row(), row()]);
    await expect(store.claim('account_setup', token)).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
  });

  it('settles a claim only through exact, acknowledged routine calls', async () => {
    const claim = {
      id: CHALLENGE,
      claimId: '50000000-0000-4000-8000-000000000001',
      purpose: 'recovery' as const,
      userId: USER,
      mailboxDigest: crypto.mailboxDigest('teacher@school.example'),
      attempts: 0,
      expiresAt: new Date(),
    };
    db.$queryRaw
      .mockResolvedValueOnce([{ outcome: 'RELEASED' }])
      .mockResolvedValueOnce([{ outcome: 'FAILED' }])
      .mockResolvedValueOnce([{ outcome: 'LOST' }])
      .mockResolvedValueOnce([{ ok: true }])
      .mockResolvedValueOnce([{ ok: false }])
      .mockResolvedValueOnce([{ ok: true }]);
    await expect(store.release(claim, 5)).resolves.toBe('RELEASED');
    await expect(store.release(claim, 5)).resolves.toBe('FAILED');
    await expect(store.release(claim, 5)).resolves.toBe('LOST');
    await expect(store.finish(claim)).resolves.toBe(true);
    await expect(store.finish(claim)).resolves.toBe(false);
    await expect(store.fail(claim)).resolves.toBe(true);
    expect(sqlOf(0).values).toEqual([CHALLENGE, claim.claimId, 5]);
    expect(sqlOf(3).text).toContain('public.web_ceremony_finish(');
    expect(sqlOf(5).text).toContain('public.web_ceremony_fail(');
  });

  it('counts a verification attempt before the provider is asked and resets on success', async () => {
    db.$queryRaw
      .mockResolvedValueOnce([{ ok: true }])
      .mockResolvedValueOnce([{ ok: false }])
      .mockResolvedValueOnce([{}]);
    await expect(store.beginVerification(USER, 900, 5)).resolves.toBe(true);
    await expect(store.beginVerification(USER, 900, 5)).resolves.toBe(false);
    await store.verificationSucceeded(USER);
    expect(sqlOf(0).text).toContain('public.web_ceremony_verification_begin(');
    expect(sqlOf(0).values).toEqual([USER, 900, 5]);
    expect(sqlOf(2).text).toContain('public.web_ceremony_verification_reset(');
  });

  it('rejects malformed acknowledgements instead of guessing', async () => {
    const claim = {
      id: CHALLENGE,
      claimId: CHALLENGE,
      purpose: 'recovery' as const,
      userId: USER,
      mailboxDigest: 'k1.' + '0'.repeat(64),
      attempts: 0,
      expiresAt: new Date(),
    };
    for (const malformed of [
      [],
      [{}],
      [{ ok: 'yes' }],
      [{ ok: true }, { ok: true }],
    ]) {
      db.$queryRaw.mockResolvedValueOnce(malformed);
      await expect(store.finish(claim)).rejects.toBeInstanceOf(
        ServiceUnavailableException,
      );
    }
    db.$queryRaw.mockResolvedValueOnce([{ outcome: 'MAYBE' }]);
    await expect(store.release(claim, 5)).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
    db.$queryRaw.mockResolvedValueOnce([{ ok: 'yes' }]);
    await expect(
      store.issue({
        purpose: 'recovery',
        userId: USER,
        email: 'a@b.example',
        expiresAt: new Date(Date.now() + 1000),
        windowSeconds: 60,
        limit: 1,
      }),
    ).rejects.toBeInstanceOf(ServiceUnavailableException);
  });

  it('names the pending migration for a missing routine and redacts every other failure', async () => {
    const claim = {
      id: CHALLENGE,
      claimId: CHALLENGE,
      purpose: 'recovery' as const,
      userId: USER,
      mailboxDigest: 'k1.' + '0'.repeat(64),
      attempts: 0,
      expiresAt: new Date(),
    };
    db.$queryRaw.mockRejectedValueOnce({
      code: 'P2010',
      meta: { code: '42883' },
      message: 'function public.web_ceremony_finish does not exist',
    });
    await expect(store.finish(claim)).rejects.toBeInstanceOf(
      PendingMigrationException,
    );
    db.$queryRaw.mockRejectedValueOnce(
      new Error('connection to 10.0.0.9 refused for user=secret-canary'),
    );
    const error = await store.finish(claim).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ServiceUnavailableException);
    expect(JSON.stringify((error as Error).message)).not.toContain('canary');
  });

  it('names the claim-attempt-cap migration when only the 4-argument claim exists', async () => {
    db.$queryRaw.mockRejectedValueOnce({
      code: 'P2010',
      meta: { code: '42883' },
      message:
        'function public.web_ceremony_claim(text, text, text, uuid, integer) does not exist',
    });
    const token = crypto.createCeremonyToken('recovery').token;
    const error = await store.claim('recovery', token).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(PendingMigrationException);
    expect(JSON.stringify((error as Error).message)).toContain(
      '20261018060200_web_ceremony_claim_attempt_cap.sql',
    );
  });
});
