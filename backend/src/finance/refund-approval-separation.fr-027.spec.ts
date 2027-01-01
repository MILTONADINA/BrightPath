import { Prisma } from '@prisma/client';
import { decidePendingRefund } from './refund-decision.helper';
import {
  dispatchProviderRefund,
  requireProviderRefundAdmission,
} from '../finance-collection/provider/provider-refund.helper';
import { ProviderAdmissionService } from '../finance-collection/provider/provider-admission.service';
import type { ProviderOperationAdmission } from '../finance-collection/provider/provider-admission.register';

jest.mock('./refund-row-lock.helper', () => ({
  lockRefundRow: jest.fn().mockResolvedValue(undefined),
}));
jest.mock('./refund-relation-identity.helper', () => ({
  assertRefundRelationIdentity: jest.fn(),
}));
jest.mock('./refund-claim', () => ({
  claimPendingRefund: jest
    .fn()
    .mockResolvedValue({ id: 'r1', status: 'approved' }),
}));

/** FR-027 / BP-PAYMENT-REFUND-AC-001: the approver differs from the requester. */
const TENANT = '11111111-1111-4111-8111-111111111111';
const REQUESTER = '55555555-5555-4555-8555-555555555555';
const APPROVER = '66666666-6666-4666-8666-666666666666';
const SCHOOL = '22222222-2222-4222-8222-222222222222';

type Opts = {
  payment?: Record<string, unknown> | null;
  otherRefunds?: string;
  reversed?: string;
  disputed?: string;
  linked?: Record<string, unknown> | null;
  allocated?: string;
};

function prismaWith(refund: Record<string, unknown>, opts: Opts = {}) {
  const sum = (v?: string) => ({
    _sum: { amount: v ? new Prisma.Decimal(v) : null },
  });
  const rows = (v?: string) =>
    v ? [{ amount: new Prisma.Decimal(v), currency: 'KES' }] : [];
  const tx = {
    $queryRaw: jest.fn().mockResolvedValue([{ id: 'p1' }]),
    refunds: {
      findFirst: jest.fn().mockResolvedValue(refund),
      aggregate: jest.fn().mockResolvedValue(sum(opts.otherRefunds)),
      findMany: jest.fn().mockResolvedValue(rows(opts.otherRefunds)),
    },
    // Source-payment holds: refunds, applied reversals and fund allocations.
    alumni_fund_allocations: {
      aggregate: jest.fn().mockResolvedValue({ _sum: { amount_minor: null } }),
    },
    payments: {
      findFirst: jest.fn().mockResolvedValue(
        opts.payment === undefined
          ? {
              id: 'p1',
              amount: new Prisma.Decimal('500.00'),
              currency: 'KES',
              status: 'completed',
              payment_method: 'cash',
              metadata: null,
              students: { organization_id: SCHOOL },
            }
          : opts.payment,
      ),
    },
    payment_reversals: {
      aggregate: jest.fn().mockResolvedValue(sum(opts.reversed)),
      findMany: jest.fn().mockResolvedValue(rows(opts.reversed)),
    },
    finance_payment_disputes: {
      aggregate: jest.fn().mockResolvedValue(sum(opts.disputed)),
    },
    collection_settlements: {
      findFirst: jest.fn().mockResolvedValue(opts.linked ?? null),
    },
    ledger_allocations: {
      aggregate: jest.fn(({ where }: { where: { kind: string } }) =>
        Promise.resolve(
          where.kind === 'allocate' ? sum(opts.allocated) : sum(),
        ),
      ),
    },
    ledger_adjustments: {
      aggregate: jest.fn().mockResolvedValue(sum()),
      findMany: jest.fn().mockResolvedValue([]),
    },
    ledger_corrections: {
      aggregate: jest.fn().mockResolvedValue({ _sum: { amount_minor: null } }),
    },
    audit_logs: { create: jest.fn().mockResolvedValue({}) },
  };
  return {
    tx,
    prisma: {
      $transaction: jest.fn((fn: (t: typeof tx) => unknown) => fn(tx)),
    },
  };
}

const pending = {
  id: 'r1',
  payment_id: 'p1',
  amount: new Prisma.Decimal('200.00'),
  currency: 'KES',
  status: 'pending',
  reason: 'Overpayment',
  requested_by: REQUESTER,
  payments: { student_id: 's1' },
};

const approve = (prisma: unknown) =>
  decidePendingRefund(prisma as never, {
    id: 'r1',
    tenantId: TENANT,
    approverId: APPROVER,
    status: 'approved',
  });

const STALE = { response: { code: 'FINANCE.REFUND.APPROVAL_STALE' } };

