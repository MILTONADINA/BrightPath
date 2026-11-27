import type { PrismaService } from '../prisma/prisma.service';
import { ErrorCode } from '../common/errors/error-codes';
import {
  MemoryCeremonyStore,
  prismaDouble,
  SandboxProvider,
  SECRET_CANARY,
} from './auth-ceremonies.fixtures.spec-helper';
import { MfaCeremonyService } from './mfa-ceremony.service';

// US-05.4 independent test: enrol two factors, lose one, replay a challenge,
// request an SMS fallback and remove a factor: assurance only drops, no weaker
// fallback succeeds, sessions end on factor change, no secret canary anywhere.

const USER = '00000000-0000-4000-8000-000000000044';

describe('US-05.4 enrol, lose, replay, fallback and remove', () => {
  it('runs the full sequence', async () => {
    const store = new MemoryCeremonyStore();
    const provider = new SandboxProvider();
    const { db, queries } = prismaDouble();
    const mfa = new MfaCeremonyService(
      db as unknown as PrismaService,
      store.asStore(),
      provider,
    );

    const one = await mfa.enrol(USER, 'totp', 'phone');
    await mfa.challenge(USER, one.factor_id, '111111', 'sess-1');
    const two = await mfa.enrol(USER, 'totp', 'tablet');
    await mfa.challenge(USER, two.factor_id, '222222', 'sess-1');

    // Lose factor one: the holder removes it with the other still verified.
    await expect(mfa.remove(USER, one.factor_id)).resolves.toMatchObject({
      status: 'removed',
    });

    // Replay of a used code is the provider's rejection, surfaced as refusal.
    provider.verifyOutcome = 'rejected';
    await expect(
      mfa.challenge(USER, two.factor_id, '222222', 'sess-1'),
    ).rejects.toMatchObject({
      response: { code: ErrorCode.AUTH_CEREMONY_REFUSED },
    });

    await expect(mfa.enrol(USER, 'sms', 'fallback')).rejects.toMatchObject({
      response: { code: ErrorCode.AUTH_MFA_FALLBACK_DENIED },
    });
    await expect(mfa.remove(USER, two.factor_id)).rejects.toMatchObject({
      response: { code: ErrorCode.AUTH_MFA_LAST_FACTOR },
    });

    expect(queries.filter((q) => q.includes('bff_revoke_all'))).toHaveLength(1);
    const everything = JSON.stringify({ events: store.events, queries });
    expect(everything).not.toContain(SECRET_CANARY);
  });
});
