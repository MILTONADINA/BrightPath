import { Prisma } from '@prisma/client';
import { FinanceLedgerAllocationService } from './ledger-allocation.service';
import {
  LEDGER_APPROVED_ALLOCATION_POLICY,
  assertAutomaticAllocationPolicy,
} from './ledger.constants';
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
 * US-19.4 independent test: allocate concurrently from two sessions against
 * one settlement — totals are conserved and the loser is refused; with no
 * allocation policy nothing allocates automatically; a replay returns the
 * prior allocation (BP-BLUEPRINT-0265-R01-AC-001, -0268-R01-AC-001,
 * -0259-R02-AC-001, -0058-R04-AC-001).
 */
const INTENT_1 = 'cccccccc-cccc-4ccc-8ccc-000000000001';
const INTENT_2 = 'cccccccc-cccc-4ccc-8ccc-000000000002';

function setup(amount = '1000.00') {
  const store = ledgerStore();
  store.seedSettlement({ amount });
  store.seedInvoice({ id: INVOICE_A, total: '1000.00' });
  store.seedInvoice({ id: INVOICE_B, total: '1000.00' });
  return {
    store,
    service: new FinanceLedgerAllocationService(store.prisma as never),
  };
}

const body = (intent: string, obligation: string, amount: string) => ({
  intent_id: intent,
  currency: 'KES',
  lines: [{ obligation_id: obligation, amount }],
});

