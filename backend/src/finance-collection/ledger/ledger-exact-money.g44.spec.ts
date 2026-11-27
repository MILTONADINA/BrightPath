import { Prisma } from '@prisma/client';
import { ErrorCode } from '../../common/errors/error-codes';
import { FinanceLedgerAllocationService } from './ledger-allocation.service';
import {
  INVOICE_A,
  INVOICE_B,
  PREPARER,
  SETTLEMENT,
  TENANT,
  ledgerStore,
  netAllocated,
  scope,
} from './ledger.spec-helper';

/**
 * PREFLIGHT G4.4 exact money for BP-PAYMENT-ALLOCATE-001: line sums are
 * Decimal, never binary floating point, so 0.10 + 0.20 fills a 0.30
 * settlement exactly, and every money field leaves the service as an exact
 * decimal string with its row currency. The real-PostgreSQL concurrency half
 * is ledger-headroom.postgres.integration.spec.ts.
 */
const intent = (n: number) =>
  `cccccccc-cccc-4ccc-8ccc-${String(n).padStart(12, '0')}`;

describe('G4.4 BP-PAYMENT-ALLOCATE-001 exact decimal allocation', () => {
  it('0.10 + 0.20 consumes a 0.30 settlement exactly and leaves "0.00"', async () => {
    const store = ledgerStore();
    store.seedSettlement({ amount: '0.30' });
    store.seedInvoice({ id: INVOICE_A, total: '1.00' });
    store.seedInvoice({ id: INVOICE_B, total: '1.00' });
    const service = new FinanceLedgerAllocationService(store.prisma as never);
    const out = await service.allocate(SETTLEMENT, TENANT, scope, PREPARER, {
      intent_id: intent(1),
      currency: 'KES',
      lines: [
        { obligation_id: INVOICE_A, amount: '0.10' },
        { obligation_id: INVOICE_B, amount: '0.20' },
      ],
    });
    expect(out.settlement).toMatchObject({
      amount: '0.30',
      allocated: '0.30',
      unallocated: '0.00',
      currency: 'KES',
    });
    expect(
      netAllocated(store.tx.ledger_allocations.rows).equals(
        new Prisma.Decimal('0.30'),
      ),
    ).toBe(true);
    // JSON wire shape: every money value is a string next to its currency.
    const wire = JSON.parse(JSON.stringify(out)) as {
      allocations: Array<Record<string, unknown>>;
      settlement: Record<string, unknown>;
    };
    for (const a of wire.allocations) {
      expect(typeof a.amount).toBe('string');
      expect(a.currency).toBe('KES');
    }
    for (const k of [
      'amount',
      'allocated',
      'returned',
      'reserved',
      'unallocated',
    ]) {
      expect(typeof wire.settlement[k]).toBe('string');
    }
  });

  it('refuses a third decimal place instead of rounding it', async () => {
    const store = ledgerStore();
    store.seedSettlement({ amount: '1.00' });
    store.seedInvoice({ id: INVOICE_A, total: '1.00' });
    const service = new FinanceLedgerAllocationService(store.prisma as never);
    await expect(
      service.allocate(SETTLEMENT, TENANT, scope, PREPARER, {
        intent_id: intent(2),
        currency: 'KES',
        lines: [{ obligation_id: INVOICE_A, amount: '0.105' }],
      }),
    ).rejects.toMatchObject({ code: ErrorCode.VALIDATION_FIELD_INVALID });
    expect(store.tx.ledger_allocations.rows).toHaveLength(0);
  });
});
