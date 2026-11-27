import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Prisma } from '@prisma/client';
import { writeFinanceLegacyAudit } from '../finance/finance-legacy-audit.helper';
import { writeFeePolicyAudit } from '../finance/fee-policy-publish.helper';
import { decidePendingRefund } from '../finance/refund-decision.helper';
import { applyCreditNoteRedemption } from '../finance/credit-note-redemption.helper';
import { writeFinanceCollectionAudit } from './fee-policy/finance-collection-audit.helper';
import { writeAdjustmentAudit } from './finance-collection-intent.helper';
import { FinanceDisputeService } from './finance-dispute.service';
import { FinanceWaiverService } from './finance-waiver.service';
import { writeLedgerAudit } from './ledger/ledger-audit.helper';
import { FinanceLedgerAllocationService } from './ledger/ledger-allocation.service';
import { FinanceLedgerCreditService } from './ledger/ledger-credit.service';
import { FinanceLedgerReversalService } from './ledger/ledger-reversal.service';
import {
  APPROVER,
  INVOICE_A,
  PREPARER,
  SCHOOL,
  SETTLEMENT,
  TENANT,
  ledgerStore,
  scope,
} from './ledger/ledger.spec-helper';
import { writeProviderAudit } from './provider/provider-audit.helper';

jest.mock('../finance/refund-row-lock.helper', () => ({
  lockRefundRow: jest.fn().mockResolvedValue(undefined),
}));
jest.mock('../finance/refund-relation-identity.helper', () => ({
  assertRefundRelationIdentity: jest.fn(),
}));
jest.mock('../finance/refund-claim', () => ({
  claimPendingRefund: jest
    .fn()
    .mockResolvedValue({ id: 'r1', status: 'rejected' }),
}));
jest.mock('../finance/finance-exact-relation-guard.helper', () => ({
  ...jest.requireActual('../finance/finance-exact-relation-guard.helper'),
  lockAndAssertInvoiceRelations: jest.fn().mockResolvedValue({}),
  lockFinanceTenantWriter: jest.fn().mockResolvedValue(undefined),
}));
jest.mock('../finance/credit-note-apply.helper', () => ({
  creditLockedInvoiceOrFail: jest.fn().mockResolvedValue(undefined),
}));
jest.mock('../finance/credit-note-expiry.helper', () => ({
  creditNoteExpiryEligibility: jest.fn().mockResolvedValue({}),
}));

/**
 * FR-004 (BP-AUDIT-WRITE-001, BP-AUDIT-ATOMICITY-001, BP-GLOBAL-AC-007):
 * every protected finance mutation writes its audit fact through the SAME
 * transaction client as its effect, an audit failure rolls the effect back,
 * and the fact carries opaque identifiers only (no amount, currency, name,
 * reason, payer detail or credential).
 */
const BACKEND_SRC = join(__dirname, '..');
const intent = (n: number) =>
  `40404040-4040-4040-8040-${String(n).padStart(12, '0')}`;

