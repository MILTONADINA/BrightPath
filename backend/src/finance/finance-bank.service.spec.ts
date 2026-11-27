import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { FinanceBankService } from './finance-bank.service';
import * as invoiceHelper from './finance-gateway-invoice.helper';
import * as idempotency from './pending-payment-idempotency.helper';
import * as tz from '../common/tenant-timezone.util';
import type { PrismaService } from '../prisma/prisma.service';
import type { EncryptionService } from '../common/encryption.service';
import {
  FixtureProvider,
  approvingFixtureEntitlements,
} from '../common/fixtures/provider-operation-fixture-provider';
import {
  type ProviderOperationFakePrisma,
  createProviderOperationFakePrisma,
} from '../common/fixtures/provider-operation-fake-prisma';
import type { ProviderOperationGrantTable } from '../common/capabilities/provider-money-messages-identity.capabilities';
import {
  type MoneyOperation,
  type OperationState,
  OPERATION_STATE_MACHINES,
  canTransition,
} from '../common/graph-provider-money-messages-identity-policy-helper';
import { ProviderMoneyMessagesIdentityService } from './provider-money-messages-identity.service';
import { ProviderOperationsReadService } from './provider-operations-read.service';
import type { ProviderOperationActor } from './provider-money-messages-identity.helper';
import { verifiedMerchantBindings } from './merchant-binding.spec-helper';

jest.mock('./finance-gateway-invoice.helper', () => ({
  resolveLockedChargeContext: jest.fn(),
  isValidChargeAmount: jest.fn(),
  lockAndAssertCallerLinkedToInvoiceStudent: jest.fn(),
}));
jest.mock('./pending-payment-idempotency.helper', () => ({
  findRecentPendingPayment: jest.fn(),
  reserveInvoicePaymentAttempt: jest.fn(),
  waitForWinningPendingPayment: jest.fn(),
}));
jest.mock('../common/tenant-timezone.util', () => ({
  resolveTenantLocalDate: jest.fn(),
}));
jest.mock('./finance-exact-relation-guard.helper', () => ({
  lockAndAssertInvoiceRelations: jest.fn().mockResolvedValue(undefined),
  lockAndAssertPaymentRelations: jest.fn().mockResolvedValue(undefined),
}));

const INV = '11111111-1111-1111-1111-111111111111';

