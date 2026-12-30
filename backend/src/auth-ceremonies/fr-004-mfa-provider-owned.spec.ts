import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { PrismaService } from '../prisma/prisma.service';
import { ErrorCode } from '../common/errors/error-codes';
import {
  MemoryCeremonyStore,
  prismaDouble,
  SandboxProvider,
  SECRET_CANARY,
} from './auth-ceremonies.fixtures.spec-helper';
import { MfaCeremonyService } from './mfa-ceremony.service';

// FR-004 (BP-IDENTITY-MFA-001): provider-owned TOTP only; no BrightPath seed or
// verifier; no SMS/email fallback; replay/loss/removal only ever drop assurance
// and factor material never reaches BrightPath storage or audit.

const USER = '00000000-0000-4000-8000-000000000004';

function setup() {
  const store = new MemoryCeremonyStore();
  const provider = new SandboxProvider();
  const { db, queries } = prismaDouble();
  const svc = new MfaCeremonyService(
    db as unknown as PrismaService,
    store.asStore(),
    provider,
  );
  return { svc, store, provider, queries };
}

describe('FR-004 provider-owned TOTP ceremony', () => {
  it('ceremony code imports no TOTP library and computes no code', () => {
    for (const f of [
      'mfa-ceremony.service.ts',
      'mfa-ceremony.controller.ts',
      'identity-provider.adapter.ts',
    ]) {
      const src = readFileSync(join(__dirname, f), 'utf8');
      expect(src).not.toMatch(
        /otplib|speakeasy|authenticator\.generate|hotp|createHmac/,
      );
    }
  });

  it.each(['sms', 'email', 'phone', 'webauthn'])(
    'denies a %s factor without falling back',
    async (type) => {
      const t = setup();
      await expect(t.svc.enrol(USER, type, 'x')).rejects.toMatchObject({
        response: { code: ErrorCode.AUTH_MFA_FALLBACK_DENIED },
      });
      expect(t.provider.factors.size).toBe(0);
    },
  );

  it('shows the enrolment URI once and never stores or audits it', async () => {
    const t = setup();
    const res = await t.svc.enrol(USER, 'totp', 'phone');
    expect(res.otpauth_uri).toContain(SECRET_CANARY);
    expect(JSON.stringify(t.store.events)).not.toContain(SECRET_CANARY);
    expect(t.queries.join(' ')).not.toContain(SECRET_CANARY);
  });

  it('refuses a concurrent second enrolment while one is unverified', async () => {
    const t = setup();
    await t.svc.enrol(USER, 'totp', 'a');
    await expect(t.svc.enrol(USER, 'totp', 'b')).rejects.toMatchObject({
      response: { code: ErrorCode.AUTH_CEREMONY_CONFLICT },
    });
  });

  it('refuses a replayed or rejected code through the provider', async () => {
    const t = setup();
    const { factor_id } = await t.svc.enrol(USER, 'totp', 'a');
    t.provider.verifyOutcome = 'rejected';
    await expect(
      t.svc.challenge(USER, factor_id, '123456', 'sess-1'),
    ).rejects.toMatchObject({
      response: { code: ErrorCode.AUTH_CEREMONY_REFUSED },
    });
  });

  it('never removes the last verified factor', async () => {
    const t = setup();
    const { factor_id } = await t.svc.enrol(USER, 'totp', 'a');
    await t.svc.challenge(USER, factor_id, '123456', 'sess-1');
    await expect(t.svc.remove(USER, factor_id)).rejects.toMatchObject({
      response: { code: ErrorCode.AUTH_MFA_LAST_FACTOR },
    });
  });

  it('removal and replacement end every session (assurance only drops)', async () => {
    const t = setup();
    const a = await t.svc.enrol(USER, 'totp', 'a');
    await t.svc.challenge(USER, a.factor_id, '111111', 'sess-1');
    const b = await t.svc.enrol(USER, 'totp', 'b');
    await t.svc.challenge(USER, b.factor_id, '222222', 'sess-1');
    await expect(
      t.svc.replace(USER, a.factor_id, b.factor_id),
    ).resolves.toMatchObject({
      reauthentication_required: true,
    });
    expect(t.queries.filter((q) => q.includes('bff_revoke_all'))).toHaveLength(
      1,
    );
    expect(t.provider.revoked).toEqual([USER]);
  });

  it('is unavailable (not open) on provider outage', async () => {
    const t = setup();
    t.provider.listFactors = async () => ({ kind: 'unavailable' });
    await expect(t.svc.enrol(USER, 'totp', 'a')).rejects.toMatchObject({
      response: { code: ErrorCode.AUTH_CEREMONY_UNAVAILABLE },
    });
  });
});
