import { Prisma } from '@prisma/client';
import { FinanceWaiverService } from '../finance-waiver.service';
import { FinanceLedgerAllocationService } from './ledger-allocation.service';
import { FinanceLedgerCreditService } from './ledger-credit.service';
import { loadLedgerObligation } from './ledger-headroom.helper';
import {
  APPROVER,
  INVOICE_A,
  PAYER,
  PREPARER,
  SETTLEMENT,
  TENANT,
  ledgerStore,
  scope,
} from './ledger.spec-helper';

/**
 * Feature 19 row proof, US-19.5 (BP-INVOICE-CREDIT-001, BP-INVOICE-WAIVER-001,
 * BP-BLUEPRINT-0256-R01-AC-001): credits and waivers are ledger facts under the
 * ONE shared obligation headroom. Excess, cross-currency and cross-payer credit
 * is refused; a correction after partial settlement appends a linked credit and
 * never touches the old invoice or payment; an applied waiver reduces the
 * obligation's remaining headroom exactly like a credit and still produces no
 * settlement, no allocation and no amount_paid change. Real credit/waiver/
 * allocation services against the serialised in-memory ledger store.
 */
const intent = (n: number) =>
  `19511951-1951-4195-8195-${String(n).padStart(12, '0')}`;

function setup(total = '1000.00', paid = '400.00') {
  const store = ledgerStore();
  store.seedInvoice({ id: INVOICE_A, total, paid });
  return {
    store,
    credits: new FinanceLedgerCreditService(store.prisma as never),
    waivers: new FinanceWaiverService(store.prisma as never),
    allocations: new FinanceLedgerAllocationService(store.prisma as never),
  };
}

const credit = (
  n: number,
  amount: string,
  extra: Record<string, unknown> = {},
) =>
  ({
    intent_id: intent(n),
    obligation_id: INVOICE_A,
    amount,
    currency: 'KES',
    reason: 'Fee correction',
    ...extra,
  }) as never;

const waiver = (
  n: number,
  amount: string,
  extra: Record<string, unknown> = {},
) =>
  ({
    intent_id: intent(n),
    invoice_id: INVOICE_A,
    amount,
    currency: 'KES',
    reason: 'Bursary committee decision',
    policy_reference: 'school-waiver-policy-v1',
    ...extra,
  }) as never;

describe('US-19.5 BP-INVOICE-CREDIT-001 credits refuse anything beyond the one headroom', () => {
  it('US-19.5 BP-INVOICE-CREDIT-001 a credit of one cent more than the remaining headroom is refused', async () => {
    const { store, credits } = setup('1000.00', '400.00');
    const obligation = await loadLedgerObligation(store.tx as never, {
      tenantId: TENANT,
      obligationId: INVOICE_A,
      scope,
    });
    expect(obligation.headroom.toFixed(2)).toBe('600.00');
    await expect(
      credits.request(TENANT, scope, PREPARER, credit(1, '600.01')),
    ).rejects.toMatchObject({ code: 'FINANCE.HEADROOM.EXCEEDED' });
    expect(store.tx.ledger_adjustments.rows).toHaveLength(0);
  });

  it('US-19.5 BP-INVOICE-CREDIT-001 cross-currency and cross-payer credit are refused', async () => {
    const { store, credits } = setup();
    await expect(
      credits.request(
        TENANT,
        scope,
        PREPARER,
        credit(2, '10.00', { currency: 'TZS' }),
      ),
    ).rejects.toMatchObject({ code: 'FINANCE.CURRENCY.MISMATCH' });
    await expect(
      credits.request(
        TENANT,
        scope,
        PREPARER,
        credit(3, '10.00', { payer_ref: PAYER }),
      ),
    ).rejects.toMatchObject({ code: 'FINANCE.PAYER.MISMATCH' });
    expect(store.tx.ledger_adjustments.rows).toHaveLength(0);
  });

  it('US-19.5 BP-BLUEPRINT-0256-R01-AC-001 a correction after partial settlement appends a linked credit and leaves the old invoice and payment untouched', async () => {
    const { store, credits } = setup('1000.00', '400.00');
    const before = await store.tx.invoices.findFirst({
      where: { id: INVOICE_A, tenant_id: TENANT },
    });
    const c = await credits.request(
      TENANT,
      scope,
      PREPARER,
      credit(4, '250.00', { correction_of: 'old-invoice-line' }),
    );
    await credits.decide(c.id, TENANT, scope, APPROVER, {
      intent_id: intent(5),
      decision: 'apply',
    } as never);
    const row = store.tx.ledger_adjustments.rows[0];
    expect(row).toMatchObject({ kind: 'credit', status: 'applied' });
    expect(row.correction_of).toBe('old-invoice-line');
    // The superseding fact never rewrites the original obligation.
    expect(store.tx.invoices.update).not.toHaveBeenCalled();
    expect(store.tx.invoices.updateMany).not.toHaveBeenCalled();
    const after = await store.tx.invoices.findFirst({
      where: { id: INVOICE_A, tenant_id: TENANT },
    });
    expect(after).toEqual(before);
    expect((after?.amount_paid as Prisma.Decimal).toFixed(2)).toBe('400.00');
    expect(store.tx.payments.create).not.toHaveBeenCalled();
    // A credit is not cash: settlement headroom is untouched.
    expect(store.tx.collection_settlements.rows).toHaveLength(0);
  });
});