describe('FinanceBankService', () => {
  let service: FinanceBankService;
  // FR-014 (feature 75): a bank intent binds to school-1's one verified
  // bank-transfer merchant before any reservation or write.
  const merchant = verifiedMerchantBindings({
    tenantId: 'tenant-1',
    organizationId: 'school-1',
    bindings: [
      {
        gateway: 'bank_transfer',
        environment: 'production',
        accountRef: 'BANK-ACCT-1',
      },
    ],
  });
  const prisma = {
    profiles: { findUnique: jest.fn() },
    invoices: { findFirst: jest.fn() },
    payments: { create: jest.fn() },
    ...merchant,
    $transaction: jest.fn((work: (tx: unknown) => unknown) => work(prisma)),
  };

  const resolveLockedChargeContext =
    invoiceHelper.resolveLockedChargeContext as jest.Mock;
  const isValidChargeAmount = invoiceHelper.isValidChargeAmount as jest.Mock;
  const assertLinked =
    invoiceHelper.lockAndAssertCallerLinkedToInvoiceStudent as jest.Mock;
  const findRecentPendingPayment =
    idempotency.findRecentPendingPayment as jest.Mock;
  const reserveInvoicePaymentAttempt =
    idempotency.reserveInvoicePaymentAttempt as jest.Mock;
  const waitForWinningPendingPayment =
    idempotency.waitForWinningPendingPayment as jest.Mock;
  const resolveTenantLocalDate = tz.resolveTenantLocalDate as jest.Mock;

  const dto = {
    payment_reference: INV,
    amount: 500,
    payment_method: 'bank_transfer',
  };

  beforeEach(() => {
    jest.clearAllMocks();
    service = new FinanceBankService(prisma as never);
    prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 'tenant-1' });
    resolveLockedChargeContext.mockResolvedValue({
      studentId: 'student-9',
      balance: 800,
      currency: 'KES',
      organizationId: 'school-1',
    });
    isValidChargeAmount.mockReturnValue(true);
    assertLinked.mockResolvedValue(undefined);
    findRecentPendingPayment.mockResolvedValue(null);
    reserveInvoicePaymentAttempt.mockResolvedValue({
      key: 'attempt-key',
      token: 'attempt-token',
      tenantId: 'tenant-1',
    });
    waitForWinningPendingPayment.mockResolvedValue(null);
    resolveTenantLocalDate.mockResolvedValue(new Date('2026-07-14'));
    prisma.invoices.findFirst.mockResolvedValue({
      student_id: 'student-9',
      organization_id: 'school-1',
      total_amount: 1000,
      amount_paid: 200,
      status: 'partial',
      currency: 'KES',
    });
    prisma.payments.create.mockResolvedValue({ id: 'pay-1' });
  });

  it('REGRESSION: stamps the payment with the INVOICE currency, not the KES default', async () => {
    // Same omission as bank-transfer.service.ts — payments.currency defaults to
    // KES, so a non-KES invoice was settled by a row claiming KES.
    // This suite mocks the charge-context helper rather than Prisma directly.
    resolveLockedChargeContext.mockResolvedValue({
      studentId: 'student-9',
      balance: 800,
      currency: 'ngn',
      organizationId: 'school-1',
    });
    prisma.invoices.findFirst.mockResolvedValue({
      student_id: 'student-9',
      organization_id: 'school-1',
      total_amount: 1000,
      amount_paid: 200,
      status: 'partial',
      currency: 'ngn',
    });

    await service.bankInitiate('u1', dto as never);

    expect(prisma.payments.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ currency: 'NGN' }),
      }),
    );
  });

  it('FR-014: refuses a bank intent for an invoice with no verified school merchant', async () => {
    resolveLockedChargeContext.mockResolvedValue({
      studentId: 'student-9',
      balance: 800,
      currency: 'KES',
      organizationId: 'school-other',
    });

    await expect(service.bankInitiate('u1', dto as never)).rejects.toThrow(
      'Payment initiation is not bound to a verified merchant for this school',
    );
    expect(reserveInvoicePaymentAttempt).not.toHaveBeenCalled();
    expect(prisma.payments.create).not.toHaveBeenCalled();
  });

  it('throws when the caller has no tenant', async () => {
    prisma.profiles.findUnique.mockResolvedValue(null);
    await expect(service.bankInitiate('u1', dto)).rejects.toBeInstanceOf(
      NotFoundException,
    );
    expect(prisma.payments.create).not.toHaveBeenCalled();
  });

  it('throws when the invoice is not in the tenant', async () => {
    resolveLockedChargeContext.mockResolvedValue(null);
    await expect(service.bankInitiate('u1', dto)).rejects.toBeInstanceOf(
      NotFoundException,
    );
    expect(prisma.payments.create).not.toHaveBeenCalled();
  });

  it('rejects an amount above the invoice balance (anchored server-side)', async () => {
    isValidChargeAmount.mockReturnValue(false);
    await expect(service.bankInitiate('u1', dto)).rejects.toBeInstanceOf(
      BadRequestException,
    );
    expect(isValidChargeAmount).toHaveBeenCalledWith(500, 800);
    expect(prisma.payments.create).not.toHaveBeenCalled();
  });

  it('enforces the parent/student ownership check before writing', async () => {
    assertLinked.mockRejectedValue(new Error('forbidden'));
    await expect(service.bankInitiate('u1', dto)).rejects.toBeTruthy();
    expect(assertLinked).toHaveBeenCalled();
    expect(prisma.payments.create).not.toHaveBeenCalled();
  });

  it('checks foreign-family authority before evaluating the protected balance', async () => {
    const forbidden = new Error('foreign family');
    assertLinked.mockRejectedValue(forbidden);
    isValidChargeAmount.mockReturnValue(false);

    await expect(service.bankInitiate('u1', dto)).rejects.toBe(forbidden);
    expect(isValidChargeAmount).not.toHaveBeenCalled();
    expect(prisma.payments.create).not.toHaveBeenCalled();
  });

  it('short-circuits to an existing pending row (idempotent)', async () => {
    findRecentPendingPayment.mockResolvedValue({
      id: 'existing',
      payment_reference: 'BANK-x',
    });
    const res = await service.bankInitiate('u1', dto);
    expect(res).toEqual({ id: 'existing' });
    expect(reserveInvoicePaymentAttempt).toHaveBeenCalledTimes(1);
    expect(
      reserveInvoicePaymentAttempt.mock.invocationCallOrder[0],
    ).toBeLessThan(findRecentPendingPayment.mock.invocationCallOrder[0]);
    expect(prisma.payments.create).not.toHaveBeenCalled();
  });

  it('returns the winning row when two bank initiations race', async () => {
    let publishWinner!: (payment: { id: string }) => void;
    const winnerVisible = new Promise<{ id: string }>((resolve) => {
      publishWinner = resolve;
    });
    reserveInvoicePaymentAttempt
      .mockResolvedValueOnce({
        key: 'attempt-key',
        token: 'winner-token',
        tenantId: 'tenant-1',
      })
      .mockResolvedValueOnce(null);
    waitForWinningPendingPayment.mockImplementation(() => winnerVisible);
    prisma.payments.create.mockImplementation(async () => {
      const payment = { id: 'pay-winner' };
      publishWinner(payment);
      return payment;
    });

    const [winner, loser] = await Promise.all([
      service.bankInitiate('u1', dto),
      service.bankInitiate('u1', dto),
    ]);

    expect(winner).toEqual({ id: 'pay-winner' });
    expect(loser).toEqual({ id: 'pay-winner' });
    expect(prisma.payments.create).toHaveBeenCalledTimes(1);
  });

  it('preserves another gateway reservation and fails closed without its bank row', async () => {
    reserveInvoicePaymentAttempt.mockResolvedValue(null);

    await expect(service.bankInitiate('u1', dto)).rejects.toBeInstanceOf(
      ConflictException,
    );

    expect(waitForWinningPendingPayment).toHaveBeenCalledWith(
      prisma,
      expect.objectContaining({
        invoiceId: INV,
        paymentMethod: 'bank_transfer',
      }),
    );
    expect(prisma.payments.create).not.toHaveBeenCalled();
  });

  it('propagates a local write failure so the enclosing transaction rolls back', async () => {
    const error = new Error('write failed');
    prisma.payments.create.mockRejectedValue(error);

    await expect(service.bankInitiate('u1', dto)).rejects.toBe(error);

    expect(prisma.payments.create).toHaveBeenCalledTimes(1);
  });

  it('writes a pending bank_transfer row anchored to the invoice + derived student', async () => {
    const res = await service.bankInitiate('u1', {
      ...dto,
      description: 'via Equity',
      tenant_id: 'CLIENT-IGNORED',
    });
    expect(res).toEqual({ id: 'pay-1' });
    const data = prisma.payments.create.mock.calls[0][0].data;
    expect(data).toMatchObject({
      tenant_id: 'tenant-1', // JWT tenant, NOT the client body
      invoice_id: INV,
      student_id: 'student-9', // derived from invoice
      organization_id: 'school-1', // derived from that same invoice
      amount: 500,
      payment_method: 'bank_transfer',
      status: 'pending',
      notes: 'via Equity',
    });
    // unique per-tenant reference + receipt (not the invoice id)
    expect(data.payment_reference).toMatch(/^BANK-/);
    expect(data.receipt_number).toBe(data.payment_reference);
    expect(data.payment_date).toBeInstanceOf(Date);
  });

  it('uses the same transaction client for derive, authorization, reservation, replay, and write', async () => {
    const tx = {
      invoices: prisma.invoices,
      payments: prisma.payments,
      ...merchant,
    };
    prisma.$transaction.mockImplementationOnce(
      (work: (client: unknown) => unknown) => work(tx),
    );

    await service.bankInitiate('u1', dto);

    expect(resolveLockedChargeContext).toHaveBeenCalledWith(
      tx,
      'tenant-1',
      INV,
    );
    expect(assertLinked).toHaveBeenCalledWith(
      tx,
      'u1',
      'tenant-1',
      expect.objectContaining({ studentId: 'student-9' }),
      undefined,
    );
    expect(reserveInvoicePaymentAttempt).toHaveBeenCalledWith(
      tx,
      expect.objectContaining({ invoiceId: INV }),
    );
    expect(findRecentPendingPayment).toHaveBeenCalledWith(
      tx,
      expect.objectContaining({ invoiceId: INV }),
    );
    expect(merchant.merchant_bindings.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          tenant_id: 'tenant-1',
          organization_id: 'school-1',
        }),
      }),
    );
  });
});

