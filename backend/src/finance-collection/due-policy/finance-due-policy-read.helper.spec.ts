import { NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { evaluateDuePolicy } from './finance-due-policy-evaluator';
import {
  currentDuePolicy,
  evaluateObligation,
  toDuePolicyResponse,
} from './finance-due-policy-read.helper';

jest.mock('./finance-due-policy-evaluator', () => ({
  ...jest.requireActual('./finance-due-policy-evaluator'),
  evaluateDuePolicy: jest.fn(),
}));

const T = 'tenant-1';
const S = 'school-1';
const NOW = new Date('2026-03-10T10:00:00Z');
const scope = { tenantWide: false, organizationIds: [S] };
const policyRow = {
  id: 'p1',
  organization_id: S,
  policy_key: 'k',
  version: 2,
  status: 'current',
  grace_days: 3,
  notice_days: null,
  fairness_rule_ref: ' ',
  partial_value_rule_ref: 'x',
  dispute_rule_ref: 'y',
  appeal_rule_ref: 'z',
  allowed_consequences: ['reminder'],
  approval_reference: 'ap',
};
const invoice = (over: Record<string, unknown> = {}) => ({
  id: 'inv-1',
  organization_id: S,
  status: 'sent',
  currency: 'USD',
  due_date: new Date('2026-03-01T00:00:00Z'),
  total_amount: new Prisma.Decimal('100.00'),
  amount_paid: new Prisma.Decimal('0'),
  ...over,
});

function build(
  opts: {
    inv?: unknown;
    payments?: unknown[];
    disputes?: number;
    tz?: string | null;
    policy?: unknown;
  } = {},
) {
  const prisma: any = {
    invoices: {
      findFirst: jest
        .fn()
        .mockResolvedValue(opts.inv === undefined ? invoice() : opts.inv),
    },
    payments: { findMany: jest.fn().mockResolvedValue(opts.payments ?? []) },
    finance_payment_disputes: {
      count: jest.fn().mockResolvedValue(opts.disputes ?? 0),
    },
    tenants: {
      findUnique: jest
        .fn()
        .mockResolvedValue(
          opts.tz === undefined
            ? { timezone: 'Africa/Lagos' }
            : opts.tz === null
              ? null
              : { timezone: opts.tz },
        ),
    },
    finance_due_policies: {
      findFirst: jest
        .fn()
        .mockResolvedValue(opts.policy === undefined ? policyRow : opts.policy),
    },
  };
  return prisma;
}
const settlementOf = () => (evaluateDuePolicy as jest.Mock).mock.calls[0][0];

describe('toDuePolicyResponse', () => {
  it('lists every undecided rule as missing, treating blank refs as undecided', () => {
    const r = toDuePolicyResponse(policyRow);
    expect(r.missing_decisions).toEqual(['notice', 'fairness']);
    expect(r).not.toHaveProperty('tenant_id');
    expect(r.allowed_consequences).toEqual(['reminder']);
  });
});

describe('currentDuePolicy', () => {
  it('reads the current policy of exactly this tenant and school', async () => {
    const db: any = build();
    await currentDuePolicy(db, T, S);
    expect(db.finance_due_policies.findFirst).toHaveBeenCalledWith({
      where: { tenant_id: T, organization_id: S, status: 'current' },
    });
  });
});

describe('evaluateObligation', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (evaluateDuePolicy as jest.Mock).mockReturnValue({ outcome: 'none' });
  });

  it('refuses an invoice outside the actor schools and reads nothing else', async () => {
    const prisma = build({ inv: null });
    await expect(
      evaluateObligation(prisma, T, scope, 'inv-1', NOW),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.invoices.findFirst.mock.calls[0][0].where).toEqual({
      id: 'inv-1',
      tenant_id: T,
      organization_id: { in: [S] },
      deleted_at: null,
    });
    expect(prisma.finance_due_policies.findFirst).not.toHaveBeenCalled();
  });

  it('refuses a legacy invoice with no school', async () => {
    const prisma = build({ inv: invoice({ organization_id: null }) });
    await expect(
      evaluateObligation(prisma, T, scope, 'inv-1', NOW),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('passes an unsettled settlement, the date, the valid tenant timezone and an unknown appeal state', async () => {
    const prisma = build();
    const res = await evaluateObligation(prisma, T, scope, 'inv-1', NOW);
    expect(res).toEqual({
      invoice_id: 'inv-1',
      outcome: 'none',
      restrictions: [],
    });
    expect(settlementOf()).toMatchObject({
      policy: policyRow,
      dueDate: '2026-03-01',
      timezone: 'Africa/Lagos',
      now: NOW,
      settlement: 'unsettled',
      appealOpen: null,
    });
    expect(prisma.payments.findMany.mock.calls[0][0]).toMatchObject({
      where: {
        tenant_id: T,
        invoice_id: 'inv-1',
        deleted_at: null,
        OR: [{ organization_id: S }, { organization_id: null }],
      },
      take: 201,
    });
  });

  it('uses no timezone when the tenant zone is invalid or the tenant is missing', async () => {
    await evaluateObligation(
      build({ tz: 'Mars/Base' }),
      T,
      scope,
      'inv-1',
      NOW,
    );
    expect(settlementOf().timezone).toBeNull();
    (evaluateDuePolicy as jest.Mock).mockClear();
    await evaluateObligation(build({ tz: null }), T, scope, 'inv-1', NOW);
    expect(settlementOf().timezone).toBeNull();
  });

  it.each([
    ['a terminal credit status', { status: 'void' }, [], 0, 'settled'],
    ['a missing currency', { currency: null }, [], 0, 'indeterminate'],
    [
      'a payment of unknown outcome',
      {},
      [{ id: 'a', status: 'processing' }],
      0,
      'indeterminate',
    ],
    ['an open dispute', {}, [{ id: 'a', status: 'completed' }], 1, 'disputed'],
    [
      'full payment',
      { amount_paid: new Prisma.Decimal('100.00') },
      [{ id: 'a', status: 'completed' }],
      0,
      'settled',
    ],
    [
      'part payment',
      { amount_paid: new Prisma.Decimal('40.00') },
      [{ id: 'a', status: 'completed' }],
      0,
      'partial',
    ],
    ['null amount_paid', { amount_paid: null }, [], 0, 'unsettled'],
  ])('derives %s as %s', async (_n, over, payments, disputes, expected) => {
    (evaluateDuePolicy as jest.Mock).mockClear();
    const prisma = build({ inv: invoice(over), payments, disputes });
    await evaluateObligation(prisma, T, scope, 'inv-1', NOW);
    expect(settlementOf().settlement).toBe(expected);
    if (expected === 'disputed') {
      expect(prisma.finance_payment_disputes.count).toHaveBeenCalledWith({
        where: {
          tenant_id: T,
          organization_id: S,
          payment_id: { in: ['a'] },
          status: 'open',
        },
      });
    }
    if (expected === 'settled' && over.status)
      expect(prisma.payments.findMany).not.toHaveBeenCalled();
    if (expected === 'indeterminate' && over.currency === null)
      expect(prisma.payments.findMany).not.toHaveBeenCalled();
  });

  it('treats more payments than the read ceiling as indeterminate without a dispute lookup', async () => {
    const payments = Array.from({ length: 201 }, (_, i) => ({
      id: `p${i}`,
      status: 'completed',
    }));
    const prisma = build({ payments });
    await evaluateObligation(prisma, T, scope, 'inv-1', NOW);
    expect(settlementOf().settlement).toBe('indeterminate');
    expect(prisma.finance_payment_disputes.count).not.toHaveBeenCalled();
  });
});