describe('US-19.5 BP-INVOICE-WAIVER-001 a waiver shares the headroom and never impersonates payment', () => {
  it('US-19.5 BP-INVOICE-WAIVER-001 an applied waiver reduces the obligation headroom exactly like a credit and yields no settlement, allocation or amount_paid change', async () => {
    const { store, waivers } = setup('1000.00', '400.00');
    const w = await waivers.request(
      TENANT,
      scope,
      PREPARER,
      waiver(6, '300.00'),
    );
    await waivers.decide(w.id, TENANT, scope, APPROVER, {
      intent_id: intent(7),
      decision: 'apply',
    } as never);
    const obligation = await loadLedgerObligation(store.tx as never, {
      tenantId: TENANT,
      obligationId: INVOICE_A,
      scope,
    });
    // 1000 − 400 recorded paid − 300 applied waiver = 300 remaining.
    expect(obligation.headroom.toFixed(2)).toBe('300.00');
    expect(obligation.waived.toFixed(2)).toBe('300.00');
    expect(store.tx.collection_settlements.rows).toHaveLength(0);
    expect(store.tx.ledger_allocations.rows).toHaveLength(0);
    expect(store.tx.payments.update).not.toHaveBeenCalled();
    expect(store.tx.payments.updateMany).not.toHaveBeenCalled();
    expect(store.tx.invoices.update).not.toHaveBeenCalled();
  });

  it('US-19.5 BP-INVOICE-WAIVER-001 a waiver cannot overrun the headroom an allocation already claims', async () => {
    const { store, waivers, allocations } = setup('1000.00', '0.00');
    store.seedSettlement({ amount: '1000.00', source_payment_id: SETTLEMENT });
    await allocations.allocate(SETTLEMENT, TENANT, scope, PREPARER, {
      intent_id: intent(8),
      currency: 'KES',
      lines: [{ obligation_id: INVOICE_A, amount: '800.00' }],
    } as never);
    await expect(
      waivers.request(TENANT, scope, PREPARER, waiver(9, '200.01')),
    ).rejects.toMatchObject({ code: 'FINANCE.HEADROOM.EXCEEDED' });
    await expect(
      waivers.request(TENANT, scope, PREPARER, waiver(10, '200.00')),
    ).resolves.toBeDefined();
  });

  it('US-19.5 BP-INVOICE-WAIVER-001 the requester of a waiver cannot decide it', async () => {
    const { waivers } = setup();
    const w = await waivers.request(
      TENANT,
      scope,
      PREPARER,
      waiver(11, '10.00'),
    );
    await expect(
      waivers.decide(w.id, TENANT, scope, PREPARER, {
        intent_id: intent(12),
        decision: 'apply',
      } as never),
    ).rejects.toMatchObject({ code: 'FINANCE.SEPARATION_OF_DUTIES' });
  });
});