// ---------------------------------------------------------------------------
// Feature 75 D3 anchor (PRODUCT-D3-BPB-PROVIDER-MONEY-MESSAGES-IDENTITY,
// BP-BLUEPRINT-0450-PAYOUT-AC-001; FR-003, FR-004, FR-009). A payout is its
// own admitted provider operation (bank-side money out). It runs through the
// real provider-operation service with maker-checker approval, an isolated
// FixtureProvider and the fake store; none of the bank-collection helpers
// mocked above are on this path.
// ---------------------------------------------------------------------------
const P75_TENANT = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const P75_SCHOOL = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const P75_GRANTS: ProviderOperationGrantTable = {
  'finance.payout.create': ['finance'],
  'finance.payout.approve': ['finance'],
  'finance.operation.read': ['finance'],
  'finance.operation.reconcile': ['finance'],
};
const p75Actor = (userId: string): ProviderOperationActor => ({
  tenantId: P75_TENANT,
  userId,
  roleRows: [{ role: 'finance', organization_id: null }],
  scope: { tenantWide: true, organizationIds: [] },
});
const P75_PREPARER = p75Actor('dddddddd-dddd-4ddd-8ddd-dddddddddddd');
const P75_APPROVER = p75Actor('eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee');
let p75Seq = 0;
const p75Uuid = (): string => {
  p75Seq += 1;
  return `f3f3f3f3-f3f3-4f3f-8f3f-${p75Seq.toString(16).padStart(12, 'f')}`;
};

