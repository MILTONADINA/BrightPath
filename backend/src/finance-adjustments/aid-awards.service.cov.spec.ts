import { ErrorCode } from '../common/errors/error-codes';

jest.mock('./finance-adjustments-intent.helper', () => ({
  ...jest.requireActual('./finance-adjustments-intent.helper'),
  writeFinanceAdjustmentsAudit: jest.fn().mockResolvedValue(undefined),
}));
jest.mock('./aid-intake.service', () => ({ assertPolicyCurrent: jest.fn() }));
jest.mock('./finance-adjustments-scope.helper', () => ({
  ...jest.requireActual('./finance-adjustments-scope.helper'),
  assertObligationMatches: jest.fn().mockResolvedValue(undefined),
}));

import { AidAwardsService } from './aid-awards.service';
import { assertPolicyCurrent } from './aid-intake.service';
import { writeFinanceAdjustmentsAudit } from './finance-adjustments-intent.helper';
import { assertObligationMatches } from './finance-adjustments-scope.helper';

const P = {
  tenantId: 'ten-1',
  organizationId: 'org-1',
  actorId: 'reviewer',
  operationId: 'op',
};
const LEAF = { tenant_id: 'ten-1', organization_id: 'org-1' };

function build() {
  const tx = {
    $queryRaw: jest.fn().mockResolvedValue([{ id: 'dec-1' }]),
    aid_applications: { findFirst: jest.fn() },
    aid_decisions: {
      findFirst: jest.fn(),
      aggregate: jest.fn().mockResolvedValue({ _sum: { award_minor: 0n } }),
      create: jest.fn().mockResolvedValue({ id: 'dec-1', outcome: 'award' }),
    },
    aid_credits: {
      aggregate: jest.fn().mockResolvedValue({ _sum: { amount_minor: null } }),
      groupBy: jest.fn().mockResolvedValue([]),
      create: jest.fn().mockResolvedValue({ id: 'cr-1' }),
    },
    invoices: {
      findFirst: jest.fn().mockResolvedValue({
        id: 'ob-1',
        student_id: 'stu-1',
        currency: 'USD',
        status: 'issued',
        total_amount: '100.00',
        amount_paid: '0.00',
        students: { organization_id: 'org-1' },
      }),
    },
    ledger_allocations: {
      aggregate: jest.fn().mockResolvedValue({ _sum: { amount: null } }),
    },
    ledger_adjustments: {
      aggregate: jest.fn().mockResolvedValue({ _sum: { amount: null } }),
    },
    finance_waivers: {
      aggregate: jest.fn().mockResolvedValue({ _sum: { amount: null } }),
    },
  };
  const prisma = {
    aid_decisions: { findFirst: jest.fn().mockResolvedValue(null) },
    aid_credits: { findFirst: jest.fn().mockResolvedValue(null) },
    $transaction: jest.fn((cb: (t: typeof tx) => unknown) => cb(tx)),
  };
  return { tx, svc: new AidAwardsService(prisma as never) };
}

const app = {
  id: 'app-1',
  submitted_by: 'applicant',
  conflicted_reviewer_ids: [],
};
const policy = { id: 'pol-1', currency: 'USD', budget_minor: 100_000n };
const award = (over: Record<string, unknown> = {}) =>
  ({
    intent_id: 'i1',
    application_id: 'app-1',
    outcome: 'award',
    award: '100.00',
    reason: 'need',
    notice_ref: 'n',
    ...over,
  }) as never;

