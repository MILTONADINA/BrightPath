import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { FinanceLedgerCreditService } from './ledger-credit.service';
import { FinanceLedgerReversalService } from './ledger-reversal.service';
import {
  APPROVER,
  INVOICE_A,
  PAYER,
  PREPARER,
  SCHOOL,
  SETTLEMENT,
  TENANT,
  ledgerStore,
  scope,
} from './ledger.spec-helper';

/**
 * Separation of duty for a `requested` ledger adjustment whose requester is
 * not recorded. `ledger_adjustments.requested_by` is nullable in the schema, so
 * the decider cannot be proven distinct from it: the decision must be refused
 * (fail closed), with no state change. Real `assertDistinctActor` runs against
 * the in-memory ledger store; a recorded, different requester stays allowed.
 */
const REVERSAL = '99999999-9999-4999-8999-000000000001';
const CREDIT = '99999999-9999-4999-8999-000000000002';

function seedRequested(
  rows: Record<string, unknown>[],
  id: string,
  kind: 'reversal' | 'credit',
  requestedBy: string | null,
) {
  rows.push({
    id,
    tenant_id: TENANT,
    organization_id: SCHOOL,
    kind,
    status: 'requested',
    version: 1,
    settlement_id: SETTLEMENT,
    obligation_id: INVOICE_A,
    payer_ref: PAYER,
    currency: 'KES',
    amount: new Prisma.Decimal('50.00'),
    unwind_plan: [],
    requested_by: requestedBy,
    approved_by: null,
    decision_intent_id: null,
    decision_digest: null,
  });
}

const intent = (n: number) =>
  `12121212-1212-4121-8121-${String(n).padStart(12, '0')}`;

describe('BP-PAYMENT-REVERSAL-001 FR-028 separation of duty (finance.reversal.decide, requester not recorded)', () => {
  it('separation of duty: a reversal with no recorded requester is refused (fail closed) with FINANCE.SEPARATION_OF_DUTIES and no ledger row changes', async () => {
    const store = ledgerStore();
    store.seedSettlement({ amount: '1000.00' });
    seedRequested(store.tx.ledger_adjustments.rows, REVERSAL, 'reversal', null);
    const reversals = new FinanceLedgerReversalService(
      store.prisma as PrismaService,
    );
    const before = store.tx.ledger_adjustments.rows.map((r) => ({ ...r }));
    const auditBefore = store.audit.create.mock.calls.length;

    await expect(
      reversals.decide(REVERSAL, TENANT, scope, APPROVER, {
        intent_id: intent(10),
        decision: 'apply',
      }),
    ).rejects.toMatchObject({
      response: { code: 'FINANCE.SEPARATION_OF_DUTIES' },
    });

    expect(store.tx.ledger_adjustments.rows).toEqual(before);
    expect(store.audit.create.mock.calls.length).toBe(auditBefore);
  });

  it('separation of duty: a different authorized approver decides a reversal with a recorded requester', async () => {
    const store = ledgerStore();
    seedRequested(
      store.tx.ledger_adjustments.rows,
      REVERSAL,
      'reversal',
      PREPARER,
    );
    const reversals = new FinanceLedgerReversalService(
      store.prisma as PrismaService,
    );

    const decided = await reversals.decide(REVERSAL, TENANT, scope, APPROVER, {
      intent_id: intent(11),
      decision: 'reject',
    });

    expect(decided).toMatchObject({ id: REVERSAL, status: 'rejected' });
  });
});

describe('BP-INVOICE-CREDIT-001 separation of duty (finance.credit.decide, requester not recorded)', () => {
  it('separation of duty: a credit with no recorded requester is refused (fail closed) with FINANCE.SEPARATION_OF_DUTIES and no ledger row changes', async () => {
    const store = ledgerStore();
    store.seedInvoice({ id: INVOICE_A, total: '3000.00' });
    seedRequested(store.tx.ledger_adjustments.rows, CREDIT, 'credit', null);
    const credits = new FinanceLedgerCreditService(
      store.prisma as PrismaService,
    );
    const before = store.tx.ledger_adjustments.rows.map((r) => ({ ...r }));
    const auditBefore = store.audit.create.mock.calls.length;

    await expect(
      credits.decide(CREDIT, TENANT, scope, APPROVER, {
        intent_id: intent(20),
        decision: 'apply',
      }),
    ).rejects.toMatchObject({
      response: { code: 'FINANCE.SEPARATION_OF_DUTIES' },
    });

    expect(store.tx.ledger_adjustments.rows).toEqual(before);
    expect(store.audit.create.mock.calls.length).toBe(auditBefore);
  });

  it('separation of duty: a different authorized approver decides a credit with a recorded requester', async () => {
    const store = ledgerStore();
    seedRequested(store.tx.ledger_adjustments.rows, CREDIT, 'credit', PREPARER);
    const credits = new FinanceLedgerCreditService(
      store.prisma as PrismaService,
    );

    const decided = await credits.decide(CREDIT, TENANT, scope, APPROVER, {
      intent_id: intent(21),
      decision: 'reject',
    });

    expect(decided).toMatchObject({ id: CREDIT, status: 'rejected' });
  });
});