function p75Setup(enabled: MoneyOperation[]) {
  const db = createProviderOperationFakePrisma();
  for (const operation of enabled) {
    db.provider_operation_decisions.rows.push({
      id: `dec-${operation}-${p75Uuid()}`,
      tenant_id: P75_TENANT,
      organization_id: P75_SCHOOL,
      family: 'MONEY',
      operation,
      provider: 'fixture',
      product_version: 'fixture-1',
      account_ref: 'acct-1',
      environment: 'SANDBOX',
      country: 'KE',
      currency: 'KES',
      evidence_digest: 'fixture',
      valid_from: new Date('2026-01-01T00:00:00Z'),
      valid_to: new Date('2099-01-01T00:00:00Z'),
      revoked_at: null,
    });
  }
  const fixture = new FixtureProvider();
  const encryption = {
    encrypt: (v: string) => `ciphertext:${v.length}`,
  } as unknown as EncryptionService;
  const prisma = db as unknown as PrismaService;
  return {
    db,
    fixture,
    service: new ProviderMoneyMessagesIdentityService(
      prisma,
      encryption,
      fixture,
      P75_GRANTS,
      approvingFixtureEntitlements(),
    ),
    reads: new ProviderOperationsReadService(
      prisma,
      encryption,
      fixture,
      P75_GRANTS,
    ),
  };
}

const p75PayoutDto = (intent_id = p75Uuid()) => ({
  intent_id,
  organization_id: P75_SCHOOL,
  provider: 'fixture',
  account_ref: 'acct-1',
  environment: 'SANDBOX' as const,
  country: 'KE',
  amount_minor: '50000',
  currency: 'KES',
  recipient_ref: 'rcpt-supplier-1',
});

/** The effect's recorded path, asserting every step is a declared transition. */
function p75Path(
  db: ProviderOperationFakePrisma,
  effectId: string,
): OperationState[] {
  const declared = Object.keys(OPERATION_STATE_MACHINES.PAYOUT);
  const rows = db.operation_effect_transitions.rows
    .filter((r) => r.effect_ref === effectId)
    .sort((a, b) => (a.sequence as number) - (b.sequence as number));
  let previous: OperationState | null = null;
  for (const row of rows) {
    const to = row.to_state as OperationState;
    expect(declared).toContain(to);
    expect(row.from_state ?? null).toBe(previous);
    if (previous !== null)
      expect(canTransition('PAYOUT', previous, to)).toBe(true);
    previous = to;
  }
  return rows.map((r) => r.to_state as OperationState);
}

