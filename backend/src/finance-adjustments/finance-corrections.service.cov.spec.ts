import { ErrorCode } from '../common/errors/error-codes';

jest.mock('./finance-adjustments-intent.helper', () => ({
  ...jest.requireActual('./finance-adjustments-intent.helper'),
  writeFinanceAdjustmentsAudit: jest.fn().mockResolvedValue(undefined),
}));
jest.mock('./finance-corrections-headroom.helper', () => ({
  ...jest.requireActual('./finance-corrections-headroom.helper'),
  lockSettlement: jest.fn(),
  settlementHeadroom: jest.fn(),
}));
jest.mock('./finance-approval-policy-gate.helper', () => ({
  assertWithinApprovalPolicy: jest.fn(),
}));

import { assertWithinApprovalPolicy } from './finance-approval-policy-gate.helper';
import { writeFinanceAdjustmentsAudit } from './finance-adjustments-intent.helper';
import {
  lockSettlement,
  settlementHeadroom,
} from './finance-corrections-headroom.helper';
import { FinanceCorrectionsService } from './finance-corrections.service';

const P = {
  tenantId: 'ten-1',
  organizationId: 'org-1',
  actorId: 'approver',
  operationId: 'op',
};
const LEAF = { tenant_id: 'ten-1', organization_id: 'org-1' };
const SOURCE = {
  id: 'src-1',
  currency: 'USD',
  payer_ref: 'payer',
  student_id: 'stu',
  amount_minor: 10_000n,
};

const correction = (over: Record<string, unknown> = {}) => ({
  id: 'c1',
  source_id: 'src-1',
  prior_correction_id: null,
  kind: 'reversal',
  amount_minor: 1000n,
  currency: 'USD',
  base_version: 0,
  prepared_by: 'preparer',
  decision: null,
  ...over,
});

function build() {
  const tx = {
    ledger_corrections: {
      findFirst: jest.fn(),
      create: jest.fn().mockResolvedValue(correction()),
    },
    ledger_correction_decisions: {
      create: jest.fn().mockResolvedValue({ id: 'd1' }),
    },
  };
  const prisma = {
    ledger_corrections: { findFirst: jest.fn().mockResolvedValue(null) },
    ledger_correction_decisions: {
      findFirst: jest.fn().mockResolvedValue(null),
    },
    $transaction: jest.fn((cb: (t: typeof tx) => unknown) => cb(tx)),
  };
  return { tx, prisma, svc: new FinanceCorrectionsService(prisma as never) };
}

const prep = (over: Record<string, unknown> = {}) =>
  ({
    intent_id: 'i1',
    source_id: 'src-1',
    kind: 'reversal',
    amount: '10.00',
    currency: 'USD',
    base_version: 0,
    reason: 'duplicate',
    evidence_ref: 'ev',
    ...over,
  }) as never;

describe('FinanceCorrectionsService.prepare', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (lockSettlement as jest.Mock).mockResolvedValue(SOURCE);
    (settlementHeadroom as jest.Mock).mockResolvedValue({
      remaining: 10_000n,
      version: 0,
    });
  });

  it('refuses a zero amount before any database access', async () => {
    const { prisma, svc } = build();
    await expect(
      svc.prepare(P as never, prep({ amount: '0.00' })),
    ).rejects.toMatchObject({
      code: ErrorCode.FINANCE_AMOUNT_NOT_REPRESENTABLE,
    });
    expect(prisma.ledger_corrections.findFirst).not.toHaveBeenCalled();
  });

  it('records the correction against the locked settlement and audits it', async () => {
    const { tx, svc } = build();
    const out = await svc.prepare(P as never, prep());
    expect(tx.ledger_corrections.create.mock.calls[0][0].data).toEqual(
      expect.objectContaining({
        ...LEAF,
        source_id: 'src-1',
        amount_minor: 1000n,
        payer_ref: 'payer',
        prepared_by: 'approver',
      }),
    );
    expect(writeFinanceAdjustmentsAudit).toHaveBeenCalledWith(
      tx,
      P,
      'finance.correction.prepared',
      'ledger_correction',
      'c1',
      'i1',
    );
    expect(out).toEqual(
      expect.objectContaining({
        id: 'c1',
        state: 'pending_approval',
        replayed: false,
        decided_by: null,
      }),
    );
  });

  it('refuses a prior correction that is not on this source in this leaf', async () => {
    const { tx, svc } = build();
    tx.ledger_corrections.findFirst.mockResolvedValue(null);
    await expect(
      svc.prepare(P as never, prep({ prior_correction_id: 'old' })),
    ).rejects.toMatchObject({
      code: ErrorCode.FINANCE_RESOURCE_NOT_FOUND,
    });
    expect(tx.ledger_corrections.findFirst.mock.calls[0][0].where).toEqual({
      id: 'old',
      ...LEAF,
      source_id: 'src-1',
    });
  });

  it('refuses a stale base version and an amount above the remaining value', async () => {
    const { tx, svc } = build();
    (settlementHeadroom as jest.Mock).mockResolvedValue({
      remaining: 10_000n,
      version: 3,
    });
    await expect(svc.prepare(P as never, prep())).rejects.toMatchObject({
      code: ErrorCode.FINANCE_STALE_BASE,
    });
    (settlementHeadroom as jest.Mock).mockResolvedValue({
      remaining: 500n,
      version: 0,
    });
    await expect(svc.prepare(P as never, prep())).rejects.toMatchObject({
      code: ErrorCode.FINANCE_HEADROOM_EXCEEDED,
    });
    expect(tx.ledger_corrections.create).not.toHaveBeenCalled();
  });
});

