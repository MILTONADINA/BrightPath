import { ConflictException } from '@nestjs/common';
import { ReconciliationEngineService } from './reconciliation-engine.service';

jest.mock('./finance-exact-relation-guard.helper', () => ({
  lockAndAssertInvoiceRelations: jest.fn().mockResolvedValue(undefined),
  lockAndAssertPaymentRelations: jest.fn().mockResolvedValue(undefined),
}));

// Focused unit tests for the overpayment idempotency guard (R42): a payment that
// was already reconciled (applyPaymentToInvoice claims 0 rows -> returns false)
// must NOT mint a fresh credit note, otherwise a payment left non-completed by a
// prior overpayment run fabricated a new spendable credit note on every
// subsequent auto-match — unbounded phantom credit.
describe('ReconciliationEngineService — overpayment idempotency', () => {
  const payment = {
    id: 'p1',
    tenant_id: 't1',
    student_id: 's1',
    amount: 150,
    currency: 'USD',
    metadata: { provider_reference: 'provider-1' },
  };
  const candidates = [
    { id: 'inv2', total_amount: 20, amount_paid: 0, currency: 'USD' },
  ];
  const cleanRelationRead = () =>
    Promise.resolve([
      {
        poisoned_invoice_relation: false,
        poisoned_payment_relation: false,
      },
    ]);

  function build(applied: boolean) {
    const txPayments = {
      findFirst: jest.fn(),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    };
    const prisma: any = {
      $transaction: jest.fn((fn: any) =>
        fn({ payments: txPayments, $queryRaw: cleanRelationRead }),
      ),
    };
    txPayments.findFirst.mockResolvedValue(payment);
    const matching: any = {
      findCandidateInvoicesTx: jest.fn().mockResolvedValue(candidates),
      tryMultipleInvoiceMatch: jest.fn().mockResolvedValue(null),
      tryPartialMatch: jest.fn().mockResolvedValue(null),
      applyPaymentToInvoice: jest.fn(async (...args: unknown[]) => {
        if (applied) {
          await (args[7] as (() => Promise<void>) | undefined)?.();
        }
        return applied;
      }),
    };
    const credit: any = {
      createCreditNote: jest.fn().mockResolvedValue({ id: 'cn1' }),
    };
    const service = new ReconciliationEngineService(prisma, matching, credit);
    return { service, matching, credit, txPayments };
  }

  it('rejects a pending row even when reconciliation is called directly', async () => {
    const pendingPayment = { ...payment, status: 'pending', invoice_id: null };
    const txPayments = {
      findFirst: jest.fn(({ where }: { where: Record<string, unknown> }) =>
        Promise.resolve(
          where.status === 'completed' &&
            where.invoice_id === null &&
            where.deleted_at === null
            ? null
            : pendingPayment,
        ),
      ),
      updateMany: jest.fn(),
    };
    const matching: any = {
      findCandidateInvoicesTx: jest.fn().mockResolvedValue([]),
      applyPaymentToInvoice: jest.fn(),
      tryMultipleInvoiceMatch: jest.fn(),
      tryPartialMatch: jest.fn(),
    };
    const service = new ReconciliationEngineService(
      {
        $transaction: (fn: any) =>
          fn({ payments: txPayments, $queryRaw: cleanRelationRead }),
      } as any,
      matching,
      { createCreditNote: jest.fn() } as any,
    );

    await expect(service.reconcilePayment('p1', 't1')).rejects.toThrow(
      'Payment p1 not found',
    );
    expect(matching.findCandidateInvoicesTx).not.toHaveBeenCalled();
  });

  it('mints a credit note + marks the payment completed when the apply lands', async () => {
    const { service, credit, txPayments } = build(true);

    const result = await service.reconcilePayment('p1', 't1');

    expect(result.status).toBe('overpayment');
    // Surplus 150 - 20 = 130 credited exactly once.
    expect(credit.createCreditNote).toHaveBeenCalledTimes(1);
    expect(credit.createCreditNote.mock.calls[0][0]).toEqual(
      expect.objectContaining({ amount: expect.anything() }),
    );
    // Payment marked terminal so it leaves the auto-match working set.
    expect(txPayments.updateMany).toHaveBeenCalledWith({
      where: {
        id: 'p1',
        tenant_id: 't1',
        invoice_id: 'inv2',
        deleted_at: null,
      },
      data: {
        status: 'completed',
        metadata: {
          provider_reference: 'provider-1',
          invoice_allocations: [{ invoice_id: 'inv2', amount: '20.00' }],
          overpayment_allocation: {
            invoice_id: 'inv2',
            invoice_amount: '20.00',
            credit_note_id: 'cn1',
            credit_note_amount: '130.00',
          },
        },
      },
    });
  });

  it('does NOT mint a credit note when the payment was already reconciled', async () => {
    const { service, credit, txPayments } = build(false); // apply claims 0 rows

    const result = await service.reconcilePayment('p1', 't1');

    expect(result.status).toBe('flagged');
    expect(credit.createCreditNote).not.toHaveBeenCalled(); // no phantom credit
    expect(txPayments.updateMany).not.toHaveBeenCalled();
  });

  it('does not report an exact match when the payment claim was already lost', async () => {
    const txPayments = {
      findFirst: jest.fn().mockResolvedValue({
        ...payment,
        amount: 20,
      }),
      updateMany: jest.fn(),
    };
    const prisma: any = {
      $transaction: jest.fn((fn: any) =>
        fn({ payments: txPayments, $queryRaw: cleanRelationRead }),
      ),
    };
    const matching: any = {
      findCandidateInvoicesTx: jest.fn().mockResolvedValue(candidates),
      applyPaymentToInvoice: jest.fn().mockResolvedValue(false),
      tryMultipleInvoiceMatch: jest.fn(),
      tryPartialMatch: jest.fn(),
    };
    const credit: any = { createCreditNote: jest.fn() };
    const service = new ReconciliationEngineService(prisma, matching, credit);

    const result = await service.reconcilePayment('p1', 't1');

    expect(result.status).toBe('flagged');
    expect(result.matched_invoices).toEqual([]);
    expect(matching.tryMultipleInvoiceMatch).not.toHaveBeenCalled();
  });

  it('does not classify a one-cent amount difference as an exact match', async () => {
    const txPayments = {
      findFirst: jest.fn().mockResolvedValue({
        ...payment,
        amount: 20.01,
      }),
      updateMany: jest.fn(),
    };
    const multiResult = {
      payment_id: 'p1',
      matched_invoices: ['inv2'],
      status: 'matched',
      confidence: 95,
      notes: 'non-exact',
    };
    const matching: any = {
      findCandidateInvoicesTx: jest.fn().mockResolvedValue(candidates),
      applyPaymentToInvoice: jest.fn(),
      tryMultipleInvoiceMatch: jest.fn().mockResolvedValue(multiResult),
      tryPartialMatch: jest.fn(),
    };
    const service = new ReconciliationEngineService(
      {
        $transaction: (fn: any) =>
          fn({ payments: txPayments, $queryRaw: cleanRelationRead }),
      } as any,
      matching,
      { createCreditNote: jest.fn() } as any,
    );

    const result = await service.reconcilePayment('p1', 't1');

    expect(result).toBe(multiResult);
    expect(matching.applyPaymentToInvoice).not.toHaveBeenCalled();
    expect(matching.tryMultipleInvoiceMatch).toHaveBeenCalledTimes(1);
  });

  it('rolls back the overpayment ledger transition when its final payment CAS is lost', async () => {
    const { service, credit, txPayments } = build(true);
    txPayments.updateMany.mockResolvedValue({ count: 0 });

    await expect(service.reconcilePayment('p1', 't1')).rejects.toBeInstanceOf(
      ConflictException,
    );
    expect(credit.createCreditNote).toHaveBeenCalledTimes(1);
  });
});