describe('AidAwardsService.decide', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (assertPolicyCurrent as jest.Mock).mockResolvedValue(policy);
  });

  it('records an award within budget, scoped to the leaf, and audits it', async () => {
    const { tx, svc } = build();
    tx.aid_applications.findFirst.mockResolvedValue(app);
    const out = await svc.decide(P as never, award());
    expect(tx.aid_applications.findFirst).toHaveBeenCalledWith({
      where: { id: 'app-1', ...LEAF },
    });
    expect(tx.aid_decisions.aggregate.mock.calls[0][0].where).toEqual({
      ...LEAF,
      policy_id: 'pol-1',
    });
    expect(tx.aid_decisions.create.mock.calls[0][0].data).toEqual(
      expect.objectContaining({
        ...LEAF,
        award_minor: 10_000n,
        currency: 'USD',
        decided_by: 'reviewer',
        policy_id: 'pol-1',
      }),
    );
    expect(writeFinanceAdjustmentsAudit).toHaveBeenCalledWith(
      tx,
      P,
      'aid.decision.recorded',
      'aid_decision',
      'dec-1',
      'i1',
    );
    expect(out).toEqual({
      id: 'dec-1',
      record: 'decision',
      state: 'award',
      replayed: false,
    });
  });

  it('hides an application outside the leaf and refuses the applicant as reviewer', async () => {
    const { tx, svc } = build();
    tx.aid_applications.findFirst.mockResolvedValue(null);
    await expect(svc.decide(P as never, award())).rejects.toMatchObject({
      code: ErrorCode.FINANCE_RESOURCE_NOT_FOUND,
    });
    tx.aid_applications.findFirst.mockResolvedValue({
      ...app,
      submitted_by: 'reviewer',
    });
    await expect(svc.decide(P as never, award())).rejects.toMatchObject({
      code: ErrorCode.AID_REVIEWER_CONFLICT,
    });
  });

  it('refuses an award amount that contradicts the outcome', async () => {
    const { tx, svc } = build();
    tx.aid_applications.findFirst.mockResolvedValue(app);
    await expect(
      svc.decide(P as never, award({ award: '0.00' })),
    ).rejects.toMatchObject({ code: ErrorCode.FINANCE_STATE_INVALID });
    await expect(
      svc.decide(P as never, award({ outcome: 'deny', award: '5.00' })),
    ).rejects.toMatchObject({
      code: ErrorCode.FINANCE_STATE_INVALID,
    });
    expect(tx.aid_decisions.create).not.toHaveBeenCalled();
  });

  it('refuses an award that exceeds the remaining budget; a denial skips the budget lock', async () => {
    const { tx, svc } = build();
    tx.aid_applications.findFirst.mockResolvedValue(app);
    tx.aid_decisions.aggregate.mockResolvedValue({
      _sum: { award_minor: 95_000n },
    });
    await expect(svc.decide(P as never, award())).rejects.toMatchObject({
      code: ErrorCode.FINANCE_HEADROOM_EXCEEDED,
    });
    tx.aid_decisions.create.mockResolvedValue({ id: 'dec-2', outcome: 'deny' });
    tx.$queryRaw.mockClear();
    const out = await svc.decide(
      P as never,
      award({ outcome: 'deny', award: '0' }),
    );
    expect(tx.$queryRaw).not.toHaveBeenCalled();
    expect(out.state).toBe('deny');
  });
});

describe('AidAwardsService.applyCredit', () => {
  beforeEach(() => jest.clearAllMocks());
  const credit = (over: Record<string, unknown> = {}) =>
    ({
      intent_id: 'c1',
      decision_id: 'dec-1',
      obligation_id: 'ob-1',
      amount: '10.00',
      currency: 'USD',
      ...over,
    }) as never;
  const decision = {
    id: 'dec-1',
    outcome: 'award',
    currency: 'USD',
    award_minor: 10_000n,
    application: { student_id: 'stu-1' },
  };

  it('applies a credit against the locked award, scoped, and audits it', async () => {
    const { tx, svc } = build();
    tx.aid_decisions.findFirst.mockResolvedValue(decision);
    const out = await svc.applyCredit(P as never, credit());
    expect(assertObligationMatches).toHaveBeenCalledWith(
      tx,
      P,
      'ob-1',
      'stu-1',
      'USD',
    );
    expect(tx.aid_credits.create.mock.calls[0][0].data).toEqual(
      expect.objectContaining({
        ...LEAF,
        decision_id: 'dec-1',
        amount_minor: 1000n,
        applied_by: 'reviewer',
      }),
    );
    expect(writeFinanceAdjustmentsAudit).toHaveBeenCalledWith(
      tx,
      P,
      'aid.credit.applied',
      'aid_credit',
      'cr-1',
      'c1',
    );
    expect(out).toEqual({
      id: 'cr-1',
      record: 'credit',
      state: 'applied',
      replayed: false,
    });
  });

  it('refuses a non-positive amount before any database access', async () => {
    const { tx, svc } = build();
    await expect(
      svc.applyCredit(P as never, credit({ amount: '0.00' })),
    ).rejects.toMatchObject({
      code: ErrorCode.FINANCE_AMOUNT_NOT_REPRESENTABLE,
    });
    expect(tx.$queryRaw).not.toHaveBeenCalled();
  });

  it('hides a decision outside the leaf, whether the lock or the read misses', async () => {
    const { tx, svc } = build();
    tx.$queryRaw.mockResolvedValue([]);
    await expect(svc.applyCredit(P as never, credit())).rejects.toMatchObject({
      code: ErrorCode.FINANCE_RESOURCE_NOT_FOUND,
    });
    tx.$queryRaw.mockResolvedValue([{ id: 'dec-1' }]);
    tx.aid_decisions.findFirst.mockResolvedValue(null);
    await expect(svc.applyCredit(P as never, credit())).rejects.toMatchObject({
      code: ErrorCode.FINANCE_RESOURCE_NOT_FOUND,
    });
  });

  it('refuses a decision with no award and a credit above the remaining award', async () => {
    const { tx, svc } = build();
    tx.aid_decisions.findFirst.mockResolvedValue({
      ...decision,
      outcome: 'deny',
    });
    await expect(svc.applyCredit(P as never, credit())).rejects.toMatchObject({
      code: ErrorCode.FINANCE_STATE_INVALID,
    });
    tx.aid_decisions.findFirst.mockResolvedValue(decision);
    tx.aid_credits.aggregate.mockResolvedValue({
      _sum: { amount_minor: 9_500n },
    });
    await expect(svc.applyCredit(P as never, credit())).rejects.toMatchObject({
      code: ErrorCode.FINANCE_HEADROOM_EXCEEDED,
    });
    expect(tx.aid_credits.create).not.toHaveBeenCalled();
  });
});
