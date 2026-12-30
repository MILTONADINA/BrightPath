import { FinancePaymentsController } from './finance-payments.controller';
import { FinancialController } from '../financial/financial.controller';
import { LegacySettlementDelegationService } from './legacy-settlement-delegation.service';
import type { CreatePaymentDto } from './dto/create-payment.dto';
import type { RecordPaymentDto } from '../financial/record-payment.dto';

/**
 * FR-028 R1: the two LIVE legacy record-payment routes.
 *
 * They must record a feature-18 manual settlement through the delegation and
 * must never reach the legacy `payments` writer. Both controllers are wired to
 * the REAL delegation service over a Prisma double whose `payments` delegate is
 * a spy, so "no legacy write" is asserted on the table write itself and not on
 * a stub that happens to be called instead.
 */
const TENANT = '11111111-1111-4111-8111-111111111111';
const ACTOR = '22222222-2222-4222-8222-222222222222';
const LEAF = '33333333-3333-4333-8333-333333333333';
const STUDENT = '44444444-4444-4444-8444-444444444444';
const GUARDIAN = '66666666-6666-4666-8666-666666666666';

const caller = { user: { sub: ACTOR, tenant_id: TENANT } };

const settlement = {
  id: 'settlement-1',
  kind: 'cash',
  reference_namespace: 'cash_receipt',
  reference: 'RCP-1',
  student_id: STUDENT,
  payer_ref: GUARDIAN,
  captured_on: '2026-11-10',
  money: {
    amount: '1500.00',
    amount_minor: '150000',
    currency: 'KES',
    exponent: 2,
  },
  proposed_obligation_id: null,
  unallocated: {
    amount: '1500.00',
    amount_minor: '150000',
    currency: 'KES',
    exponent: 2,
  },
  intent_id: 'intent-1',
  replayed: false,
  created_at: '2026-11-10T10:00:00.000Z',
};

function build() {
  const prisma = {
    authority_generations: { findMany: jest.fn(async () => []) },
    access_grants: {
      findMany: jest.fn(async () => [
        { id: 'grant-1', organization_id: LEAF, role: 'finance_preparer' },
      ]),
    },
    access_grant_revocations: { findMany: jest.fn(async () => []) },
    organizations: {
      findMany: jest.fn(async () => [
        { id: LEAF, type: 'school', is_active: true, archived_at: null },
      ]),
    },
    invoices: {
      findFirst: jest.fn(async () => null),
      update: jest.fn(),
      updateMany: jest.fn(),
    },
    student_guardians: {
      findMany: jest.fn(async () => [
        { guardian_id: GUARDIAN, is_primary_contact: true },
      ]),
    },
    tenants: {
      findUnique: jest.fn(async () => ({ timezone: 'UTC', currency: 'KES' })),
    },
    // The legacy writer this feature retires.
    payments: { create: jest.fn(), update: jest.fn() },
  };
  const settlements = { record: jest.fn(async () => settlement) };
  const delegation = new LegacySettlementDelegationService(
    prisma as never,
    settlements as never,
  );
  return { prisma, settlements, delegation };
}

const cashPayment = (
  overrides: Partial<CreatePaymentDto> = {},
): CreatePaymentDto => ({
  receipt_number: 'RCP-1',
  student_id: STUDENT,
  amount: '1500.00',
  payment_method: 'cash',
  payment_date: '2026-11-10',
  ...overrides,
});

const financialPayment = (
  overrides: Partial<RecordPaymentDto> = {},
): RecordPaymentDto => ({
  amount: '1500.00',
  payment_method: 'cash',
  student_id: STUDENT,
  transaction_reference: 'RCP-1',
  ...overrides,
});

describe('FR-028 R1 POST /finance/payments delegates to the ledger', () => {
  it('records one manual settlement and never inserts into payments', async () => {
    const { prisma, settlements, delegation } = build();
    const legacyWriter = { create: jest.fn() };
    const controller = new FinancePaymentsController(
      legacyWriter as never,
      delegation,
    );
    const authoritySnapshot = {
      tenantId: TENANT,
      principalId: ACTOR,
      tenantGeneration: 3n,
      principalGeneration: 4n,
    };
    const admittedCaller = { ...caller, authoritySnapshot };

    await expect(
      controller.createPayment(admittedCaller, cashPayment()),
    ).resolves.toEqual(settlement);

    expect(settlements.record).toHaveBeenCalledWith(
      {
        tenantId: TENANT,
        organizationId: LEAF,
        actorId: ACTOR,
        operationId: 'finance.settlement.record_manual',
        authoritySnapshot,
      },
      expect.objectContaining({
        kind: 'cash',
        reference: 'RCP-1',
        student_id: STUDENT,
        payer_ref: GUARDIAN,
        custody_holder_id: ACTOR,
        custody_evidence_ref: 'legacy:POST /finance/payments:RCP-1',
      }),
      'actor_user_id',
    );
    expect(legacyWriter.create).not.toHaveBeenCalled();
    expect(prisma.payments.create).not.toHaveBeenCalled();
    expect(prisma.payments.update).not.toHaveBeenCalled();
    expect(prisma.invoices.update).not.toHaveBeenCalled();
    expect(prisma.invoices.updateMany).not.toHaveBeenCalled();
  });
});

describe('FR-028 R1 POST /financial/payments delegates to the ledger', () => {
  it('records one manual settlement and never reaches the legacy financial writer', async () => {
    const { prisma, settlements, delegation } = build();
    const financialService = { recordPayment: jest.fn() };
    const controller = new FinancialController(
      financialService as never,
      delegation,
    );

    const result = await controller.recordPayment(caller, financialPayment());

    // The retired writer is asserted FIRST: a route re-pointed at it fails
    // here, not merely on a changed body.
    expect(financialService.recordPayment).not.toHaveBeenCalled();
    expect(result).toEqual(settlement);
    expect(settlements.record).toHaveBeenCalledWith(
      expect.objectContaining({ tenantId: TENANT, organizationId: LEAF }),
      expect.objectContaining({
        reference: 'RCP-1',
        student_id: STUDENT,
        custody_evidence_ref: 'legacy:POST /financial/payments:RCP-1',
      }),
      'actor_user_id',
    );
    expect(prisma.payments.create).not.toHaveBeenCalled();
    expect(prisma.payments.update).not.toHaveBeenCalled();
    expect(prisma.invoices.update).not.toHaveBeenCalled();
    expect(prisma.invoices.updateMany).not.toHaveBeenCalled();
  });
});
