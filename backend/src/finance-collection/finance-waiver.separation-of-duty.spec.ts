import { auditFactsFake } from '../audit/integrity/testing/audit-facts.spec-helper';
import { Test } from '@nestjs/testing';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { FinanceWaiverService } from './finance-waiver.service';

/**
 * FR-020 / BP-INVOICE-WAIVER-AC-001 (separation of duty). Module suite for the
 * waiver service boundary: finance.waiver.request by a requester and
 * finance.waiver.decide by the same actor (refused) or a different one
 * (allowed). The real decision guard runs; only the Prisma client is a mock.
 */
const TENANT = '11111111-1111-4111-8111-111111111111';
const SCHOOL = '22222222-2222-4222-8222-222222222222';
const INVOICE = '33333333-3333-4333-8333-333333333333';
const STUDENT = '44444444-4444-4444-8444-444444444444';
const REQUESTER = '55555555-5555-4555-8555-555555555555';
const APPROVER = '66666666-6666-4666-8666-666666666666';
const WAIVER = 'w1';
const scope = { tenantWide: false, organizationIds: [SCHOOL] };

async function harness() {
  const tx = {
    $queryRaw: jest.fn().mockResolvedValue([{ locked: true }]),
    invoices: {
      findFirst: jest.fn().mockResolvedValue({
        id: INVOICE,
        student_id: STUDENT,
        total_amount: new Prisma.Decimal('1000.00'),
        amount_paid: new Prisma.Decimal('0.00'),
        currency: 'KES',
        status: 'sent',
        students: { organization_id: SCHOOL },
      }),
      update: jest.fn(),
      updateMany: jest.fn(),
    },
    payments: { create: jest.fn(), update: jest.fn() },
    finance_waivers: {
      findFirst: jest.fn().mockResolvedValue(requestedWaiver()),
      aggregate: jest.fn().mockResolvedValue({ _sum: { amount: null } }),
      create: jest.fn(),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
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
  const moduleRef = await Test.createTestingModule({
    providers: [
      FinanceWaiverService,
      { provide: PrismaService, useValue: prisma },
    ],
  }).compile();
  return { service: moduleRef.get(FinanceWaiverService), tx };
}

function requestedWaiver() {
  return {
    id: WAIVER,
    invoice_id: INVOICE,
    organization_id: SCHOOL,
    amount: new Prisma.Decimal('400.00'),
    currency: 'KES',
    status: 'requested',
    requested_by: REQUESTER,
    version: 1,
    decision_intent_id: null,
  };
}

const decision = {
  intent_id: '88888888-8888-4888-8888-888888888888',
  decision: 'apply' as const,
};

describe('FR-020 / BP-INVOICE-WAIVER-AC-001 separation of duty (finance.waiver.request / finance.waiver.decide)', () => {
  it('separation of duty: the requester of a waiver cannot decide it; refused with FINANCE.SEPARATION_OF_DUTIES and no state change', async () => {
    const h = await harness();

    await expect(
      h.service.decide(WAIVER, TENANT, scope, REQUESTER, decision),
    ).rejects.toMatchObject({
      response: { code: 'FINANCE.SEPARATION_OF_DUTIES' },
    });

    expect(h.tx.finance_waivers.updateMany).not.toHaveBeenCalled();
    expect(h.tx.finance_waivers.create).not.toHaveBeenCalled();
    expect(h.tx.invoices.update).not.toHaveBeenCalled();
    expect(h.tx.invoices.updateMany).not.toHaveBeenCalled();
    expect(h.tx.payments.create).not.toHaveBeenCalled();
    expect(h.tx.audit_logs.create).not.toHaveBeenCalled();
  });

  it('separation of duty: a different authorized approver decides the same requested waiver and it is applied once', async () => {
    const h = await harness();

    const result = await h.service.decide(
      WAIVER,
      TENANT,
      scope,
      APPROVER,
      decision,
    );

    expect(h.tx.finance_waivers.updateMany).toHaveBeenCalledTimes(1);
    expect(h.tx.finance_waivers.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          status: 'applied',
          decided_by: APPROVER,
        }),
      }),
    );
    expect(result).toMatchObject({ status: 'applied' });
  });
});