describe('FinanceCorrectionsService.decide', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (lockSettlement as jest.Mock).mockResolvedValue(SOURCE);
    (settlementHeadroom as jest.Mock).mockResolvedValue({
      remaining: 10_000n,
      version: 0,
    });
  });
  const dd = (over: Record<string, unknown> = {}) =>
    ({ intent_id: 'd-i', decision: 'approved', ...over }) as never;

  it('approves within headroom and the approval policy, then reports the decided row', async () => {
    const { tx, prisma, svc } = build();
    tx.ledger_corrections.findFirst.mockResolvedValue(correction());
    prisma.ledger_corrections.findFirst.mockResolvedValue(
      correction({
        decision: { decision: 'approved', decided_by: 'approver' },
      }),
    );
    const out = await svc.decide(P as never, 'c1', dd());
    expect(assertWithinApprovalPolicy).toHaveBeenCalled();
    expect(tx.ledger_correction_decisions.create.mock.calls[0][0].data).toEqual(
      expect.objectContaining({
        ...LEAF,
        correction_id: 'c1',
        decision: 'approved',
        decided_by: 'approver',
        note: null,
      }),
    );
    expect(writeFinanceAdjustmentsAudit).toHaveBeenCalledWith(
      tx,
      P,
      'finance.correction.approved',
      'ledger_correction',
      'c1',
      'd-i',
    );
    expect(out).toEqual(
      expect.objectContaining({ state: 'approved', decided_by: 'approver' }),
    );
  });

  it('a refusal skips headroom checks and audits as refused', async () => {
    const { tx, prisma, svc } = build();
    tx.ledger_corrections.findFirst.mockResolvedValue(correction());
    prisma.ledger_corrections.findFirst.mockResolvedValue(
      correction({ decision: { decision: 'refused', decided_by: 'approver' } }),
    );
    await svc.decide(P as never, 'c1', dd({ decision: 'refused', note: 'no' }));
    expect(lockSettlement).not.toHaveBeenCalled();
    expect(writeFinanceAdjustmentsAudit).toHaveBeenCalledWith(
      tx,
      P,
      'finance.correction.refused',
      'ledger_correction',
      'c1',
      'd-i',
    );
  });

  it('hides unknown corrections, refuses a decided one and self-approval', async () => {
    const { tx, svc } = build();
    tx.ledger_corrections.findFirst.mockResolvedValue(null);
    await expect(svc.decide(P as never, 'x', dd())).rejects.toMatchObject({
      code: ErrorCode.FINANCE_RESOURCE_NOT_FOUND,
    });
    tx.ledger_corrections.findFirst.mockResolvedValue(
      correction({ decision: { id: 'd' } }),
    );
    await expect(svc.decide(P as never, 'c1', dd())).rejects.toMatchObject({
      code: ErrorCode.FINANCE_STATE_INVALID,
    });
    tx.ledger_corrections.findFirst.mockResolvedValue(
      correction({ prepared_by: 'approver' }),
    );
    await expect(svc.decide(P as never, 'c1', dd())).rejects.toMatchObject({
      code: ErrorCode.FINANCE_SAME_ACTOR,
    });
  });

  it('refuses approval on a stale base version, over-headroom amount, or a vanished row', async () => {
    const { tx, prisma, svc } = build();
    tx.ledger_corrections.findFirst.mockResolvedValue(correction());
    (settlementHeadroom as jest.Mock).mockResolvedValue({
      remaining: 10_000n,
      version: 2,
    });
    await expect(svc.decide(P as never, 'c1', dd())).rejects.toMatchObject({
      code: ErrorCode.FINANCE_STALE_BASE,
    });
    (settlementHeadroom as jest.Mock).mockResolvedValue({
      remaining: 10n,
      version: 0,
    });
    await expect(svc.decide(P as never, 'c1', dd())).rejects.toMatchObject({
      code: ErrorCode.FINANCE_HEADROOM_EXCEEDED,
    });
    (settlementHeadroom as jest.Mock).mockResolvedValue({
      remaining: 10_000n,
      version: 0,
    });
    prisma.ledger_corrections.findFirst.mockResolvedValue(null);
    await expect(svc.decide(P as never, 'c1', dd())).rejects.toMatchObject({
      code: ErrorCode.FINANCE_RESOURCE_NOT_FOUND,
    });
  });
});
