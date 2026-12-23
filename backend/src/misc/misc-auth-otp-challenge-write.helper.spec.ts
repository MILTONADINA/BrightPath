import { ForbiddenException } from '@nestjs/common';
import { asPrisma, matches, type Row } from '../common/testing/in-memory-where';
import { hashOnboardingOtpCode } from '../onboarding/onboarding-otp-code.helper';
import { consumePhoneOtpChallenge } from './misc-auth-otp-challenge-write.helper';

// INV-SEC-062: codes are stored as an HMAC under ENCRYPTION_KEY.
process.env.ENCRYPTION_KEY = 'misc-auth-otp-write-spec-key';

const USER = '00000000-0000-4000-8000-0000000000u1';
const OWNER = '00000000-0000-4000-8000-00000000000a';
const OTHER = '00000000-0000-4000-8000-00000000000b';
const PHONE = '+254700000000';
const IDENT = `phone-otp:${USER}:${OWNER}:${PHONE}`;

/**
 * Where-honouring fake with transaction semantics: the callback runs against
 * a copy, and the copy is committed only if the callback resolves, so a throw
 * rolls the consumed code back exactly like Postgres.
 */
function world(mirrorTenant: string | null) {
  const committed = {
    codes: [
      {
        id: 'vc-1',
        identifier: IDENT,
        code: hashOnboardingOtpCode('123456'),
        verified: false,
        expires_at: new Date(Date.now() + 60_000),
      },
    ] as Row[],
    users: [
      { id: USER, tenant_id: mirrorTenant, phone_verified_at: null },
    ] as Row[],
    audits: [] as Row[],
  };
  const updateMany =
    (rows: Row[]) =>
    async ({ where, data }: { where: Row; data: Row }) => {
      const hit = rows.filter((row) => {
        const { expires_at: expiry, ...rest } = where;
        if (expiry && !((row.expires_at as Date) > new Date())) return false;
        return matches(row, rest);
      });
      hit.forEach((row) => Object.assign(row, data));
      return { count: hit.length };
    };
  const prisma = asPrisma({
    $transaction: async (cb: (tx: unknown) => Promise<unknown>) => {
      const draft = structuredClone(committed);
      const tx = {
        verification_codes: { updateMany: updateMany(draft.codes) },
        public_users: { updateMany: updateMany(draft.users) },
        user_phone_verifications: {
          create: async ({ data }: { data: Row }) => draft.audits.push(data),
        },
      };
      const result = await cb(tx);
      Object.assign(committed, draft);
      return result;
    },
  });
  return { prisma, committed };
}

const consume = (prisma: ReturnType<typeof world>['prisma']) =>
  consumePhoneOtpChallenge(
    prisma,
    { id: 'vc-1', identifier: IDENT },
    '123456',
    USER,
    OWNER,
    PHONE,
  );

describe('consumePhoneOtpChallenge mirror-row tenancy (INV-TENANCY-001)', () => {
  it('stamps the caller mirror row bound to the session tenant', async () => {
    const { prisma, committed } = world(OWNER);
    await expect(consume(prisma)).resolves.toBe(true);
    expect(committed.users[0].phone_verified_at).toBeInstanceOf(Date);
    expect(committed.codes[0].verified).toBe(true);
    expect(committed.audits).toHaveLength(1);
  });

  it('still stamps a legacy mirror row whose tenant_id is NULL (owner behaviour unchanged)', async () => {
    const { prisma, committed } = world(null);
    await expect(consume(prisma)).resolves.toBe(true);
    expect(committed.users[0].phone_verified_at).toBeInstanceOf(Date);
    expect(committed.audits).toHaveLength(1);
  });

  it('a mirror row bound to another tenant is never written and the whole verification rolls back', async () => {
    const { prisma, committed } = world(OTHER);
    await expect(consume(prisma)).rejects.toBeInstanceOf(ForbiddenException);
    expect(committed.users[0].phone_verified_at).toBeNull();
    expect(committed.codes[0].verified).toBe(false);
    expect(committed.audits).toHaveLength(0);
  });
});
