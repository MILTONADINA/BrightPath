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

// FR-004 / BP-IDENTITY-MFA-001 through the real MfaCeremonyService; only the
// provider, store and database are faked.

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

describe('BP-IDENTITY-MFA-001 FR-004', () => {
  it('BP-IDENTITY-MFA-001 FR-004: BrightPath runs no parallel TOTP seed or code verifier', () => {
    for (const f of [
      'mfa-ceremony.service.ts',
      'mfa-ceremony.controller.ts',
      'identity-provider.adapter.ts',
    ]) {
      expect(readFileSync(join(__dirname, f), 'utf8')).not.toMatch(
        /otplib|speakeasy|authenticator\.generate|hotp|createHmac/,
      );
    }
  });

  it.each(['sms', 'email', 'phone', 'webauthn'])(
    'BP-IDENTITY-MFA-001 FR-004: a %s factor is denied with no silent fallback and nothing enrolled',
    async (type) => {
      const t = setup();
      await expect(t.svc.enrol(USER, type, 'x')).rejects.toMatchObject({
        response: { code: ErrorCode.AUTH_MFA_FALLBACK_DENIED },
      });
      expect(t.provider.factors.size).toBe(0);
    },
  );

  it('BP-IDENTITY-MFA-001 FR-004: the enrolment secret is shown once and never reaches the store, audit or queries', async () => {
    const t = setup();
    const res = await t.svc.enrol(USER, 'totp', 'phone');
    expect(res.otpauth_uri).toContain(SECRET_CANARY);
    expect(JSON.stringify(t.store.events)).not.toContain(SECRET_CANARY);
    expect(t.queries.join(' ')).not.toContain(SECRET_CANARY);
  });

  it('BP-IDENTITY-MFA-001 FR-004: concurrent setup is refused and a rejected or replayed code is refused by the provider', async () => {
    const t = setup();
    const { factor_id } = await t.svc.enrol(USER, 'totp', 'a');
    await expect(t.svc.enrol(USER, 'totp', 'b')).rejects.toMatchObject({
      response: { code: ErrorCode.AUTH_CEREMONY_CONFLICT },
    });
    t.provider.verifyOutcome = 'rejected';
    await expect(
      t.svc.challenge(USER, factor_id, '123456', 'sess-1'),
    ).rejects.toMatchObject({
      response: { code: ErrorCode.AUTH_CEREMONY_REFUSED },
    });
  });

  it('BP-IDENTITY-MFA-001 FR-004: the last verified factor cannot be removed (factor loss never downgrades)', async () => {
    const t = setup();
    const { factor_id } = await t.svc.enrol(USER, 'totp', 'a');
    await t.svc.challenge(USER, factor_id, '123456', 'sess-1');
    await expect(t.svc.remove(USER, factor_id)).rejects.toMatchObject({
      response: { code: ErrorCode.AUTH_MFA_LAST_FACTOR },
    });
  });

  it('BP-IDENTITY-MFA-001 FR-004: replacing a factor revokes every session once so elevation drops', async () => {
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

  it('BP-IDENTITY-MFA-001 FR-004: a provider outage is unavailable, never open', async () => {
    const t = setup();
    t.provider.listFactors = async () => ({ kind: 'unavailable' });
    await expect(t.svc.enrol(USER, 'totp', 'a')).rejects.toMatchObject({
      response: { code: ErrorCode.AUTH_CEREMONY_UNAVAILABLE },
    });
    expect(t.provider.factors.size).toBe(0);
  });
});
