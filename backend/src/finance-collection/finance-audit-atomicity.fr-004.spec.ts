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
import { createFeeItemInTx } from './fee-policy/finance-fee-item-write.helper';
import { FeePolicyService } from '../finance/fee-policy.service';
import { FeePolicyPublishService } from '../finance/fee-policy-publish.service';
import { feeGrantRows } from '../finance/fee-grant.spec-helper';
jest.mock('../auth/role-grants/session-second-factor', () => ({
  ...jest.requireActual('../auth/role-grants/session-second-factor'),
  sessionFactorProven: () => true,
}));
import { captureBatch } from './obligations/finance-obligation-batch-write.helper';
import { FinanceObligationPayerSource } from './obligations/finance-obligation-payer.helper';
import { decideBatchItem } from './obligations/finance-obligation-issue.helper';
import { itemIntentId } from './obligations/finance-obligation-capture.helper';
import { bulkGenerateInvoices } from '../finance/bulk-invoice-generation.helper';
import { publishedFeeVersions } from '../finance/fee-policy-version.spec-helper';
import { updateFinanceFeeStructureSerialized } from '../finance/fee-structure-update.helper';
import type { AuditLogWithFactTx } from '../audit/integrity/audit-legacy-with-fact.helper';
import {
  auditFactsFake,
  auditFactsTableFake,
} from '../audit/integrity/testing/audit-facts.spec-helper';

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
jest.mock('../finance/fee-structure-organization-scope.helper', () => ({
  ...jest.requireActual('../finance/fee-structure-organization-scope.helper'),
  resolveFeeStructureCreateOrganization: jest.fn().mockResolvedValue('s1'),
}));
jest.mock('../finance/finance-relation-integrity-preflight.helper', () => ({
  ...jest.requireActual(
    '../finance/finance-relation-integrity-preflight.helper',
  ),
  readFinanceCohortSnapshot: jest.fn(
    (client: unknown, _args: unknown, read: (tx: unknown) => unknown) =>
      read(client),
  ),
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

/**
 * The source of every protected writer, read statically so each one is tied
 * to the behavioural companion that drives that same module in this file.
 */
const WRITER_SOURCE: Readonly<Record<string, string>> = {
  'finance-collection/fee-policy/finance-fee-item-write.helper.ts':
    readFileSync(
      join(
        BACKEND_SRC,
        'finance-collection/fee-policy/finance-fee-item-write.helper.ts',
      ),
      'utf8',
    ),
  'finance/fee-policy.service.ts': readFileSync(
    join(BACKEND_SRC, 'finance/fee-policy.service.ts'),
    'utf8',
  ),
  'finance/fee-policy-publish.service.ts': readFileSync(
    join(BACKEND_SRC, 'finance/fee-policy-publish.service.ts'),
    'utf8',
  ),
  'finance-collection/obligations/finance-obligation-batch-write.helper.ts':
    readFileSync(
      join(
        BACKEND_SRC,
        'finance-collection/obligations/finance-obligation-batch-write.helper.ts',
      ),
      'utf8',
    ),
  'finance-collection/obligations/finance-obligation-issue.helper.ts':
    readFileSync(
      join(
        BACKEND_SRC,
        'finance-collection/obligations/finance-obligation-issue.helper.ts',
      ),
      'utf8',
    ),
  'finance-collection/ledger/ledger-allocation.service.ts': readFileSync(
    join(BACKEND_SRC, 'finance-collection/ledger/ledger-allocation.service.ts'),
    'utf8',
  ),
  'finance-collection/ledger/ledger-credit.service.ts': readFileSync(
    join(BACKEND_SRC, 'finance-collection/ledger/ledger-credit.service.ts'),
    'utf8',
  ),
  'finance-collection/finance-waiver.service.ts': readFileSync(
    join(BACKEND_SRC, 'finance-collection/finance-waiver.service.ts'),
    'utf8',
  ),
  'finance-collection/finance-dispute.service.ts': readFileSync(
    join(BACKEND_SRC, 'finance-collection/finance-dispute.service.ts'),
    'utf8',
  ),
  'finance-collection/ledger/ledger-reversal.service.ts': readFileSync(
    join(BACKEND_SRC, 'finance-collection/ledger/ledger-reversal.service.ts'),
    'utf8',
  ),
  'finance/bulk-invoice-generation.helper.ts': readFileSync(
    join(BACKEND_SRC, 'finance/bulk-invoice-generation.helper.ts'),
    'utf8',
  ),
  'finance/credit-note-redemption.helper.ts': readFileSync(
    join(BACKEND_SRC, 'finance/credit-note-redemption.helper.ts'),
    'utf8',
  ),
  'finance/fee-structure-update.helper.ts': readFileSync(
    join(BACKEND_SRC, 'finance/fee-structure-update.helper.ts'),
    'utf8',
  ),
};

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
  return {
    tx: { audit_logs: { create }, ...auditFactsFake() },
    create,
  };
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
  it('reads the source of exactly the protected writers', () => {
    expect(Object.keys(WRITER_SOURCE).sort()).toEqual(
      PROTECTED_WRITERS.map(([, file]) => file).sort(),
    );
  });
  it.each(PROTECTED_WRITERS)(
    '%s passes the transaction client to its audit writer',
    (_label, file) => {
      const source = WRITER_SOURCE[file];
      expect(source).toBeDefined();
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
    const writers: Array<(tx: AuditLogWithFactTx) => unknown> = [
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
          organizationId: SCHOOL,
          operation: 'finance.waiver.request',
          intentId: INVOICE_A,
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

/**
 * Behavioural companions for the writers the source sweep above names: each
 * real writer runs once with a working audit (the audit row lands on the
 * transaction client it was handed; the root client has no audit table) and
 * once with the audit insert failing (the writer rejects, so the surrounding
 * transaction rolls its effect back).
 */
type AuditedTx = { audit_logs: { create: jest.Mock } };
async function auditsOnTxAndFailsWithIt(
  build: () => {
    tx: AuditedTx;
    run: () => Promise<unknown>;
    effect: jest.Mock;
  },
): Promise<void> {
  const ok = build();
  await ok.run();
  expect(ok.effect).toHaveBeenCalled();
  expect(ok.tx.audit_logs.create).toHaveBeenCalled();
  for (const [arg] of ok.tx.audit_logs.create.mock.calls) {
    assertOpaque((arg as { data: Record<string, unknown> }).data);
  }
  const down = build();
  down.tx.audit_logs.create.mockRejectedValue(new Error('audit insert failed'));
  await expect(down.run()).rejects.toThrow('audit insert failed');
}

describe('FR-004 behaviour: the fee and policy writers audit on their transaction client and fail with it', () => {
  const FEE_SCHOOL = '22222222-2222-4222-8222-222222222222';
  const YEAR = '33333333-3333-4333-8333-333333333333';
  const GRADE = '44444444-4444-4444-8444-444444444444';

  it('fee item: createFeeItemInTx', async () => {
    await auditsOnTxAndFailsWithIt(() => {
      const tx = {
        $executeRaw: jest.fn().mockResolvedValue(1),
        academic_years: {
          findFirst: jest.fn().mockResolvedValue({ id: YEAR }),
        },
        terms: { findFirst: jest.fn() },
        grade_levels: { findFirst: jest.fn().mockResolvedValue({ id: GRADE }) },
        finance_fee_items: {
          findFirst: jest.fn().mockResolvedValue(null),
          findMany: jest.fn().mockResolvedValue([]),
          create: jest.fn(({ data }: { data: object }) =>
            Promise.resolve({ supersedes_id: null, ...data }),
          ),
        },
        audit_logs: { create: jest.fn().mockResolvedValue({}) },
        ...auditFactsTableFake(),
      };
      return {
        tx,
        effect: tx.finance_fee_items.create,
        run: () =>
          createFeeItemInTx(
            tx as never,
            {
              tenantId: TENANT,
              scope: { tenantWide: false, organizationIds: [FEE_SCHOOL] },
              actorId: PREPARER,
            },
            {
              intent_id: intent(901),
              organization_id: FEE_SCHOOL,
              academic_year_id: YEAR,
              cohort_grade_level_id: GRADE,
              name: 'Tuition',
              category: 'tuition',
              amount: '1500.00',
              currency: 'KES',
              due_rule: 'day_of_month',
              due_offset: 5,
            } as never,
            'digest-901',
          ),
      };
    });
  });

  function policyClients(draftOverrides: Record<string, unknown> = {}) {
    const draft = {
      id: 'd1',
      tenant_id: 't1',
      policy_id: 'd1',
      status: 'draft',
      revision: 3,
      version_no: null,
      organization_id: 's1',
      academic_year_id: 'y1',
      name: 'Term 1 fees',
      cohort_grade_level_id: 'g1',
      cohort_all_grades: false,
      currency: 'KES',
      due_rule: 'days_after_issue',
      due_offset: 30,
      discount_precedence: ['sibling', 'staff_child'],
      fee_structure_ids: ['f1'],
      fee_item_ids: [],
      lines: [],
      created_by: 'preparer',
      updated_by: 'preparer',
      published_by: null,
      published_at: null,
      ...draftOverrides,
    };
    const { audit_logs, ...data } = {
      $queryRaw: jest.fn().mockResolvedValue([{ id: draft.id }]),
      ...feeGrantRows('s1', 'finance_approver'),
      fee_policy_versions: {
        findFirst: jest.fn(({ where }: { where: { status?: string } }) =>
          Promise.resolve(where.status === 'published' ? null : draft),
        ),
        create: jest.fn(({ data: row }: { data: object }) =>
          Promise.resolve({ id: 'new', ...row }),
        ),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        aggregate: jest.fn().mockResolvedValue({ _max: { version_no: 1 } }),
      },
      finance_fee_items: { findMany: jest.fn().mockResolvedValue([]) },
      fee_structures: {
        findMany: jest.fn().mockResolvedValue([
          {
            id: 'f1',
            name: 'Tuition',
            category: 'tuition',
            amount: new Prisma.Decimal('1500.00'),
            billing_frequency: 'annual',
          },
        ]),
      },
      academic_years: { findFirst: jest.fn().mockResolvedValue({ id: 'y1' }) },
      grade_levels: { findFirst: jest.fn().mockResolvedValue({ id: 'g1' }) },
      audit_logs: { create: jest.fn().mockResolvedValue({}) },
      ...auditFactsTableFake(),
    };
    const tx = { ...data, audit_logs };
    // The root client deliberately has no audit table: a root audit write throws.
    const prisma = {
      ...data,
      $transaction: jest.fn((fn: (t: unknown) => unknown) => fn(tx)),
    };
    return { prisma, tx };
  }
  const SCOPE = { tenantWide: false, organizationIds: ['s1'] };
  const DRAFT_SHAPE = {
    cohort_grade_level_id: 'g1',
    cohort_all_grades: false,
    currency: 'KES',
    due_rule: 'days_after_issue',
    due_offset: 30,
    discount_precedence: ['sibling', 'staff_child'],
    fee_structure_ids: ['f1'],
  };

  it('fee policy create and update: FeePolicyService', async () => {
    await auditsOnTxAndFailsWithIt(() => {
      const { prisma, tx } = policyClients();
      return {
        tx,
        effect: tx.fee_policy_versions.create,
        run: () =>
          new FeePolicyService(prisma as never).create(
            PREPARER,
            {
              name: 'Term 1 fees',
              academic_year_id: 'y1',
              ...DRAFT_SHAPE,
            } as never,
            SCOPE,
            't1',
          ),
      };
    });
    await auditsOnTxAndFailsWithIt(() => {
      const { prisma, tx } = policyClients();
      return {
        tx,
        effect: tx.fee_policy_versions.updateMany,
        run: () =>
          new FeePolicyService(prisma as never).update(
            PREPARER,
            'd1',
            { expected_revision: 3, name: 'Term 1 fees (edited)' } as never,
            SCOPE,
            't1',
          ),
      };
    });
  });

  it('fee policy publish: FeePolicyPublishService', async () => {
    await auditsOnTxAndFailsWithIt(() => {
      const { prisma, tx } = policyClients();
      return {
        tx,
        effect: tx.fee_policy_versions.create,
        run: () =>
          new FeePolicyPublishService(prisma as never).publish(
            APPROVER,
            'd1',
            { expected_revision: 3 },
            SCOPE,
            't1',
          ),
      };
    });
  });
});

describe('FR-004 behaviour: the obligation, bulk-issue and fee-structure writers audit on their transaction client and fail with it', () => {
  it('obligation batch: captureBatch', async () => {
    await auditsOnTxAndFailsWithIt(() => {
      const tx = {
        ...feeGrantRows('s1'),
        tenants: {
          findUnique: jest
            .fn()
            .mockResolvedValue({ timezone: 'Africa/Nairobi' }),
        },
        finance_obligation_batches: {
          findFirst: jest.fn().mockResolvedValue(null),
          create: jest.fn(async ({ data }: { data: object }) => data),
          updateMany: jest.fn(),
        },
        finance_obligation_batch_items: {
          createMany: jest.fn(),
          findMany: jest.fn(),
          count: jest.fn(),
        },
        academic_years: {
          findFirst: jest.fn().mockResolvedValue({ id: 'ay1' }),
        },
        fee_policy_versions: {
          findFirst: jest.fn().mockResolvedValue({
            id: 'v1',
            organization_id: 's1',
            status: 'published',
            version_no: 1,
            cohort_grade_level_id: null,
            cohort_all_grades: true,
            academic_year_id: 'ay1',
            currency: 'KES',
            due_rule: 'days_after_issue',
            due_offset: 7,
            lines: [{ fee_item_id: 'fi1', name: 'Tuition', amount: '10.00' }],
          }),
          count: jest.fn().mockResolvedValue(0),
        },
        terms: { findFirst: jest.fn() },
        finance_fee_items: {
          findMany: jest
            .fn()
            .mockResolvedValue([
              { id: 'fi1', cohort_grade_level_id: 'g1', term_id: null },
            ]),
        },
        student_enrollments: {
          findMany: jest
            .fn()
            .mockResolvedValue([
              { id: 'e1', student_id: 's-a', grade_level_id: 'g1' },
            ]),
        },
        audit_logs: { create: jest.fn().mockResolvedValue({}) },
        ...auditFactsTableFake(),
      };
      const { audit_logs: _rootHasNoAudit, ...root } = tx;
      const prisma = {
        ...root,
        $transaction: jest.fn((fn: (t: typeof tx) => unknown) => fn(tx)),
      };
      return {
        tx,
        effect: tx.finance_obligation_batches.create,
        run: () =>
          captureBatch(
            prisma as never,
            new FinanceObligationPayerSource(),
            {
              tenantId: 't1',
              scope: { tenantWide: false, organizationIds: ['s1'] },
              actorId: 'a1',
            },
            {
              intent_id: 'intent-1',
              fee_policy_version_id: 'v1',
              term_id: undefined,
            } as never,
          ),
      };
    });
  });

  it('obligation issue: decideBatchItem', async () => {
    const BATCH = '33333333-3333-4333-8333-333333333333';
    const STUDENT = '44444444-4444-4444-8444-444444444444';
    const itemIntent = itemIntentId(BATCH, STUDENT);
    await auditsOnTxAndFailsWithIt(() => {
      const tx = {
        $queryRaw: jest.fn().mockResolvedValue([{ locked: true }]),
        finance_obligation_batch_items: {
          findFirst: jest.fn().mockResolvedValue({
            id: 'item-1',
            item_intent_id: itemIntent,
            student_id: STUDENT,
            enrollment_id: 'enr-1',
            outcome: 'pending',
          }),
          updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        },
        students: { findFirst: jest.fn().mockResolvedValue({ id: STUDENT }) },
        student_enrollments: {
          findFirst: jest.fn().mockResolvedValue({ id: 'enr-1' }),
        },
        invoice_items: { findMany: jest.fn().mockResolvedValue([]) },
        invoices: {
          findFirst: jest.fn().mockResolvedValue(null),
          create: jest.fn().mockResolvedValue({ id: itemIntent }),
        },
        audit_logs: { create: jest.fn().mockResolvedValue({}) },
        ...auditFactsTableFake(),
      };
      return {
        tx,
        effect: tx.invoices.create,
        run: () =>
          decideBatchItem(
            tx as never,
            {
              tenantId: TENANT,
              actorId: PREPARER,
              version: {
                id: 'v1',
                organizationId: SCHOOL,
                academicYearId: 'year',
                cohortGradeLevelId: 'grade',
                cohortAllGrades: false,
                currency: 'KES',
                dueRule: 'days_after_issue',
                dueOffset: 30,
                lines: [
                  {
                    fee_structure_id: 'fee-a',
                    billing_frequency: 'annual',
                    fee_item_id: null,
                    name: 'Tuition',
                    amount: '1500.00',
                  },
                ],
              },
              batch: {
                id: BATCH,
                organization_id: SCHOOL,
                academic_year_id: 'year',
                term_id: null,
                currency: 'KES',
                issue_date: new Date('2026-11-12T00:00:00.000Z'),
                due_date: new Date('2026-12-12T00:00:00.000Z'),
              },
            },
            'item-1',
          ),
      };
    });
  });

  it('legacy bulk issue: bulkGenerateInvoices issues an at-price draft only with its audit', async () => {
    const lockQuery = jest.fn((query: { strings: string[] }) => {
      const sql = query.strings.join(' ');
      if (sql.includes('FROM students')) {
        return Promise.resolve([
          { id: 'student-1', organization_id: 'school-1', deleted_at: null },
        ]);
      }
      if (sql.includes('FROM fee_structures')) {
        return Promise.resolve([
          {
            id: 'fee-1',
            name: 'Tuition',
            amount: '300.00',
            academic_year_id: 'year-1',
            organization_id: null,
            grade_level_id: null,
            is_active: true,
            deleted_at: null,
          },
        ]);
      }
      if (sql.includes('FROM student_enrollments')) return Promise.resolve([]);
      throw new Error(`Unexpected lock query: ${sql}`);
    });
    const run = (auditCreate: jest.Mock) => {
      const draft = {
        id: 'invoice-1',
        organization_id: 'school-1',
        subtotal: '300.00',
        discount_amount: '0.00',
        total_amount: '300.00',
        amount_paid: '0.00',
        status: 'draft',
        currency: 'KES',
        invoiceItems: [{ fee_structure_id: 'fee-1', amount: '300.00' }],
      };
      const updateMany = jest.fn().mockResolvedValue({ count: 1 });
      const findFirst = jest.fn().mockResolvedValue(draft);
      const prisma = {
        tenants: {
          findUnique: jest
            .fn()
            .mockResolvedValue({ timezone: 'Africa/Nairobi', currency: 'KES' }),
        },
        academic_years: {
          findFirst: jest.fn().mockResolvedValue({ id: 'year-1' }),
        },
        terms: { findFirst: jest.fn().mockResolvedValue({ id: 'term-1' }) },
        students: {
          findMany: jest
            .fn()
            .mockResolvedValue([
              { id: 'student-1', organization_id: 'school-1' },
            ]),
        },
        student_enrollments: { findMany: jest.fn().mockResolvedValue([]) },
        fee_structures: {
          findMany: jest.fn().mockResolvedValue([
            {
              id: 'fee-1',
              name: 'Tuition',
              amount: '300.00',
              academic_year_id: 'year-1',
              organization_id: null,
            },
          ]),
        },
        invoices: { findMany: jest.fn().mockResolvedValue([draft]), findFirst },
        ...publishedFeeVersions({
          lines: [
            { feeStructureId: 'fee-1', name: 'Tuition', amount: '300.00' },
          ],
        }),
        $transaction: jest.fn(async (work: (tx: unknown) => unknown) =>
          work({
            $queryRaw: lockQuery,
            ...feeGrantRows('school-1'),
            invoices: { findFirst, updateMany },
            invoice_items: {
              deleteMany: jest.fn(),
              createMany: jest.fn(),
              findMany: async () => [],
            },
            audit_logs: { create: auditCreate },
          }),
        ),
      };
      const result = bulkGenerateInvoices({
        prisma: prisma as never,
        invoices: { create: jest.fn() } as never,
        userId: 'user-1',
        tenantId: 'tenant-1',
        dto: {
          studentIds: ['student-1'],
          feeStructureIds: ['fee-1'],
          academicYearId: 'year-1',
          termId: 'term-1',
          dueDate: '2026-09-01',
        },
        stamp: Date.parse('2026-08-21T22:30:00.000Z'),
        authorizedRoleRows: [{ role: 'admin', organization_id: null }],
        warn: jest.fn(),
      });
      return { result, updateMany };
    };

    const okAudit = jest.fn().mockResolvedValue({});
    const ok = run(okAudit);
    expect(await ok.result).toEqual({ created: 1, failed: 0, errors: [] });
    expect(ok.updateMany).toHaveBeenCalledTimes(1);
    expect(okAudit).toHaveBeenCalledTimes(1);
    assertOpaque(okAudit.mock.calls[0][0].data);

    const downAudit = jest
      .fn()
      .mockRejectedValue(new Error('audit insert failed'));
    const down = run(downAudit);
    // The audit rejection aborts this student's transaction: nothing is counted
    // as issued and the student is reported as failed.
    await expect(down.result).resolves.toMatchObject({ created: 0, failed: 1 });
    expect(downAudit).toHaveBeenCalledTimes(1);
  });

  it('legacy fee-structure update: updateFinanceFeeStructureSerialized', async () => {
    await auditsOnTxAndFailsWithIt(() => {
      const tx = {
        $executeRaw: jest.fn().mockResolvedValue(1),
        fee_structures: {
          findFirst: jest.fn().mockResolvedValue({
            id: 'fs-1',
            tenant_id: TENANT,
            organization_id: null,
            academic_year_id: 'y1',
            grade_level_id: null,
            name: 'tuition',
            category: 'tuition',
            amount: new Prisma.Decimal('100.00'),
            billing_frequency: 'annual',
            billing_frequency: 'termly',
            is_active: false,
          }),
          update: jest.fn(({ data }: { data: object }) =>
            Promise.resolve({ id: 'fs-1', ...data }),
          ),
        },
        audit_logs: { create: jest.fn().mockResolvedValue({}) },
        ...auditFactsTableFake(),
      };
      const prisma = {
        $transaction: jest.fn((fn: (t: typeof tx) => unknown) => fn(tx)),
      };
      return {
        tx,
        effect: tx.fee_structures.update,
        run: () =>
          updateFinanceFeeStructureSerialized(
            prisma as never,
            TENANT,
            'fs-1',
            { description: 'Updated wording only' } as never,
            undefined,
            PREPARER,
          ),
      };
    });
  });
});