describe('FR-027 refund approval separation of duties', () => {
  it('refuses approval by the requester', async () => {
    const { prisma } = prismaWith(pending);
    await expect(
      decidePendingRefund(prisma as never, {
        id: 'r1',
        tenantId: TENANT,
        approverId: REQUESTER,
        status: 'approved',
      }),
    ).rejects.toMatchObject({
      response: { code: 'FINANCE.SEPARATION_OF_DUTIES' },
    });
  });

  it('allows approval by a different actor', async () => {
    const { prisma } = prismaWith(pending);
    await expect(
      decidePendingRefund(prisma as never, {
        id: 'r1',
        tenantId: TENANT,
        approverId: APPROVER,
        status: 'approved',
      }),
    ).resolves.toMatchObject({ status: 'approved' });
  });

  it('still lets the requester withdraw by rejection', async () => {
    const { prisma } = prismaWith(pending);
    await expect(
      decidePendingRefund(prisma as never, {
        id: 'r1',
        tenantId: TENANT,
        approverId: REQUESTER,
        status: 'rejected',
      }),
    ).resolves.toBeDefined();
  });

  it('keeps the free-text rejection reason out of the decision audit (FR-004)', async () => {
    const { prisma, tx } = prismaWith(pending);
    await decidePendingRefund(prisma as never, {
      id: 'r1',
      tenantId: TENANT,
      approverId: APPROVER,
      status: 'rejected',
      reason: 'Parent phoned about a family matter',
    });
    const written = JSON.stringify(tx.audit_logs.create.mock.calls[0][0]);
    expect(written).not.toContain('family matter');
    expect(written).not.toContain('200.00');
  });
});

describe('FR-027 stale approval is refused under the row lock', () => {
  it('approves when the requested amount still fits the refundable headroom', async () => {
    const { prisma } = prismaWith(pending, { otherRefunds: '300.00' });
    await expect(approve(prisma)).resolves.toMatchObject({
      status: 'approved',
    });
  });

  it('refuses when a concurrent refund consumed the headroom since the request', async () => {
    const { prisma, tx } = prismaWith(pending, { otherRefunds: '300.01' });
    await expect(approve(prisma)).rejects.toMatchObject(STALE);
    // The refund under decision never reserves against itself.
    expect(tx.refunds.aggregate.mock.calls[0][0].where.id).toEqual({
      not: 'r1',
    });
    expect(tx.audit_logs.create).not.toHaveBeenCalled();
  });

  it('refuses when an applied reversal or an open dispute reduced the headroom', async () => {
    const reversed = prismaWith(pending, { reversed: '400.00' });
    await expect(approve(reversed.prisma)).rejects.toMatchObject(STALE);
    const disputed = prismaWith(pending, { disputed: '350.00' });
    await expect(approve(disputed.prisma)).rejects.toMatchObject(STALE);
  });

  it('refuses when the source payment changed state or currency', async () => {
    const base = {
      id: 'p1',
      amount: new Prisma.Decimal('500.00'),
      currency: 'KES',
      status: 'completed',
      payment_method: 'cash',
      metadata: null,
      students: { organization_id: SCHOOL },
    };
    for (const payment of [
      { ...base, status: 'reversed' },
      { ...base, currency: 'TZS' },
      null,
    ]) {
      const { prisma } = prismaWith(pending, { payment });
      await expect(approve(prisma)).rejects.toMatchObject(STALE);
    }
  });

  it('a linked ledger settlement bounds the headroom by its unallocated value', async () => {
    const linked = {
      id: 'ls1',
      tenant_id: TENANT,
      organization_id: SCHOOL,
      student_id: 's1',
      payer_ref: null,
      amount: new Prisma.Decimal('500.00'),
      currency: 'KES',
      state: 'manual',
      origin: 'manual',
      source_payment_id: 'p1',
      provider_account_ref: null,
    };
    const fits = prismaWith(pending, { linked, allocated: '300.00' });
    await expect(approve(fits.prisma)).resolves.toMatchObject({
      status: 'approved',
    });
    const over = prismaWith(pending, { linked, allocated: '300.01' });
    await expect(approve(over.prisma)).rejects.toMatchObject(STALE);
    const notConclusive = prismaWith(pending, {
      linked: { ...linked, state: 'indeterminate' },
    });
    await expect(approve(notConclusive.prisma)).rejects.toMatchObject(STALE);
  });
});

