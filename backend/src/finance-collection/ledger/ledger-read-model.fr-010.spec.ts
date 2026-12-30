import { Prisma } from '@prisma/client';
import { FinanceLedgerAllocationService } from './ledger-allocation.service';
import { FinanceLedgerReadModelService } from './ledger-read-model.service';
import {
  INVOICE_A,
  PREPARER,
  SCHOOL,
  SETTLEMENT,
  STUDENT,
  TENANT,
  ledgerStore,
  scope,
} from './ledger.spec-helper';

/**
 * FR-010 / BP-CAND-0476 / BP-BLUEPRINT-0476-R03-AC-001: fee policy,
 * obligation, settlement, allocation and adjustment are separate exact-money
 * states. An invoice plus a provider initiation without settled funds never
 * shows settled in balance or receipt; reports reconcile per currency and
 * never sum currencies.
 */
describe('FR-010 ledger read model', () => {
  it('an invoice with an accepted (initiated) provider payment is not settled anywhere', async () => {
    const store = ledgerStore();
    store.seedInvoice({ id: INVOICE_A, total: '1000.00' });
    store.seedSettlement({
      amount: '1000.00',
      state: 'accepted',
      origin: 'provider',
      provider_account_ref: 'acct-1',
    });
    const readModel = new FinanceLedgerReadModelService(store.prisma as never);
    const balance = await readModel.balance(INVOICE_A, TENANT, scope);
    expect(balance).toMatchObject({
      settlement_state: 'unsettled',
      settled_allocated: '0.00',
      outstanding: '1000.00',
    });
    const receipt = await readModel.receipt(SETTLEMENT, TENANT, scope);
    expect(receipt).toMatchObject({ label: 'not_settled', is_settled: false });
  });

  it('only a distinct manual or captured transition plus allocation shows settled', async () => {
    const store = ledgerStore();
    store.seedInvoice({ id: INVOICE_A, total: '1000.00' });
    store.seedSettlement({ amount: '1000.00' });
    const allocations = new FinanceLedgerAllocationService(
      store.prisma as never,
    );
    const readModel = new FinanceLedgerReadModelService(store.prisma as never);
    const receipt = await readModel.receipt(SETTLEMENT, TENANT, scope);
    expect(receipt).toMatchObject({ label: 'settled', unallocated: '1000.00' });
    expect(
      (await readModel.balance(INVOICE_A, TENANT, scope)).settlement_state,
    ).toBe('unsettled');
    await allocations.allocate(SETTLEMENT, TENANT, scope, PREPARER, {
      intent_id: '13131313-1313-4131-8131-000000000001',
      currency: 'KES',
      lines: [{ obligation_id: INVOICE_A, amount: '1000.00' }],
    });
    expect(await readModel.balance(INVOICE_A, TENANT, scope)).toMatchObject({
      settlement_state: 'settled',
      outstanding: '0.00',
    });
  });

  it('legacy amount_paid and credits reduce outstanding but never read as settlement', async () => {
    const store = ledgerStore();
    store.seedInvoice({ id: INVOICE_A, total: '1000.00', paid: '1000.00' });
    const readModel = new FinanceLedgerReadModelService(store.prisma as never);
    expect(await readModel.balance(INVOICE_A, TENANT, scope)).toMatchObject({
      legacy_recorded_paid: '1000.00',
      settled_allocated: '0.00',
      outstanding: '0.00',
      settlement_state: 'unsettled',
    });
  });

  it('reconciles per currency and never sums currencies', async () => {
    const store = ledgerStore();
    const base = {
      tenant_id: TENANT,
      organization_id: SCHOOL,
      student_id: STUDENT,
      origin: 'manual',
      state: 'manual',
    };
    store.tx.collection_settlements.rows.push(
      {
        ...base,
        id: 's1',
        currency: 'KES',
        amount: new Prisma.Decimal('1000.00'),
      },
      {
        ...base,
        id: 's2',
        currency: 'UGX',
        amount: new Prisma.Decimal('50000.00'),
      },
      {
        ...base,
        id: 's3',
        currency: 'KES',
        state: 'indeterminate',
        origin: 'provider',
        amount: new Prisma.Decimal('300.00'),
      },
    );
    const readModel = new FinanceLedgerReadModelService(store.prisma as never);
    const report = await readModel.reconciliation(TENANT, scope, {});
    expect(report.complete).toBe(true);
    expect(report.currencies).toEqual([
      expect.objectContaining({
        currency: 'KES',
        settled: '1000.00',
        not_settled: '300.00',
        conserved: true,
      }),
      expect.objectContaining({
        currency: 'UGX',
        settled: '50000.00',
        not_settled: '0.00',
        conserved: true,
      }),
    ]);
  });

  it('refuses a school outside the caller scope', async () => {
    const store = ledgerStore();
    const readModel = new FinanceLedgerReadModelService(store.prisma as never);
    await expect(
      readModel.reconciliation(TENANT, scope, {
        organization_id: '29999999-2222-4222-8222-222222222222',
      }),
    ).rejects.toThrow('School not in scope');
  });
});
