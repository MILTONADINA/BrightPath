import { auditFactsFake } from '../audit/integrity/testing/audit-facts.spec-helper';
import { ConflictException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { FinanceWaiverService } from './finance-waiver.service';

/**
 * FR-020 / BP-INVOICE-WAIVER-AC-001 / US-19.5: a waiver cannot impersonate
 * payment, cannot be decided by its requester, and racing waivers cannot
 * exceed the obligation's exact outstanding value.
 */
const TENANT = '11111111-1111-4111-8111-111111111111';
const SCHOOL = '22222222-2222-4222-8222-222222222222';
const INVOICE = '33333333-3333-4333-8333-333333333333';
const STUDENT = '44444444-4444-4444-8444-444444444444';
const REQUESTER = '55555555-5555-4555-8555-555555555555';
const APPROVER = '66666666-6666-4666-8666-666666666666';
const scope = { tenantWide: false, organizationIds: [SCHOOL] };

function harness(
  opts: { total?: string; paid?: string; waived?: string } = {},
) {
  const waivers: Array<Record<string, unknown>> = [];
  const tx = {
    $queryRaw: jest.fn().mockResolvedValue([{ locked: true }]),
    invoices: {
      findFirst: jest.fn().mockResolvedValue({
        id: INVOICE,
        student_id: STUDENT,
        total_amount: new Prisma.Decimal(opts.total ?? '1000.00'),
        amount_paid: new Prisma.Decimal(opts.paid ?? '0.00'),
        currency: 'KES',
        status: 'sent',
        students: { organization_id: SCHOOL },
      }),
      update: jest.fn(),
      updateMany: jest.fn(),
    },
    payments: { create: jest.fn(), update: jest.fn() },
    finance_waivers: {
      findFirst: jest.fn().mockResolvedValue(null),
      aggregate: jest.fn().mockResolvedValue({
        _sum: { amount: opts.waived ? new Prisma.Decimal(opts.waived) : null },
      }),
      create: jest.fn(({ data }) => {
        const row = { id: 'w1', version: 1, ...data };
        waivers.push(row);
        return Promise.resolve(row);
      }),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    // US-19.5: the waiver reads the headroom shared with allocation/credit.
    aid_credits: { groupBy: jest.fn().mockResolvedValue([]) },
    ledger_allocations: {
      aggregate: jest.fn().mockResolvedValue({ _sum: { amount: null } }),
    },
    ledger_adjustments: {
      aggregate: jest.fn().mockResolvedValue({ _sum: { amount: null } }),
    },
    audit_logs: { create: jest.fn().mockResolvedValue({}) },
    ...auditFactsFake(),
  };
  const prisma = {
    $transaction: jest.fn((fn: (t: typeof tx) => unknown) => fn(tx)),
    finance_waivers: { findMany: jest.fn().mockResolvedValue([]) },
  };
  const service = new FinanceWaiverService(prisma as never);
  return { service, tx, prisma, waivers };
}

const request = {
  intent_id: '77777777-7777-4777-8777-777777777777',
  invoice_id: INVOICE,
  amount: '400.00',
  currency: 'KES',
  reason: 'Bursary committee decision',
  policy_reference: 'school-waiver-policy-v1',
};

describe('FR-020 finance waivers', () => {
  it('records a waiver as its own ledger fact and never as payment', async () => {
    const h = harness();
    const result = await h.service.request(TENANT, scope, REQUESTER, request);
    expect(result).toMatchObject({
      kind: 'waiver',
      status: 'requested',
      amount: '400.00',
    });
    expect(h.tx.invoices.update).not.toHaveBeenCalled();
    expect(h.tx.invoices.updateMany).not.toHaveBeenCalled();
    expect(h.tx.payments.create).not.toHaveBeenCalled();
    expect(h.tx.audit_logs.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.not.objectContaining({ changes: expect.anything() }),
      }),
    );
  });

  it('serialises with credits and payments under the tenant finance lock', async () => {
    const h = harness();
    await h.service.request(TENANT, scope, REQUESTER, request);
    expect(h.tx.$queryRaw).toHaveBeenCalled();
  });

  it('refuses a waiver beyond remaining headroom (paid plus waived conserved)', async () => {
    const h = harness({ total: '1000.00', paid: '300.00', waived: '400.00' });
    await expect(
      h.service.request(TENANT, scope, REQUESTER, {
        ...request,
        amount: '300.01',
      }),
    ).rejects.toMatchObject({
      response: { code: 'FINANCE.HEADROOM.EXCEEDED' },
    });
  });

  it('refuses a cross-currency waiver', async () => {
    const h = harness();
    await expect(
      h.service.request(TENANT, scope, REQUESTER, {
        ...request,
        currency: 'UGX',
      }),
    ).rejects.toMatchObject({
      response: { code: 'FINANCE.CURRENCY.MISMATCH' },
    });
  });

  it('answers not found for an obligation outside the caller school scope', async () => {
    const h = harness();
    h.tx.invoices.findFirst.mockResolvedValueOnce(null);
    await expect(
      h.service.request(TENANT, scope, REQUESTER, request),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('replays the same intent and refuses a reused intent with different content', async () => {
    const h = harness();
    await h.service.request(TENANT, scope, REQUESTER, request);
    h.tx.finance_waivers.findFirst.mockResolvedValueOnce(h.waivers[0]);
    await expect(
      h.service.request(TENANT, scope, REQUESTER, request),
    ).resolves.toMatchObject({ id: 'w1' });
    h.tx.finance_waivers.findFirst.mockResolvedValueOnce(h.waivers[0]);
    await expect(
      h.service.request(TENANT, scope, REQUESTER, {
        ...request,
        amount: '401.00',
      }),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(h.tx.finance_waivers.create).toHaveBeenCalledTimes(1);
  });

  it('refuses a decision by the requester (separation of duties)', async () => {
    const h = harness();
    h.tx.finance_waivers.findFirst.mockResolvedValueOnce({
      id: 'w1',
      invoice_id: INVOICE,
      organization_id: SCHOOL,
      amount: new Prisma.Decimal('400.00'),
      currency: 'KES',
      status: 'requested',
      requested_by: REQUESTER,
      version: 1,
      decision_intent_id: null,
    });
    await expect(
      h.service.decide('w1', TENANT, scope, REQUESTER, {
        intent_id: '88888888-8888-4888-8888-888888888888',
        decision: 'apply',
      }),
    ).rejects.toMatchObject({
      response: { code: 'FINANCE.SEPARATION_OF_DUTIES' },
    });
  });

  it('applies by a different approver only within headroom left by racing credits', async () => {
    const h = harness({ total: '1000.00', paid: '700.00' });
    h.tx.finance_waivers.findFirst.mockResolvedValueOnce({
      id: 'w1',
      invoice_id: INVOICE,
      organization_id: SCHOOL,
      amount: new Prisma.Decimal('400.00'),
      currency: 'KES',
      status: 'requested',
      requested_by: REQUESTER,
      version: 1,
      decision_intent_id: null,
    });
    await expect(
      h.service.decide('w1', TENANT, scope, APPROVER, {
        intent_id: '88888888-8888-4888-8888-888888888888',
        decision: 'apply',
      }),
    ).rejects.toMatchObject({
      response: { code: 'FINANCE.HEADROOM.EXCEEDED' },
    });
    expect(h.tx.finance_waivers.updateMany).not.toHaveBeenCalled();
  });

  it('applies with a compare-and-set on status and version', async () => {
    const h = harness();
    h.tx.finance_waivers.findFirst.mockResolvedValueOnce({
      id: 'w1',
      invoice_id: INVOICE,
      organization_id: SCHOOL,
      amount: new Prisma.Decimal('400.00'),
      currency: 'KES',
      status: 'requested',
      requested_by: REQUESTER,
      version: 1,
      decision_intent_id: null,
    });
    const out = await h.service.decide('w1', TENANT, scope, APPROVER, {
      intent_id: '88888888-8888-4888-8888-888888888888',
      decision: 'apply',
    });
    expect(out).toMatchObject({
      status: 'applied',
      version: 2,
      kind: 'waiver',
    });
    expect(h.tx.finance_waivers.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          status: 'requested',
          version: 1,
          tenant_id: TENANT,
        }),
      }),
    );
  });

  it('bounds list reads to the capability schools and 100 rows', async () => {
    const h = harness();
    await h.service.list(TENANT, scope, { limit: 100 });
    expect(h.prisma.finance_waivers.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        take: 101,
        where: expect.objectContaining({
          tenant_id: TENANT,
          organization_id: { in: [SCHOOL] },
        }),
      }),
    );
  });

  it('FR-002 FR-003 appends one chained MUTATION fact per waiver step, with ids only', async () => {
    const h = harness();
    await h.service.request(TENANT, scope, REQUESTER, request);
    h.tx.finance_waivers.findFirst.mockResolvedValueOnce({
      id: 'w1',
      invoice_id: INVOICE,
      organization_id: SCHOOL,
      amount: new Prisma.Decimal('400.00'),
      currency: 'KES',
      status: 'requested',
      requested_by: REQUESTER,
      version: 1,
      decision_intent_id: null,
    });
    await h.service.decide('w1', TENANT, scope, APPROVER, {
      intent_id: '88888888-8888-4888-8888-888888888888',
      decision: 'apply',
    });
    const facts = h.tx.audit_facts.create.mock.calls.map(
      ([arg]: [{ data: Record<string, unknown> }]) => arg.data,
    );
    expect(
      facts.map((f: Record<string, unknown>) => f.catalogue_operation_id),
    ).toEqual(['finance.waiver.request', 'finance.waiver.decide']);
    for (const fact of facts) {
      expect(fact).toMatchObject({
        tenant_id: TENANT,
        organization_id: SCHOOL,
        fact_class: 'MUTATION',
        target_ref: 'FinanceWaiver:w1',
      });
      const text = JSON.stringify(fact, (_k, v: unknown) =>
        typeof v === 'bigint' ? v.toString() : v,
      );
      expect(text).not.toContain('400.00');
      expect(text).not.toContain('Bursary');
    }
  });

  it('FR-003 a failed chained fact fails the waiver request', async () => {
    const h = harness();
    h.tx.audit_facts.create.mockRejectedValueOnce(new Error('fact down'));
    await expect(
      h.service.request(TENANT, scope, REQUESTER, request),
    ).rejects.toMatchObject({ response: { code: 'AUDIT.WRITE.FAILED' } });
  });
});
