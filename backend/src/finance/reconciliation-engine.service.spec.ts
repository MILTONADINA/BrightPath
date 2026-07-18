import { ReconciliationEngineService } from './reconciliation-engine.service';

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
  };
  const candidates = [
    { id: 'inv2', total_amount: 20, amount_paid: 0, currency: 'USD' },
  ];

  function build(applied: boolean) {
    const txPayments = { findFirst: jest.fn(), update: jest.fn() };
    const prisma: any = {
      $transaction: jest.fn((fn: any) => fn({ payments: txPayments })),
    };
    txPayments.findFirst.mockResolvedValue(payment);
    const matching: any = {
      findCandidateInvoicesTx: jest.fn().mockResolvedValue(candidates),
      tryMultipleInvoiceMatch: jest.fn().mockResolvedValue(null),
      tryPartialMatch: jest.fn().mockResolvedValue(null),
      applyPaymentToInvoice: jest.fn().mockResolvedValue(applied),
    };
    const credit: any = {
      createCreditNote: jest.fn().mockResolvedValue({ id: 'cn1' }),
    };
    const service = new ReconciliationEngineService(prisma, matching, credit);
    return { service, matching, credit, txPayments };
  }

  it('mints a credit note + marks the payment completed when the apply lands', async () => {
    const { service, credit, txPayments } = build(true);

    const result = await service.reconcilePayment('p1', 't1');

    expect(result.status).toBe('overpayment');
    // Surplus 150 - 20 = 130 credited exactly once.
    expect(credit.createCreditNote).toHaveBeenCalledTimes(1);
    expect(credit.createCreditNote.mock.calls[0][0]).toEqual(
      expect.objectContaining({ amount: 130 }),
    );
    // Payment marked terminal so it leaves the auto-match working set.
    expect(txPayments.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'p1' },
        data: { status: 'completed' },
      }),
    );
  });

  it('does NOT mint a credit note when the payment was already reconciled', async () => {
    const { service, credit, txPayments } = build(false); // apply claims 0 rows

    const result = await service.reconcilePayment('p1', 't1');

    expect(result.status).toBe('flagged');
    expect(credit.createCreditNote).not.toHaveBeenCalled(); // no phantom credit
    expect(txPayments.update).not.toHaveBeenCalled();
  });
});
