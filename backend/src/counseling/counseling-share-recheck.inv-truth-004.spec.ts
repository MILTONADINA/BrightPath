jest.mock('./counseling-referral.helper', () => ({
  referrerRelatesToLearner: jest.fn().mockResolvedValue(true),
}));

import {
  CounselingShareRecheckService,
  SHARE_RECHECK_BATCH,
} from './counseling-share-recheck.service';

/**
 * INV-TRUTH-004 / FR-006: the re-check examines one bounded batch and says
 * honestly whether more live shares remain. `remaining` is the one-row
 * look-ahead past the batch, never inferred from the batch itself.
 */
const TENANT = '11111111-1111-4111-8111-111111111111';
const ORG = '22222222-2222-4222-8222-222222222222';

function run(liveShares: number) {
  const shares = Array.from({ length: liveShares }, (_, n) => ({
    id: `share-${n}`,
    case_id: `case-${n}`,
    shared_by: 'sharer',
    recipient_principal_id: 'teacher',
  }));
  type In = { where: { id: { in: string[] } } };
  const db = {
    counseling_support_actions: {
      // Honours `take`, as the database does.
      findMany: jest.fn(async ({ take }: { take: number }) =>
        shares.slice(0, take),
      ),
    },
    counseling_cases: {
      findMany: jest.fn(async ({ where }: In) =>
        where.id.in.map((id) => ({ id, referral_id: `ref-${id}` })),
      ),
    },
    counseling_referrals: {
      findMany: jest.fn(async ({ where }: In) =>
        where.id.in.map((id) => ({ id, learner_id: `learner-${id}` })),
      ),
    },
  };
  const prisma = {
    $transaction: jest.fn(async (cb: (tx: unknown) => unknown) => cb(db)),
  };
  const audit = { logAwait: jest.fn().mockResolvedValue(undefined) };
  const svc = new CounselingShareRecheckService(
    prisma as never,
    audit as never,
  );
  return svc.recheckShares({ tenantId: TENANT, organizationId: ORG });
}

describe('FR-006 share re-check reports a bounded batch honestly (INV-TRUTH-004)', () => {
  it('FR-006 examines one batch and reports that more live shares remain when the cohort is larger than the batch', async () => {
    await expect(run(SHARE_RECHECK_BATCH + 50)).resolves.toEqual({
      examined: SHARE_RECHECK_BATCH,
      withdrawn: 0,
      remaining: true,
    });
  });

  it('FR-006 a cohort of exactly one batch is complete: nothing remains', async () => {
    await expect(run(SHARE_RECHECK_BATCH)).resolves.toEqual({
      examined: SHARE_RECHECK_BATCH,
      withdrawn: 0,
      remaining: false,
    });
  });
});
