import { Prisma } from '@prisma/client';
import { FinanceLedgerAllocationService } from './ledger-allocation.service';
import { appendCreditNoteCredit } from './ledger-credit-note.helper';
import { FinanceLedgerCreditService } from './ledger-credit.service';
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
 * FR-018 / BP-INVOICE-CREDIT-001: one authorized exact credit is a distinct
 * ledger fact. Excess, cross-currency and cross-payer credit is refused; the
 * headroom is shared with allocation and waiver; a correction after partial
 * settlement appends a linked credit without modifying the old invoice or
 * payment (BP-INVOICE-CREDIT-AC-001, BP-BLUEPRINT-0256-R01-AC-001,
 * BP-BLUEPRINT-0269-R04-AC-001).
 */
const intent = (n: number) =>
  `eeeeeeee-eeee-4eee-8eee-${String(n).padStart(12, '0')}`;

function setup(total = '1000.00') {
  const store = ledgerStore();
  store.seedInvoice({ id: INVOICE_A, total });
  return {
    store,
    credits: new FinanceLedgerCreditService(store.prisma as never),
  };
}

const credit = (
  n: number,
  amount: string,
  extra: Record<string, unknown> = {},
) => ({
  intent_id: intent(n),
  obligation_id: INVOICE_A,
  amount,
  currency: 'KES',
  reason: 'Fee correction after board decision',
  ...extra,
});

