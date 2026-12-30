import { Test } from '@nestjs/testing';
import { PrismaService } from '../../prisma/prisma.service';
import { FinanceLedgerAllocationService } from './ledger-allocation.service';
import { FinanceLedgerReversalService } from './ledger-reversal.service';
import {
  APPROVER,
  INVOICE_A,
  INVOICE_B,
  PREPARER,
  SETTLEMENT,
  TENANT,
  ledgerStore,
  scope,
} from './ledger.spec-helper';

/**
 * BP-PAYMENT-REVERSAL-001 FR-028 (separation of duty). Module suite for the
 * ledger reversal service boundary: finance.reversal.record by a requester and
 * finance.reversal.decide by the same actor (refused) or a different one
 * (allowed). The real decision guard runs against the in-memory ledger store.
 */
const intent = (n: number) =>
  `12121212-1212-4121-8121-${String(n).padStart(12, '0')}`;

async function allocatedLedger() {
  const store = ledgerStore();
  store.seedSettlement({ amount: '1000.00' });
  store.seedInvoice({ id: INVOICE_A, total: '3000.00' });
  store.seedInvoice({ id: INVOICE_B, total: '3000.00' });
  const moduleRef = await Test.createTestingModule({
    providers: [
      FinanceLedgerAllocationService,
      FinanceLedgerReversalService,
      { provide: PrismaService, useValue: store.prisma },
    ],
  }).compile();
  const allocations = moduleRef.get(FinanceLedgerAllocationService);
  await allocations.allocate(SETTLEMENT, TENANT, scope, PREPARER, {
    intent_id: intent(100),
    currency: 'KES',
    lines: [
      { obligation_id: INVOICE_A, amount: '600.00' },
      { obligation_id: INVOICE_B, amount: '300.00' },
    ],
  });
  return {
    store,
    reversals: moduleRef.get(FinanceLedgerReversalService),
  };
}

const requestBody = (n: number) => ({
  intent_id: intent(n),
  settlement_id: SETTLEMENT,
  amount: '50.00',
  currency: 'KES',
  reason: 'Duplicate receipt',
});

describe('BP-PAYMENT-REVERSAL-001 FR-028 separation of duty (finance.reversal.record / finance.reversal.decide)', () => {
  it('separation of duty: the requester of a reversal cannot decide it; refused with FINANCE.SEPARATION_OF_DUTIES and no ledger row changes', async () => {
    const { store, reversals } = await allocatedLedger();
    const req = await reversals.request(
      TENANT,
      scope,
      PREPARER,
      requestBody(9),
    );
    const adjustmentsBefore = store.tx.ledger_adjustments.rows.map((r) => ({
      ...r,
    }));
    const auditBefore = store.audit.create.mock.calls.length;

    await expect(
      reversals.decide(req.id, TENANT, scope, PREPARER, {
        intent_id: intent(10),
        decision: 'apply',
      }),
    ).rejects.toMatchObject({
      response: { code: 'FINANCE.SEPARATION_OF_DUTIES' },
    });

    expect(store.tx.ledger_adjustments.rows).toEqual(adjustmentsBefore);
    expect(store.audit.create.mock.calls.length).toBe(auditBefore);
  });

  it('separation of duty: a different authorized approver decides the same requested reversal and it is applied', async () => {
    const { store, reversals } = await allocatedLedger();
    const req = await reversals.request(
      TENANT,
      scope,
      PREPARER,
      requestBody(9),
    );

    const decided = await reversals.decide(req.id, TENANT, scope, APPROVER, {
      intent_id: intent(10),
      decision: 'apply',
    });

    expect(decided).toMatchObject({ id: req.id, status: 'applied' });
    expect(
      store.tx.ledger_adjustments.rows.find((r) => r.id === req.id),
    ).toMatchObject({ status: 'applied' });
  });
});