/** Protected mutation paths of this feature and their audit writers. */
const PROTECTED_WRITERS: ReadonlyArray<[string, string]> = [
  [
    'fee item',
    'finance-collection/fee-policy/finance-fee-item-write.helper.ts',
  ],
  ['fee policy create/update', 'finance/fee-policy.service.ts'],
  ['fee policy publish', 'finance/fee-policy-publish.service.ts'],
  [
    'obligation batch',
    'finance-collection/obligations/finance-obligation-batch-write.helper.ts',
  ],
  [
    'obligation issue',
    'finance-collection/obligations/finance-obligation-issue.helper.ts',
  ],
  ['allocation', 'finance-collection/ledger/ledger-allocation.service.ts'],
  ['credit', 'finance-collection/ledger/ledger-credit.service.ts'],
  ['waiver', 'finance-collection/finance-waiver.service.ts'],
  ['dispute', 'finance-collection/finance-dispute.service.ts'],
  ['reversal', 'finance-collection/ledger/ledger-reversal.service.ts'],
  ['legacy bulk issue', 'finance/bulk-invoice-generation.helper.ts'],
  ['legacy credit redemption', 'finance/credit-note-redemption.helper.ts'],
  ['legacy fee-structure update', 'finance/fee-structure-update.helper.ts'],
];
const AUDIT_CALL =
  /write(?:FinanceCollection|FeePolicy|Ledger|Adjustment|Provider|FinanceLegacy)Audit\(\s*([A-Za-z_]+)/g;

const ALLOWED_AUDIT_KEYS = new Set([
  'tenant_id',
  'user_id',
  'action',
  'resource_type',
  'resource_id',
  'school_id',
  'status',
  'error_message',
]);
const FORBIDDEN =
  /amount|currency|name|reason|payer|phone|email|token|secret|password|credential|payload|changes/i;

function recordingTx() {
  const create = jest.fn().mockResolvedValue({});
  return { tx: { audit_logs: { create } } as never, create };
}

function assertOpaque(data: Record<string, unknown>) {
  for (const key of Object.keys(data)) {
    expect(ALLOWED_AUDIT_KEYS.has(key)).toBe(true);
    expect(key).not.toMatch(FORBIDDEN);
  }
  expect(JSON.stringify(data)).not.toMatch(/\d+\.\d{2}/);
}

/**
 * Snapshot/restore the in-memory tables around each transaction so a
 * rejected transaction leaves nothing behind, exactly like Postgres.
 */
function transactional() {
  const store = ledgerStore();
  const tables = [
    store.tx.collection_settlements,
    store.tx.ledger_allocations,
    store.tx.ledger_adjustments,
    store.tx.finance_waivers,
    store.tx.finance_payment_disputes,
    store.tx.finance_payment_dispute_events,
  ];
  let inTransaction = false;
  const writes: boolean[] = [];
  store.audit.create.mockImplementation(async () => {
    writes.push(inTransaction);
    return {};
  });
  store.prisma.$transaction = jest.fn(
    async (fn: (t: typeof store.tx) => Promise<unknown>) => {
      const snap = tables.map((t) => t.rows.map((r) => ({ ...r })));
      inTransaction = true;
      try {
        return await fn(store.tx);
      } catch (error) {
        tables.forEach((t, i) => t.rows.splice(0, t.rows.length, ...snap[i]));
        throw error;
      } finally {
        inTransaction = false;
      }
    },
  ) as never;
  const total = () => tables.reduce((n, t) => n + t.rows.length, 0);
  return { store, writes, total };
}

describe('FR-004 every protected mutation audits on its own transaction client', () => {
  it.each(PROTECTED_WRITERS)(
    '%s passes the transaction client to its audit writer',
    (_label, file) => {
      const source = readFileSync(join(BACKEND_SRC, file), 'utf8');
      const calls = [...source.matchAll(AUDIT_CALL)];
      expect(calls.length).toBeGreaterThan(0);
      for (const call of calls) expect(call[1]).toBe('tx');
      // Never a root-client audit write beside the transaction.
      expect(source).not.toMatch(/(this\.)?prisma\.audit_logs\.create/);
      expect(source).not.toMatch(/auditService\.log\(/);
    },
  );
});

describe('FR-004 audit metadata is opaque', () => {
  it('every finance audit writer emits identifiers only', async () => {
    const writers: Array<(tx: never) => unknown> = [
      (tx) =>
        writeFinanceLegacyAudit(tx, {
          tenantId: TENANT,
          actorId: PREPARER,
          resourceType: 'Invoice',
          resourceId: INVOICE_A,
          organizationId: SCHOOL,
          action: 'finance.invoice.bulk_issued',
        }),
      (tx) =>
        writeFeePolicyAudit(tx, {
          tenantId: TENANT,
          actorId: PREPARER,
          resourceId: INVOICE_A,
          organizationId: SCHOOL,
          action: 'finance.fee_policy.draft_created',
        }),
      (tx) =>
        writeFinanceCollectionAudit(tx, {
          tenantId: TENANT,
          actorId: PREPARER,
          resourceType: 'FinanceFeeItem',
          resourceId: INVOICE_A,
          action: 'finance.fee_item.created',
        }),
      (tx) =>
        writeLedgerAudit(tx, {
          tenantId: TENANT,
          actorId: PREPARER,
          resourceType: 'LedgerCredit',
          resourceId: INVOICE_A,
          action: 'finance.credit.requested',
        }),
      (tx) =>
        writeAdjustmentAudit(tx, {
          tenantId: TENANT,
          actorId: PREPARER,
          resourceType: 'FinanceWaiver',
          resourceId: INVOICE_A,
          action: 'finance.waiver.requested',
        }),
      (tx) =>
        writeProviderAudit(tx, {
          tenantId: TENANT,
          organizationId: SCHOOL,
          actorId: null,
          action: 'payment.evidence.rejected',
          resourceType: 'FinanceProviderEvidence',
          resourceId: null,
          reasonClass: 'signature_invalid',
        }),
    ];
    expect(Array.from(writers).length).toBeGreaterThan(0);
    for (const write of writers) {
      const { tx, create } = recordingTx();
      await write(tx);
      assertOpaque(create.mock.calls[0][0].data);
    }
  });
});

describe('FR-004 an audit failure rolls the effect back', () => {
  const failAudit = (store: ReturnType<typeof ledgerStore>) =>
    store.audit.create.mockRejectedValueOnce(new Error('audit unavailable'));

  it('allocation, credit and reversal write their audit inside the transaction', async () => {
    const { store, writes } = transactional();
    store.seedSettlement({ amount: '1000.00' });
    store.seedInvoice({ id: INVOICE_A, total: '1000.00' });
    await new FinanceLedgerAllocationService(store.prisma as never).allocate(
      SETTLEMENT,
      TENANT,
      scope,
      PREPARER,
      {
        intent_id: intent(1),
        currency: 'KES',
        lines: [{ obligation_id: INVOICE_A, amount: '100.00' }],
      } as never,
    );
    const credits = new FinanceLedgerCreditService(store.prisma as never);
    const credit = await credits.request(TENANT, scope, PREPARER, {
      intent_id: intent(2),
      obligation_id: INVOICE_A,
      amount: '50.00',
      currency: 'KES',
      reason: 'Correction',
    } as never);
    await credits.decide(credit.id, TENANT, scope, APPROVER, {
      intent_id: intent(3),
      decision: 'apply',
    } as never);
    await new FinanceLedgerReversalService(store.prisma as never).request(
      TENANT,
      scope,
      PREPARER,
      {
        intent_id: intent(4),
        settlement_id: SETTLEMENT,
        amount: '10.00',
        currency: 'KES',
        reason: 'Bank recall',
      } as never,
    );
    expect(writes.length).toBeGreaterThanOrEqual(4);
    expect(writes.every(Boolean)).toBe(true);
  });

  it('a failed credit audit leaves no credit behind', async () => {
    const { store, total } = transactional();
    store.seedInvoice({ id: INVOICE_A, total: '1000.00' });
    const before = total();
    failAudit(store);
    await expect(
      new FinanceLedgerCreditService(store.prisma as never).request(
        TENANT,
        scope,
        PREPARER,
        {
          intent_id: intent(5),
          obligation_id: INVOICE_A,
          amount: '50.00',
          currency: 'KES',
          reason: 'Correction',
        } as never,
      ),
    ).rejects.toThrow('audit unavailable');
    expect(total()).toBe(before);
  });

  it('a failed allocation or reversal audit leaves no ledger fact behind', async () => {
    const { store, total } = transactional();
    store.seedSettlement({ amount: '1000.00' });
    store.seedInvoice({ id: INVOICE_A, total: '1000.00' });
    const before = total();
    failAudit(store);
    await expect(
      new FinanceLedgerAllocationService(store.prisma as never).allocate(
        SETTLEMENT,
        TENANT,
        scope,
        PREPARER,
        {
          intent_id: intent(6),
          currency: 'KES',
          lines: [{ obligation_id: INVOICE_A, amount: '100.00' }],
        } as never,
      ),
    ).rejects.toThrow();
    expect(total()).toBe(before);
    failAudit(store);
    await expect(
      new FinanceLedgerReversalService(store.prisma as never).request(
        TENANT,
        scope,
        PREPARER,
        {
          intent_id: intent(7),
          settlement_id: SETTLEMENT,
          amount: '10.00',
          currency: 'KES',
          reason: 'Bank recall',
        } as never,
      ),
    ).rejects.toThrow('audit unavailable');
    expect(total()).toBe(before);
  });

  it('a failed waiver audit leaves no waiver behind', async () => {
    const { store, total } = transactional();
    store.seedInvoice({ id: INVOICE_A, total: '1000.00' });
    failAudit(store);
    await expect(
      new FinanceWaiverService(store.prisma as never).request(
        TENANT,
        scope,
        PREPARER,
        {
          intent_id: intent(8),
          invoice_id: INVOICE_A,
          amount: '40.00',
          currency: 'KES',
          reason: 'Bursary',
          policy_reference: 'policy-v1',
        } as never,
      ),
    ).rejects.toThrow('audit unavailable');
    expect(total()).toBe(0);
  });

  it('a failed dispute audit leaves no dispute or event behind', async () => {
    const { store, total } = transactional();
    store.seedPayment({
      id: '90909090-9090-4090-8090-909090909090',
      amount: '500.00',
    });
    failAudit(store);
    await expect(
      new FinanceDisputeService(store.prisma as never).open(
        TENANT,
        scope,
        PREPARER,
        {
          intent_id: intent(9),
          payment_id: '90909090-9090-4090-8090-909090909090',
          amount: '50.00',
          currency: 'KES',
          reason: 'Payer disputes the charge',
        } as never,
      ),
    ).rejects.toThrow('audit unavailable');
    expect(total()).toBe(0);
  });

  it('a refund decision whose audit fails is rejected (the claim rolls back)', async () => {
    const tx = {
      refunds: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'r1',
          status: 'pending',
          reason: 'x',
          requested_by: PREPARER,
          payment_id: 'p1',
          amount: new Prisma.Decimal('10.00'),
          currency: 'KES',
        }),
      },
      audit_logs: {
        create: jest.fn().mockRejectedValue(new Error('audit unavailable')),
      },
    };
    const prisma = {
      $transaction: jest.fn((fn: (t: typeof tx) => unknown) => fn(tx)),
    };
    await expect(
      decidePendingRefund(prisma as never, {
        id: 'r1',
        tenantId: TENANT,
        approverId: PREPARER,
        status: 'rejected',
        reason: 'no',
      }),
    ).rejects.toThrow('audit unavailable');
  });

  it('a credit-note redemption writes an opaque audit and fails with it', async () => {
    const redemptionTx = (auditCreate: jest.Mock) => ({
      $queryRaw: jest.fn().mockResolvedValue([]),
      credit_note_applications: {
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn().mockResolvedValue({ id: 'application-1' }),
      },
      invoices: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'invoice-1',
          status: 'pending',
          student_id: 'student-1',
          currency: 'KES',
          organization_id: SCHOOL,
        }),
      },
      credit_notes: {
        findFirst: jest
          .fn()
          .mockResolvedValueOnce({ student_id: 'student-1', currency: 'KES' })
          .mockResolvedValue({ remaining_balance: new Prisma.Decimal('5.00') }),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      audit_logs: { create: auditCreate },
    });
    const run = (auditCreate: jest.Mock) => {
      const tx = redemptionTx(auditCreate);
      const prisma = {
        $transaction: jest.fn((fn: (t: typeof tx) => unknown) => fn(tx)),
      };
      return applyCreditNoteRedemption(prisma as never, {
        tenantId: TENANT,
        creditNoteId: 'note-1',
        invoiceId: 'invoice-1',
        amount: '5.00',
        actorId: PREPARER,
      });
    };
    const ok = jest.fn().mockResolvedValue({});
    await run(ok);
    expect(ok.mock.calls[0][0].data).toMatchObject({
      action: 'finance.credit_note.redeemed',
      resource_id: 'application-1',
    });
    assertOpaque(ok.mock.calls[0][0].data);
    await expect(
      run(jest.fn().mockRejectedValue(new Error('audit unavailable'))),
    ).rejects.toThrow('audit unavailable');
  });
});

