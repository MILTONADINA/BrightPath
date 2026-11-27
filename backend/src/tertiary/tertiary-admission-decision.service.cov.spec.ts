jest.mock('./tertiary-scope.helper', () => {
  const actual = jest.requireActual('./tertiary-scope.helper');
  return { ...actual, resolveTertiaryCtx: jest.fn() };
});
jest.mock('./tertiary-policy-store.helper', () => ({
  requireTransitionPolicies: jest.fn().mockResolvedValue({
    programme: { body: { appeal_window_days: 7, offer_validity_days: 14 } },
  }),
}));
jest.mock('./tertiary-admission-decision.helper', () => ({
  resolveDecisionOutcome: jest
    .fn()
    .mockResolvedValue({ outcome: 'OFFER', reason: 'met' }),
}));
import { resolveTertiaryCtx } from './tertiary-scope.helper';
import { TertiaryAdmissionDecisionService } from './tertiary-admission-decision.service';

const ctx = {
  tenantId: 'tenant-1',
  organizationId: 'sch',
  actorId: 'reviewer',
};
const dto = {
  organization_id: 'sch',
  intent_id: 'idem-test-1',
  base_version: 1,
  criteria_version_id: 'crit',
  reason: 'met',
  outcome: 'OFFER',
};

function service(found: unknown, count = 1) {
  const tx = {
    tertiary_admission_cases: {
      findFirst: jest.fn().mockResolvedValue(found),
      updateMany: jest.fn().mockResolvedValue({ count }),
    },
    tertiary_equivalency_decisions: {
      findFirst: jest.fn().mockResolvedValue(null),
    },
    tertiary_admission_decisions: {
      create: jest
        .fn()
        .mockResolvedValue({ id: 'dec', case_id: 'case-1', outcome: 'OFFER' }),
    },
  };
  const prisma = {
    tertiary_admission_decisions: {
      findFirst: jest.fn().mockResolvedValue(null),
    },
    $transaction: jest.fn(async (cb: (t: typeof tx) => unknown) => cb(tx)),
  };
  return {
    prisma,
    svc: new TertiaryAdmissionDecisionService(
      prisma as never,
      { logAwait: jest.fn() } as never,
    ),
  };
}

describe('admission decision guards', () => {
  beforeEach(() => (resolveTertiaryCtx as jest.Mock).mockResolvedValue(ctx));

  it('refuses a case that is not awaiting a decision', async () => {
    const { svc } = service({ version: 1, status: 'DECIDED' });
    await expect(
      svc.record({} as never, 'case-1', dto as never),
    ).rejects.toBeDefined();
  });

  it('refuses when the case version changes during the write', async () => {
    const { svc, prisma } = service({ version: 1, status: 'SUBMITTED' }, 0);
    await expect(
      svc.record({} as never, 'case-1', dto as never),
    ).rejects.toBeDefined();
    expect(prisma.$transaction).toHaveBeenCalled();
  });
});