describe('FR-018 ledger credits', () => {
  it('records a credit as its own fact and never as payment or an invoice edit', async () => {
    const { store, credits } = setup();
    const res = await credits.request(
      TENANT,
      scope,
      PREPARER,
      credit(1, '200.00'),
    );
    expect(res).toMatchObject({
      kind: 'credit',
      status: 'requested',
      is_payment: false,
    });
    const decided = await credits.decide(res.id, TENANT, scope, APPROVER, {
      intent_id: intent(2),
      decision: 'apply',
    });
    expect(decided.status).toBe('applied');
    expect(store.tx.invoices.update).not.toHaveBeenCalled();
    expect(store.tx.invoices.updateMany).not.toHaveBeenCalled();
    expect(store.tx.payments.create).not.toHaveBeenCalled();
  });

  it('refuses excess credit', async () => {
    const { credits } = setup('100.00');
    await expect(
      credits.request(TENANT, scope, PREPARER, credit(3, '100.01')),
    ).rejects.toMatchObject({
      code: 'FINANCE.HEADROOM.EXCEEDED',
    });
  });

  it('refuses cross-currency credit', async () => {
    const { credits } = setup();
    await expect(
      credits.request(
        TENANT,
        scope,
        PREPARER,
        credit(4, '10.00', { currency: 'TZS' }),
      ),
    ).rejects.toMatchObject({ code: 'FINANCE.CURRENCY.MISMATCH' });
  });

  it('refuses cross-payer credit', async () => {
    const { credits } = setup();
    await expect(
      credits.request(
        TENANT,
        scope,
        PREPARER,
        credit(5, '10.00', { payer_ref: PAYER }),
      ),
    ).rejects.toMatchObject({ code: 'FINANCE.PAYER.MISMATCH' });
  });

  it('the requester can never approve their own credit', async () => {
    const { credits } = setup();
    const res = await credits.request(
      TENANT,
      scope,
      PREPARER,
      credit(6, '10.00'),
    );
    await expect(
      credits.decide(res.id, TENANT, scope, PREPARER, {
        intent_id: intent(7),
        decision: 'apply',
      }),
    ).rejects.toMatchObject({ code: 'FINANCE.SEPARATION_OF_DUTIES' });
  });

  it('a pending credit reserves headroom shared with a waiver and an allocation', async () => {
    const { store, credits } = setup('1000.00');
    store.tx.finance_waivers.rows.push({
      id: 'w1',
      tenant_id: TENANT,
      organization_id: SCHOOL,
      invoice_id: INVOICE_A,
      status: 'requested',
      amount: new Prisma.Decimal('400.00'),
    });
    await credits.request(TENANT, scope, PREPARER, credit(8, '500.00'));
    store.seedSettlement({ amount: '1000.00' });
    const allocations = new FinanceLedgerAllocationService(
      store.prisma as never,
    );
    await expect(
      allocations.allocate(SETTLEMENT, TENANT, scope, PREPARER, {
        intent_id: intent(9),
        currency: 'KES',
        lines: [{ obligation_id: INVOICE_A, amount: '100.01' }],
      }),
    ).rejects.toMatchObject({ code: 'FINANCE.HEADROOM.EXCEEDED' });
  });

  it('racing credits keep one remaining headroom', async () => {
    const { store, credits } = setup('1000.00');
    const results = await Promise.allSettled([
      credits.request(TENANT, scope, PREPARER, credit(10, '600.00')),
      credits.request(TENANT, scope, PREPARER, credit(11, '600.00')),
    ]);
    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    expect(store.tx.ledger_adjustments.rows).toHaveLength(1);
  });

  it('a correction after partial settlement appends a linked credit and leaves history unchanged', async () => {
    const { store, credits } = setup('1000.00');
    store.seedSettlement({ amount: '400.00' });
    const allocations = new FinanceLedgerAllocationService(
      store.prisma as never,
    );
    await allocations.allocate(SETTLEMENT, TENANT, scope, PREPARER, {
      intent_id: intent(12),
      currency: 'KES',
      lines: [{ obligation_id: INVOICE_A, amount: '400.00' }],
    });
    const before = JSON.stringify(store.tx.ledger_allocations.rows);
    const res = await credits.request(
      TENANT,
      scope,
      PREPARER,
      credit(13, '150.00', { correction_of: 'invoice-item:tuition-term-1' }),
    );
    expect(res.correction_of).toBe('invoice-item:tuition-term-1');
    expect(JSON.stringify(store.tx.ledger_allocations.rows)).toBe(before);
    expect(store.tx.invoices.updateMany).not.toHaveBeenCalled();
  });

  it('a replayed credit request returns the prior fact', async () => {
    const { store, credits } = setup();
    const a = await credits.request(
      TENANT,
      scope,
      PREPARER,
      credit(14, '10.00'),
    );
    const b = await credits.request(
      TENANT,
      scope,
      PREPARER,
      credit(14, '10.00'),
    );
    expect(b.id).toBe(a.id);
    expect(store.tx.ledger_adjustments.rows).toHaveLength(1);
  });

  it('a legacy credit-note redemption lands as an applied credit fact, not amount_paid', async () => {
    const { store } = setup('300.00');
    const out = await appendCreditNoteCredit(store.tx as never, {
      tenantId: TENANT,
      invoiceId: INVOICE_A,
      creditNoteId: 'ffffffff-ffff-4fff-8fff-000000000001',
      applicationId: 'ffffffff-ffff-4fff-8fff-000000000002',
      amount: new Prisma.Decimal('300.00'),
      currency: 'KES',
      actorId: PREPARER,
      actorScope: scope,
    });
    expect(out.adjustmentId).toBeDefined();
    expect(store.tx.ledger_adjustments.rows[0]).toMatchObject({
      kind: 'credit',
      origin: 'credit_note',
      status: 'applied',
    });
    expect(store.tx.invoices.updateMany).not.toHaveBeenCalled();
    await expect(
      appendCreditNoteCredit(store.tx as never, {
        tenantId: TENANT,
        invoiceId: INVOICE_A,
        creditNoteId: 'ffffffff-ffff-4fff-8fff-000000000001',
        applicationId: 'ffffffff-ffff-4fff-8fff-000000000003',
        amount: new Prisma.Decimal('0.01'),
        currency: 'KES',
        actorId: PREPARER,
        actorScope: scope,
      }),
    ).rejects.toMatchObject({ code: 'FINANCE.HEADROOM.EXCEEDED' });
  });
});