describe('FinanceBankService', () => {
  it('payout advances only through declared states, keeps identity after response loss and denies before effect when only collection is enabled', async () => {
    // 1. A valid payout is REQUESTED by a preparer and dispatched only after a
    //    different approver approves it, through declared states only.
    const ok = p75Setup(['PAYOUT']);
    ok.fixture.setScript({ PAYOUT: 'SUCCEEDED' });
    const requested = await ok.service.createPayout(
      P75_PREPARER,
      p75PayoutDto(),
    );
    expect(requested.state).toBe('REQUESTED');
    expect(ok.fixture.calls).toHaveLength(0);
    const approved = await ok.service.approvePayout(
      P75_APPROVER,
      requested.id,
      {
        intent_id: p75Uuid(),
      },
    );
    expect(approved).toMatchObject({
      id: requested.id,
      effect_id: requested.effect_id,
      state: 'SUCCEEDED',
    });
    expect(p75Path(ok.db, requested.effect_id as string)).toEqual([
      'REQUESTED',
      'AWAITING_PROVIDER',
      'SUCCEEDED',
    ]);
    expect(ok.db.payouts.rows).toEqual([
      expect.objectContaining({
        tenant_id: P75_TENANT,
        organization_id: P75_SCHOOL,
        operation_effect_id: requested.effect_id,
        amount_minor: 50000n,
        currency: 'KES',
        status: 'SUCCEEDED',
      }),
    ]);

    // 2. The provider response is lost after send: the payout stays unknown,
    //    re-sending the same request (same intent_id) and re-approving return
    //    the original payout, nothing is resent, and a query reconciles it.
    const lost = p75Setup(['PAYOUT']);
    lost.fixture.setScript({ PAYOUT: 'TIMEOUT_AFTER_SEND' });
    const dto = p75PayoutDto();
    const pending = await lost.service.createPayout(P75_PREPARER, dto);
    const sent = await lost.service.approvePayout(P75_APPROVER, pending.id, {
      intent_id: p75Uuid(),
    });
    expect(sent.state).toBe('INDETERMINATE');
    for (let i = 0; i < 10; i += 1) {
      const again = await lost.service.createPayout(P75_PREPARER, dto);
      expect(again).toMatchObject({
        id: pending.id,
        effect_id: pending.effect_id,
        state: 'INDETERMINATE',
      });
      await lost.service.approvePayout(P75_APPROVER, pending.id, {
        intent_id: p75Uuid(),
      });
    }
    lost.fixture.setQueryOutcome('SUCCEEDED');
    const reconciled = await lost.reads.reconcile(P75_APPROVER, pending.id);
    expect(reconciled).toMatchObject({
      id: pending.id,
      effect_id: pending.effect_id,
      state: 'SUCCEEDED',
    });
    expect(lost.fixture.dispatchCount('PAYOUT')).toBe(1);
    expect(lost.db.operation_intents.rows).toHaveLength(1);
    expect(lost.db.operation_effects.rows).toHaveLength(1);
    expect(lost.db.payouts.rows).toHaveLength(1);
    expect(p75Path(lost.db, pending.effect_id as string)).toEqual([
      'REQUESTED',
      'AWAITING_PROVIDER',
      'INDETERMINATE',
      'SUCCEEDED',
    ]);

    // 3. A stale client calling payout on a collection-only configuration is
    //    denied before effect, with an audit fact (Edge Cases).
    const collectionOnly = p75Setup(['COLLECTION', 'REFUND']);
    await expect(
      collectionOnly.service.createPayout(P75_PREPARER, p75PayoutDto()),
    ).rejects.toMatchObject({ code: 'PROVIDER.OPERATION.NOT_ADMITTED' });
    expect(collectionOnly.fixture.calls).toHaveLength(0);
    expect(collectionOnly.db.operation_intents.rows).toHaveLength(0);
    expect(collectionOnly.db.operation_effects.rows).toHaveLength(0);
    expect(collectionOnly.db.payouts.rows).toHaveLength(0);
    expect(collectionOnly.db.audit_logs.rows.map((r) => r.action)).toEqual([
      'operation.admission.denied',
    ]);
  });
});
