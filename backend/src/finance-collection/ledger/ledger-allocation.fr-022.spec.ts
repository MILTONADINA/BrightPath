import { NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { FinanceLedgerAllocationService } from './ledger-allocation.service';
import {
  INVOICE_A,
  INVOICE_B,
  OTHER_SCHOOL,
  OTHER_STUDENT,
  PAYER,
  PREPARER,
  SETTLEMENT,
  TENANT,
  ledgerStore,
  netAllocated,
  scope,
} from './ledger.spec-helper';

/**
 * FR-022 / BP-PAYMENT-ALLOCATE-001: allocate one conclusively captured or
 * manual settlement across eligible obligations, conserving total captured
 * and unallocated headroom.
 */
const intent = (n: number) =>
  `bbbbbbbb-bbbb-4bbb-8bbb-${String(n).padStart(12, '0')}`;

function setup(settlement: Record<string, unknown> & { amount: string }) {
  const store = ledgerStore();
  store.seedSettlement(settlement);
  store.seedInvoice({ id: INVOICE_A, total: '3000.00' });
  store.seedInvoice({ id: INVOICE_B, total: '4000.00' });
  const service = new FinanceLedgerAllocationService(store.prisma as never);
  return { store, service };
}

const allocate = (
  service: FinanceLedgerAllocationService,
  n: number,
  lines: Array<[string, string]>,
  currency = 'KES',
) =>
  service.allocate(SETTLEMENT, TENANT, scope, PREPARER, {
    intent_id: intent(n),
    currency,
    lines: lines.map(([obligation_id, amount]) => ({ obligation_id, amount })),
  });

describe('FR-022 ledger allocation (BP-PAYMENT-ALLOCATE-AC-001)', () => {
  it('allocates a manual settlement partially and keeps the remainder visibly unallocated', async () => {
    const { store, service } = setup({ amount: '5000.00' });
    const res = await allocate(service, 1, [[INVOICE_A, '1200.00']]);
    expect(res.replayed).toBe(false);
    expect(res.settlement).toMatchObject({
      is_settled: true,
      allocated: '1200.00',
      unallocated: '3800.00',
      allocation_policy: null,
    });
    expect(store.tx.invoices.update).not.toHaveBeenCalled();
    expect(store.tx.invoices.updateMany).not.toHaveBeenCalled();
    expect(store.audit.create).toHaveBeenCalledTimes(1);
  });

  it('refuses an amount above the settlement unallocated value', async () => {
    const { store, service } = setup({ amount: '1000.00' });
    await expect(
      allocate(service, 2, [
        [INVOICE_A, '600.00'],
        [INVOICE_B, '600.00'],
      ]),
    ).rejects.toMatchObject({ code: 'FINANCE.HEADROOM.EXCEEDED' });
    expect(store.tx.ledger_allocations.rows).toHaveLength(0);
  });

  it('refuses an amount above the obligation headroom (legacy paid counts)', async () => {
    const { store, service } = setup({ amount: '5000.00' });
    store.seedInvoice({
      id: '88888888-8888-4888-8888-888888888883',
      total: '1000.00',
      paid: '900.00',
    });
    await expect(
      allocate(service, 3, [
        ['88888888-8888-4888-8888-888888888883', '200.00'],
      ]),
    ).rejects.toMatchObject({ code: 'FINANCE.HEADROOM.EXCEEDED' });
  });

  it('refuses a wrong currency', async () => {
    const { service } = setup({ amount: '5000.00' });
    await expect(
      allocate(service, 4, [[INVOICE_A, '100.00']], 'UGX'),
    ).rejects.toMatchObject({ code: 'FINANCE.CURRENCY.MISMATCH' });
  });

  it('refuses an obligation of another learner', async () => {
    const { store, service } = setup({ amount: '5000.00' });
    const other = '88888888-8888-4888-8888-888888888884';
    store.seedInvoice({ id: other, total: '500.00', studentId: OTHER_STUDENT });
    await expect(
      allocate(service, 5, [[other, '100.00']]),
    ).rejects.toMatchObject({ code: 'FINANCE.LEARNER.MISMATCH' });
  });

  it('refuses a payer-directed settlement against an obligation with no bound payer', async () => {
    const { service } = setup({ amount: '5000.00', payer_ref: PAYER });
    await expect(
      allocate(service, 6, [[INVOICE_A, '100.00']]),
    ).rejects.toMatchObject({ code: 'FINANCE.PAYER.MISMATCH' });
  });

  it('never reaches an obligation in a sibling school', async () => {
    const { store, service } = setup({ amount: '5000.00' });
    const sibling = '88888888-8888-4888-8888-888888888885';
    store.seedInvoice({
      id: sibling,
      total: '500.00',
      organizationId: OTHER_SCHOOL,
    });
    await expect(
      allocate(service, 7, [[sibling, '100.00']]),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('allocates nothing from accepted or indeterminate funds', async () => {
    for (const state of ['accepted', 'indeterminate', 'failed']) {
      const { store, service } = setup({
        amount: '5000.00',
        state,
        origin: 'provider',
        provider_account_ref: 'acct-1',
      });
      await expect(
        allocate(service, 8, [[INVOICE_A, '100.00']]),
      ).rejects.toMatchObject({ code: 'FINANCE.SETTLEMENT.NOT_CONCLUSIVE' });
      expect(store.tx.ledger_allocations.rows).toHaveLength(0);
    }
  });

  it('refuses one obligation named twice in one allocation', async () => {
    const { service } = setup({ amount: '5000.00' });
    await expect(
      allocate(service, 9, [
        [INVOICE_A, '10.00'],
        [INVOICE_A, '10.00'],
      ]),
    ).rejects.toMatchObject({ code: 'VALIDATION.FIELD_INVALID' });
  });

  it('conserves exact value across correction: net allocated never exceeds the settlement', async () => {
    const { store, service } = setup({ amount: '2000.00' });
    await allocate(service, 10, [[INVOICE_A, '1500.00']]);
    await expect(
      allocate(service, 11, [[INVOICE_B, '600.00']]),
    ).rejects.toMatchObject({ code: 'FINANCE.HEADROOM.EXCEEDED' });
    await allocate(service, 12, [[INVOICE_B, '500.00']]);
    expect(
      netAllocated(store.tx.ledger_allocations.rows).equals(
        new Prisma.Decimal('2000.00'),
      ),
    ).toBe(true);
  });
});

describe('BP-PAYMENT-ALLOCATE-001 FR-022 allocate one settlement across eligible obligations', () => {
  it('BP-PAYMENT-ALLOCATE-001 FR-022 two explicit lines append one fact each under the settlement school and tenant, and a replay and a foreign tenant add nothing', async () => {
    const { store, service } = setup({ amount: '5000.00' });
    const res = await allocate(service, 31, [
      [INVOICE_B, '700.00'],
      [INVOICE_A, '1300.00'],
    ]);
    expect(res.replayed).toBe(false);
    expect(res.settlement).toMatchObject({
      allocated: '2000.00',
      unallocated: '3000.00',
    });
    const rows = store.tx.ledger_allocations.rows;
    expect(rows).toHaveLength(2);
    expect(rows.map((r) => [r.obligation_id, String(r.amount)]).sort()).toEqual(
      [
        [INVOICE_A, '1300'],
        [INVOICE_B, '700'],
      ].sort(),
    );
    for (const r of rows) {
      expect(r).toMatchObject({
        tenant_id: TENANT,
        organization_id: scope.organizationIds[0],
        settlement_id: SETTLEMENT,
        currency: 'KES',
        kind: 'allocate',
      });
    }
    // The obligations and the settlement are read under tenant + school.
    const lookups = store.tx.invoices.findFirst.mock.calls as unknown as Array<
      [{ where: Record<string, unknown> }]
    >;
    expect(lookups.length).toBeGreaterThanOrEqual(2);
    for (const [{ where }] of lookups) expect(where.tenant_id).toBe(TENANT);
    expect(store.tx.invoices.update).not.toHaveBeenCalled();
    const replay = await allocate(service, 31, [
      [INVOICE_A, '1300.00'],
      [INVOICE_B, '700.00'],
    ]);
    expect(replay.replayed).toBe(true);
    expect(rows).toHaveLength(2);
    await expect(
      service.allocate(
        SETTLEMENT,
        '99999999-9999-4999-8999-999999999999',
        scope,
        PREPARER,
        {
          intent_id: intent(32),
          currency: 'KES',
          lines: [{ obligation_id: INVOICE_A, amount: '1.00' }],
        },
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(rows).toHaveLength(2);
  });
});