describe('US-19.4 allocate settled value exactly and visibly', () => {
  it('two concurrent sessions: one wins, the loser is refused, value is conserved', async () => {
    const { store, service } = setup('1000.00');
    const results = await Promise.allSettled([
      service.allocate(
        SETTLEMENT,
        TENANT,
        scope,
        PREPARER,
        body(INTENT_1, INVOICE_A, '700.00'),
      ),
      service.allocate(
        SETTLEMENT,
        TENANT,
        scope,
        PREPARER,
        body(INTENT_2, INVOICE_B, '700.00'),
      ),
    ]);
    const won = results.filter((r) => r.status === 'fulfilled');
    const lost = results.filter((r) => r.status === 'rejected');
    expect(won).toHaveLength(1);
    expect(lost).toHaveLength(1);
    expect((lost[0] as PromiseRejectedResult).reason).toMatchObject({
      code: 'FINANCE.HEADROOM.EXCEEDED',
    });
    expect(
      netAllocated(store.tx.ledger_allocations.rows).equals(
        new Prisma.Decimal('700.00'),
      ),
    ).toBe(true);
  });

  it('concurrent allocations racing on one obligation conserve the obligation headroom', async () => {
    const store = ledgerStore();
    store.seedSettlement({ amount: '5000.00' });
    store.seedInvoice({ id: INVOICE_A, total: '1000.00' });
    const service = new FinanceLedgerAllocationService(store.prisma as never);
    const results = await Promise.allSettled([
      service.allocate(
        SETTLEMENT,
        TENANT,
        scope,
        PREPARER,
        body(INTENT_1, INVOICE_A, '800.00'),
      ),
      service.allocate(
        SETTLEMENT,
        TENANT,
        scope,
        PREPARER,
        body(INTENT_2, INVOICE_A, '800.00'),
      ),
    ]);
    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    expect(store.tx.ledger_allocations.rows).toHaveLength(1);
  });

  it('a duplicate replay returns the prior allocation and writes nothing new', async () => {
    const { store, service } = setup();
    const first = await service.allocate(
      SETTLEMENT,
      TENANT,
      scope,
      PREPARER,
      body(INTENT_1, INVOICE_A, '300.00'),
    );
    const again = await service.allocate(
      SETTLEMENT,
      TENANT,
      scope,
      PREPARER,
      body(INTENT_1, INVOICE_A, '300.00'),
    );
    expect(again.replayed).toBe(true);
    expect(again.allocations.map((a) => a.id)).toEqual(
      first.allocations.map((a) => a.id),
    );
    expect(store.tx.ledger_allocations.rows).toHaveLength(1);
  });

  it('the same intent with different lines is a conflict, never a second effect', async () => {
    const { store, service } = setup();
    await service.allocate(
      SETTLEMENT,
      TENANT,
      scope,
      PREPARER,
      body(INTENT_1, INVOICE_A, '300.00'),
    );
    await expect(
      service.allocate(
        SETTLEMENT,
        TENANT,
        scope,
        PREPARER,
        body(INTENT_1, INVOICE_A, '301.00'),
      ),
    ).rejects.toMatchObject({
      response: { code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST' },
    });
    expect(store.tx.ledger_allocations.rows).toHaveLength(1);
  });

  it('without an approved allocation policy nothing allocates automatically (no oldest-first)', () => {
    expect(LEDGER_APPROVED_ALLOCATION_POLICY).toBeNull();
    expect(() => assertAutomaticAllocationPolicy()).toThrow(
      expect.objectContaining({ code: 'FINANCE.ALLOCATION_POLICY.ABSENT' }),
    );
  });

  it('settled value with no allocation stays visibly unallocated in the list', async () => {
    const { service } = setup('2500.00');
    const page = await service.list(SETTLEMENT, TENANT, scope, {});
    expect(page.data).toHaveLength(0);
    expect(page.complete).toBe(true);
    expect(page.settlement).toMatchObject({
      unallocated: '2500.00',
      allocated: '0.00',
      allocation_policy: null,
    });
  });

  it('a pending refund or reversal stays reserved: allocation cannot consume it', async () => {
    const { store, service } = setup('1000.00');
    store.tx.ledger_adjustments.rows.push({
      id: 'dddddddd-dddd-4ddd-8ddd-000000000001',
      tenant_id: TENANT,
      organization_id: store.tx.collection_settlements.rows[0].organization_id,
      settlement_id: SETTLEMENT,
      kind: 'refund',
      status: 'requested',
      amount: new Prisma.Decimal('600.00'),
      unwind_plan: null,
    });
    await expect(
      service.allocate(
        SETTLEMENT,
        TENANT,
        scope,
        PREPARER,
        body(INTENT_1, INVOICE_A, '500.00'),
      ),
    ).rejects.toMatchObject({ code: 'FINANCE.HEADROOM.EXCEEDED' });
  });
});

describe('BP-PAYMENT-ALLOCATE-001 US-19.4 allocate settled value exactly and visibly', () => {
  it('BP-PAYMENT-ALLOCATE-001 US-19.4 an accepted provider payment allocates nothing until it is captured, then only its exact value and never a second currency or cent', async () => {
    const { store, service } = setup('1000.00');
    const row = store.tx.collection_settlements.rows[0];
    Object.assign(row, {
      state: 'accepted',
      origin: 'provider',
      provider_account_ref: 'acct-1',
    });
    await expect(
      service.allocate(
        SETTLEMENT,
        TENANT,
        scope,
        PREPARER,
        body(INTENT_1, INVOICE_A, '400.00'),
      ),
    ).rejects.toMatchObject({ code: 'FINANCE.SETTLEMENT.NOT_CONCLUSIVE' });
    expect(store.tx.ledger_allocations.rows).toHaveLength(0);
    // The authenticated late callback concludes the settlement.
    row.state = 'captured';
    const first = await service.allocate(
      SETTLEMENT,
      TENANT,
      scope,
      PREPARER,
      body(INTENT_1, INVOICE_A, '400.00'),
    );
    expect(first.settlement).toMatchObject({
      allocated: '400.00',
      unallocated: '600.00',
    });
    await expect(
      service.allocate(SETTLEMENT, TENANT, scope, PREPARER, {
        intent_id: INTENT_2,
        currency: 'UGX',
        lines: [{ obligation_id: INVOICE_B, amount: '100.00' }],
      }),
    ).rejects.toMatchObject({ code: 'FINANCE.CURRENCY.MISMATCH' });
    const rest = await service.allocate(
      SETTLEMENT,
      TENANT,
      scope,
      PREPARER,
      body(INTENT_2, INVOICE_B, '600.00'),
    );
    expect(rest.settlement).toMatchObject({
      allocated: '1000.00',
      unallocated: '0.00',
    });
    await expect(
      service.allocate(
        SETTLEMENT,
        TENANT,
        scope,
        PREPARER,
        body('cccccccc-cccc-4ccc-8ccc-000000000003', INVOICE_A, '0.01'),
      ),
    ).rejects.toMatchObject({ code: 'FINANCE.HEADROOM.EXCEEDED' });
    expect(
      netAllocated(store.tx.ledger_allocations.rows).equals(
        new Prisma.Decimal('1000.00'),
      ),
    ).toBe(true);
  });
});
