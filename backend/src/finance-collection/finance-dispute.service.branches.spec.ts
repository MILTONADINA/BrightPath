import { auditFactsFake } from '../audit/integrity/testing/audit-facts.spec-helper';
import { ConflictException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { FinanceDisputeService } from './finance-dispute.service';
import {
  disputeOpenDigest,
  disputeResolveDigest,
  loadDisputedSettlement,
} from './finance-dispute-ledger.helper';

jest.mock('../finance/finance-exact-relation-guard.helper', () => ({
  lockFinanceTenantWriter: jest.fn().mockResolvedValue(undefined),
}));
jest.mock('./finance-dispute-ledger.helper', () => ({
  ...jest.requireActual('./finance-dispute-ledger.helper'),
  loadDisputedSettlement: jest.fn(),
}));

const T = 't1';
const scope = { tenantWide: false, organizationIds: ['s1'] };
const openDto = (over: Record<string, unknown> = {}) =>
  ({
    intent_id: 'i1',
    payment_id: 'pay1',
    amount: '10.00',
    currency: 'KES',
    reason: 'chargeback',
    response_deadline: '2026-03-01',
    ...over,
  }) as never;
const resolveDto = (over: Record<string, unknown> = {}) =>
  ({
    intent_id: 'r1',
    outcome: 'won',
    reason: 'evidence',
    expected_version: 1,
    ...over,
  }) as never;
const dispute = (over: Record<string, unknown> = {}) => ({
  id: 'd1',
  tenant_id: T,
  organization_id: 's1',
  payment_id: 'pay1',
  amount: new Prisma.Decimal('10.00'),
  currency: 'KES',
  status: 'open',
  version: 1,
  response_deadline: null,
  opened_by: 'opener',
  resolution_intent_id: null,
  resolution_digest: null,
  semantic_digest: 'x',
  ...over,
});

function setup() {
  const tx = {
    finance_payment_disputes: {
      findFirst: jest.fn().mockResolvedValue(null),
      create: jest.fn(),
      updateMany: jest.fn(),
    },
    finance_payment_dispute_events: { create: jest.fn().mockResolvedValue({}) },
    audit_logs: { create: jest.fn().mockResolvedValue({}) },
    ...auditFactsFake(),
  };
  const prisma = {
    $transaction: jest.fn((fn: (t: typeof tx) => unknown) => fn(tx)),
  };
  return { tx, svc: new FinanceDisputeService(prisma as never) };
}

beforeEach(() => {
  jest.clearAllMocks();
  (loadDisputedSettlement as jest.Mock).mockResolvedValue({
    id: 'pay1',
    organizationId: 's1',
    studentId: 'stu1',
    currency: 'KES',
    headroom: new Prisma.Decimal('100.00'),
  });
});

describe('FinanceDisputeService.open', () => {
  it('opens a dispute that holds its amount, appends an event and audits', async () => {
    const { tx, svc } = setup();
    tx.finance_payment_disputes.create.mockImplementation(async ({ data }) => ({
      ...dispute(),
      ...data,
      id: 'd1',
      version: 1,
    }));
    const out = await svc.open(T, scope, 'opener', openDto());
    expect(out).toMatchObject({
      id: 'd1',
      payment_id: 'pay1',
      amount: '10.00',
      status: 'open',
      response_deadline: '2026-03-01',
      settlement_unchanged: true,
    });
    expect(
      tx.finance_payment_disputes.create.mock.calls[0][0].data,
    ).toMatchObject({
      tenant_id: T,
      organization_id: 's1',
      payment_id: 'pay1',
      student_id: 'stu1',
      intent_id: 'i1',
      status: 'open',
      opened_by: 'opener',
      response_deadline: new Date('2026-03-01T00:00:00.000Z'),
    });
    expect(
      tx.finance_payment_dispute_events.create.mock.calls[0][0].data,
    ).toMatchObject({ kind: 'opened', dispute_id: 'd1', actor_id: 'opener' });
    expect(tx.audit_logs.create.mock.calls[0][0].data).toMatchObject({
      action: 'finance.dispute.opened',
      resource_type: 'FinancePaymentDispute',
    });
  });

  it('stores no deadline when none is given', async () => {
    const { tx, svc } = setup();
    tx.finance_payment_disputes.create.mockImplementation(async ({ data }) => ({
      ...dispute(),
      ...data,
    }));
    const out = await svc.open(
      T,
      scope,
      'opener',
      openDto({ response_deadline: undefined }),
    );
    expect(
      tx.finance_payment_disputes.create.mock.calls[0][0].data
        .response_deadline,
    ).toBeNull();
    expect(out.response_deadline).toBeNull();
  });

  it('replays an identical intent without a second effect and refuses a different request', async () => {
    const { tx, svc } = setup();
    tx.finance_payment_disputes.findFirst.mockResolvedValue(
      dispute({ semantic_digest: disputeOpenDigest(openDto()) }),
    );
    await expect(
      svc.open(T, scope, 'opener', openDto()),
    ).resolves.toMatchObject({ id: 'd1' });
    expect(
      tx.finance_payment_disputes.findFirst.mock.calls[0][0].where,
    ).toEqual({
      tenant_id: T,
      intent_id: 'i1',
      organization_id: { in: ['s1'] },
    });
    expect(tx.finance_payment_disputes.create).not.toHaveBeenCalled();
    await expect(
      svc.open(T, scope, 'opener', openDto({ amount: '11.00' })),
    ).rejects.toMatchObject({
      response: { code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST' },
    });
  });

  it('refuses a currency mismatch and an amount over the headroom', async () => {
    const { tx, svc } = setup();
    await expect(
      svc.open(T, scope, 'opener', openDto({ currency: 'USD' })),
    ).rejects.toMatchObject({ code: 'FINANCE.CURRENCY.MISMATCH' });
    await expect(
      svc.open(T, scope, 'opener', openDto({ amount: '100.01' })),
    ).rejects.toMatchObject({ code: expect.stringContaining('HEADROOM') });
    expect(tx.finance_payment_disputes.create).not.toHaveBeenCalled();
  });
});

describe('FinanceDisputeService.resolve', () => {
  it('is not found outside tenant and schools', async () => {
    const { tx, svc } = setup();
    await expect(
      svc.resolve('d1', T, scope, 'resolver', resolveDto()),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(
      tx.finance_payment_disputes.findFirst.mock.calls[0][0].where,
    ).toEqual({ id: 'd1', tenant_id: T, organization_id: { in: ['s1'] } });
  });

  it('replays the same resolution intent and refuses a different request under it', async () => {
    const { tx, svc } = setup();
    tx.finance_payment_disputes.findFirst.mockResolvedValue(
      dispute({
        status: 'won',
        resolution_intent_id: 'r1',
        resolution_digest: disputeResolveDigest('d1', resolveDto()),
      }),
    );
    await expect(
      svc.resolve('d1', T, scope, 'resolver', resolveDto()),
    ).resolves.toMatchObject({ id: 'd1', status: 'won' });
    expect(tx.finance_payment_disputes.updateMany).not.toHaveBeenCalled();
    await expect(
      svc.resolve(
        'd1',
        T,
        scope,
        'resolver',
        resolveDto({ reason: 'different' }),
      ),
    ).rejects.toMatchObject({
      response: { code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST' },
    });
  });

  it('refuses a dispute that is no longer open or at another version', async () => {
    const { tx, svc } = setup();
    tx.finance_payment_disputes.findFirst.mockResolvedValue(
      dispute({ status: 'won' }),
    );
    await expect(
      svc.resolve('d1', T, scope, 'resolver', resolveDto()),
    ).rejects.toBeInstanceOf(ConflictException);
    tx.finance_payment_disputes.findFirst.mockResolvedValue(
      dispute({ version: 2 }),
    );
    await expect(
      svc.resolve('d1', T, scope, 'resolver', resolveDto()),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('requires a resolver other than the opener, except for a withdrawal', async () => {
    const { tx, svc } = setup();
    tx.finance_payment_disputes.findFirst.mockResolvedValue(dispute());
    await expect(
      svc.resolve('d1', T, scope, 'opener', resolveDto()),
    ).rejects.toMatchObject({ code: expect.stringContaining('SEPARATION') });
    expect(tx.finance_payment_disputes.updateMany).not.toHaveBeenCalled();
    tx.finance_payment_disputes.updateMany.mockResolvedValue({ count: 1 });
    await expect(
      svc.resolve(
        'd1',
        T,
        scope,
        'opener',
        resolveDto({ outcome: 'withdrawn' }),
      ),
    ).resolves.toMatchObject({ status: 'withdrawn', version: 2 });
  });

  it('claims the transition by compare-and-set, appends the event and audits', async () => {
    const { tx, svc } = setup();
    tx.finance_payment_disputes.findFirst.mockResolvedValue(dispute());
    tx.finance_payment_disputes.updateMany.mockResolvedValue({ count: 1 });
    await expect(
      svc.resolve('d1', T, scope, 'resolver', resolveDto()),
    ).resolves.toMatchObject({ status: 'won', version: 2 });
    expect(
      tx.finance_payment_disputes.updateMany.mock.calls[0][0],
    ).toMatchObject({
      where: {
        id: 'd1',
        tenant_id: T,
        organization_id: 's1',
        status: 'open',
        version: 1,
      },
      data: {
        status: 'won',
        resolved_by: 'resolver',
        resolution_intent_id: 'r1',
        version: 2,
      },
    });
    expect(
      tx.finance_payment_dispute_events.create.mock.calls[0][0].data,
    ).toMatchObject({ kind: 'won', version: 2 });
    expect(tx.audit_logs.create.mock.calls[0][0].data.action).toBe(
      'finance.dispute.resolved',
    );
  });

  it('refuses when a concurrent decision wins the claim', async () => {
    const { tx, svc } = setup();
    tx.finance_payment_disputes.findFirst.mockResolvedValue(dispute());
    tx.finance_payment_disputes.updateMany.mockResolvedValue({ count: 0 });
    await expect(
      svc.resolve('d1', T, scope, 'resolver', resolveDto()),
    ).rejects.toThrow('This dispute changed');
    expect(tx.finance_payment_dispute_events.create).not.toHaveBeenCalled();
  });
});