describe('BP-AUDIT-WRITE-001 FR-004 the audit fact is written with the effect and stays opaque', () => {
  it('BP-AUDIT-WRITE-001 FR-004 a committed credit, waiver and allocation each write one opaque audit naming the created row, and a replay writes none', async () => {
    const { store, writes } = transactional();
    store.seedSettlement({ amount: '1000.00' });
    store.seedInvoice({ id: INVOICE_A, total: '1000.00' });
    const credits = new FinanceLedgerCreditService(store.prisma as never);
    const body = {
      intent_id: intent(21),
      obligation_id: INVOICE_A,
      amount: '50.00',
      currency: 'KES',
      reason: 'Correction',
    } as never;
    const credit = await credits.request(TENANT, scope, PREPARER, body);
    const afterFirst = store.audit.create.mock.calls.length;
    expect(afterFirst).toBe(1);
    const row = store.audit.create.mock.calls[0][0].data;
    expect(row).toMatchObject({
      tenant_id: TENANT,
      user_id: PREPARER,
      resource_id: credit.id,
    });
    assertOpaque(row);
    await credits.request(TENANT, scope, PREPARER, body);
    expect(store.audit.create.mock.calls.length).toBe(afterFirst);
    await new FinanceWaiverService(store.prisma as never).request(
      TENANT,
      scope,
      PREPARER,
      {
        intent_id: intent(22),
        invoice_id: INVOICE_A,
        amount: '40.00',
        currency: 'KES',
        reason: 'Bursary',
        policy_reference: 'policy-v1',
      } as never,
    );
    await new FinanceLedgerAllocationService(store.prisma as never).allocate(
      SETTLEMENT,
      TENANT,
      scope,
      PREPARER,
      {
        intent_id: intent(23),
        currency: 'KES',
        lines: [{ obligation_id: INVOICE_A, amount: '100.00' }],
      } as never,
    );
    expect(store.audit.create.mock.calls.length).toBe(afterFirst + 2);
    for (const call of store.audit.create.mock.calls)
      assertOpaque(call[0].data);
    expect(writes.every(Boolean)).toBe(true);
  });
});
