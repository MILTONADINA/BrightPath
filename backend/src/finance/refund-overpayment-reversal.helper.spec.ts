import { reverseInvoiceCreditForRefund } from './refund-invoice-reversal.helper';
import { reverseOverpaymentRefund } from './refund-overpayment-reversal.helper';

jest.mock('./refund-invoice-reversal.helper', () => ({
  reverseInvoiceCreditForRefund: jest.fn(),
}));

const reverseInvoice = reverseInvoiceCreditForRefund as jest.MockedFunction<
  typeof reverseInvoiceCreditForRefund
>;

const overpayment = (creditNoteId: string | null = 'credit-1') => ({
  amount: 150,
  invoice_id: 'invoice-1',
  metadata: {
    invoice_allocations: [{ invoice_id: 'invoice-1', amount: 100 }],
    overpayment_allocation: {
      invoice_id: 'invoice-1',
      invoice_amount: 100,
      credit_note_id: creditNoteId,
      credit_note_amount: 50,
    },
  } as Record<string, unknown>,
});

describe('reverseOverpaymentRefund', () => {
  beforeEach(() => jest.clearAllMocks());

  it('tracks repeated partial refunds across the invoice and surplus note', async () => {
    reverseInvoice.mockResolvedValue(true);
    const tx: any = {
      credit_notes: {
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
    };
    const payment = overpayment();

    await expect(
      reverseOverpaymentRefund(tx, 'tenant-1', payment, 75),
    ).resolves.toBe(true);
    payment.metadata.manual_refunded_amount = 75;
    await expect(
      reverseOverpaymentRefund(tx, 'tenant-1', payment, 75),
    ).resolves.toBe(true);

    expect(reverseInvoice.mock.calls.map((call) => call.slice(1))).toEqual([
      ['tenant-1', 'invoice-1', 50],
      ['tenant-1', 'invoice-1', 50],
    ]);
    const debits = tx.credit_notes.updateMany.mock.calls.filter(
      ([arg]: any[]) => arg.data.remaining_balance,
    );
    expect(
      debits.map(([arg]: any[]) => arg.data.remaining_balance.decrement),
    ).toEqual([25, 25]);
    expect(payment.metadata.manual_overpayment_refund).toEqual({
      invoice_amount: 100,
      credit_note_amount: 50,
    });
  });

  it('fails closed when the originating surplus note was already spent', async () => {
    reverseInvoice.mockResolvedValue(true);
    const tx: any = {
      credit_notes: {
        updateMany: jest.fn().mockResolvedValue({ count: 0 }),
      },
    };
    const payment = overpayment();
    const originalMetadata = payment.metadata;

    await expect(
      reverseOverpaymentRefund(tx, 'tenant-1', payment, 150),
    ).resolves.toBe(false);

    expect(reverseInvoice).toHaveBeenCalledWith(
      expect.anything(),
      'tenant-1',
      'invoice-1',
      100,
    );
    expect(payment.metadata).toBe(originalMetadata);
    expect(payment.metadata).not.toHaveProperty('manual_overpayment_refund');
  });

  it('refunds an unrepresented surplus when no student credit note was minted', async () => {
    reverseInvoice.mockResolvedValue(true);
    const tx: any = {
      credit_notes: { updateMany: jest.fn() },
    };
    const payment = overpayment(null);

    await expect(
      reverseOverpaymentRefund(tx, 'tenant-1', payment, 150),
    ).resolves.toBe(true);

    expect(tx.credit_notes.updateMany).not.toHaveBeenCalled();
    expect(payment.metadata.manual_overpayment_refund).toEqual({
      invoice_amount: 100,
      credit_note_amount: 50,
    });
  });

  it('fails closed when redundant allocation metadata disagrees', async () => {
    const tx: any = {
      credit_notes: { updateMany: jest.fn() },
    };
    const payment = overpayment();
    payment.metadata.invoice_allocations = [
      { invoice_id: 'invoice-1', amount: 99 },
    ];

    await expect(
      reverseOverpaymentRefund(tx, 'tenant-1', payment, 150),
    ).resolves.toBe(false);
    expect(reverseInvoice).not.toHaveBeenCalled();
    expect(tx.credit_notes.updateMany).not.toHaveBeenCalled();
  });
});