describe('FR-027 provider refund admission and outcome', () => {
  const entry = (
    kind: ProviderOperationAdmission['kind'],
  ): ProviderOperationAdmission => ({
    catalogue_operation_id: 'op-1',
    kind,
    country: 'KE',
    currency: 'KES',
    product: 'sandbox-product',
    version: 'v1',
    merchant_account_ref: 'acct-1',
    mode: 'sandbox',
    tenant_id: TENANT,
    organization_id: SCHOOL,
    adapter_id: 'sandbox',
    credential_custody_ref: 'custody-1',
    approval_ref: 'approval-1',
    runbook_ref: 'runbook-1',
    alert_ref: 'alert-1',
    disabled: false,
  });
  const adapters = (initiate: jest.Mock) => ({
    resolve: jest.fn(() => ({
      adapter_id: 'sandbox',
      mode: 'sandbox',
      initiate,
    })),
  });

  it('an inbound-collection admission alone denies a refund', () => {
    const service = new ProviderAdmissionService(
      adapters(jest.fn()) as never,
      [entry('inbound_collection')],
      () => true,
    );
    expect(() => requireProviderRefundAdmission(service, 'op-1')).toThrow(
      expect.objectContaining({ code: 'FINANCE.PROVIDER.NOT_ADMITTED' }),
    );
  });

  it('the default empty register and the pending refund row deny every refund', () => {
    const service = new ProviderAdmissionService(adapters(jest.fn()) as never);
    expect(() => requireProviderRefundAdmission(service, 'op-1')).toThrow(
      expect.objectContaining({ code: 'FINANCE.PROVIDER.NOT_ADMITTED' }),
    );
    const pendingRow = new ProviderAdmissionService(
      adapters(jest.fn()) as never,
      [entry('refund')],
    );
    expect(() => requireProviderRefundAdmission(pendingRow, 'op-1')).toThrow(
      expect.objectContaining({ code: 'FINANCE.PROVIDER.NOT_ADMITTED' }),
    );
  });

  it('a provider acceptance or timeout stays indeterminate, never succeeded', async () => {
    const accepted = jest
      .fn()
      .mockResolvedValue({ kind: 'accepted', provider_reference: 'pr-1' });
    const service = new ProviderAdmissionService(
      adapters(accepted) as never,
      [entry('refund')],
      () => true,
    );
    const admitted = requireProviderRefundAdmission(service, 'op-1');
    const sent = await dispatchProviderRefund(admitted, {
      effect_id: 'e1',
      amount: '200.00',
      currency: 'KES',
    });
    expect(sent.state).toBe('indeterminate');
    const timeout = jest.fn().mockRejectedValue(new Error('ETIMEDOUT'));
    const lost = await dispatchProviderRefund(
      { ...admitted, adapter: { ...admitted.adapter, initiate: timeout } },
      { effect_id: 'e1', amount: '200.00', currency: 'KES' },
    );
    expect(lost).toEqual({ state: 'indeterminate', provider_reference: null });
    expect(['succeeded', 'paid']).not.toContain(lost.state);
  });
});

describe('BP-PAYMENT-REFUND-001 FR-027 request, approve and reconcile one exact refund', () => {
  it('BP-PAYMENT-REFUND-001 FR-027 an approval that exactly fits the headroom claims the refund once for a different approver under the tenant, while one cent over, an already decided refund and the requester each claim nothing', async () => {
    const { claimPendingRefund } = jest.requireMock('./refund-claim') as {
      claimPendingRefund: jest.Mock;
    };
    claimPendingRefund.mockClear();
    const fit = prismaWith(pending, { otherRefunds: '300.00' });
    await expect(approve(fit.prisma)).resolves.toMatchObject({
      status: 'approved',
    });
    expect(claimPendingRefund).toHaveBeenCalledTimes(1);
    expect(claimPendingRefund.mock.calls[0][2]).toBe(TENANT);
    expect(claimPendingRefund.mock.calls[0][3]).toMatchObject({
      status: 'approved',
      approved_by: APPROVER,
    });
    expect(fit.tx.refunds.findFirst.mock.calls[0][0].where).toMatchObject({
      id: 'r1',
      tenant_id: TENANT,
    });
    expect(fit.tx.audit_logs.create).toHaveBeenCalledTimes(1);

    claimPendingRefund.mockClear();
    const over = prismaWith(pending, { otherRefunds: '300.01' });
    await expect(approve(over.prisma)).rejects.toMatchObject(STALE);
    const decided = prismaWith({ ...pending, status: 'approved' });
    await expect(approve(decided.prisma)).rejects.toThrow(
      /Only pending refunds/,
    );
    const self = prismaWith(pending);
    await expect(
      decidePendingRefund(self.prisma as never, {
        id: 'r1',
        tenantId: TENANT,
        approverId: REQUESTER,
        status: 'approved',
      }),
    ).rejects.toMatchObject({
      response: { code: 'FINANCE.SEPARATION_OF_DUTIES' },
    });
    expect(claimPendingRefund).not.toHaveBeenCalled();
    for (const p of [over, decided, self])
      expect(p.tx.audit_logs.create).not.toHaveBeenCalled();
  });
});
