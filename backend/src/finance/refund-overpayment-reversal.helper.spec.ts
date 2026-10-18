import { reverseInvoiceCreditForRefund } from './refund-invoice-reversal.helper';
import { reverseOverpaymentRefund } from './refund-overpayment-reversal.helper';

jest.mock('./refund-invoice-reversal.helper', () => ({
  reverseInvoiceCreditForRefund: jest.fn(),
}));

const reverseInvoice = reverseInvoiceCreditForRefund as jest.MockedFunction<
  typeof reverseInvoiceCreditForRefund
>;
const REFUND_ONE = '11111111-1111-4111-8111-111111111111';
const REFUND_TWO = '22222222-2222-4222-8222-222222222222';

const overpayment = (creditNoteId: string | null = 'credit-1') => ({
  amount: '150.00',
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
      reverseOverpaymentRefund(tx, 'tenant-1', payment, 75, REFUND_ONE),
    ).resolves.toBe(true);
    payment.metadata.manual_refunded_amount = 75;
    await expect(
      reverseOverpaymentRefund(tx, 'tenant-1', payment, 75, REFUND_TWO),
    ).resolves.toBe(true);

    expect(reverseInvoice.mock.calls.map((call) => call.slice(1))).toEqual([
      ['tenant-1', 'invoice-1', '50.00'],
      ['tenant-1', 'invoice-1', '50.00'],
    ]);
    const debits = tx.credit_notes.updateMany.mock.calls.filter(
      ([arg]: any[]) => arg.data.remaining_balance,
    );
    expect(
      debits.map(([arg]: any[]) => arg.data.remaining_balance.decrement),
    ).toEqual(['25.00', '25.00']);
    expect(payment.metadata.manual_overpayment_refund).toEqual({
      invoice_amount: '100.00',
      credit_note_amount: '50.00',
    });
    expect(payment.metadata.overpayment_debit_version).toBe('v1');
    expect(payment.metadata.overpayment_debits).toHaveLength(2);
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
      reverseOverpaymentRefund(tx, 'tenant-1', payment, 150, REFUND_ONE),
    ).resolves.toBe(false);

    expect(reverseInvoice).toHaveBeenCalledWith(
      expect.anything(),
      'tenant-1',
      'invoice-1',
      '100.00',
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
      reverseOverpaymentRefund(tx, 'tenant-1', payment, 150, REFUND_ONE),
    ).resolves.toBe(true);

    expect(tx.credit_notes.updateMany).not.toHaveBeenCalled();
    expect(payment.metadata.manual_overpayment_refund).toEqual({
      invoice_amount: '100.00',
      credit_note_amount: '50.00',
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

  it('fails closed when the redundant allocation list is absent', async () => {
    const payment = overpayment();
    delete payment.metadata.invoice_allocations;

    await expect(
      reverseOverpaymentRefund(
        {} as never,
        'tenant-1',
        payment,
        10,
        REFUND_ONE,
      ),
    ).resolves.toBe(false);
    expect(reverseInvoice).not.toHaveBeenCalled();
  });

  it.each([
    ['missing allocation payload', null],
    ['invalid allocation payload', { invoice_id: '', invoice_amount: 100 }],
  ])('fails closed for a %s', async (_label, allocation) => {
    const payment = overpayment();
    payment.metadata.overpayment_allocation = allocation;

    await expect(
      reverseOverpaymentRefund(
        {} as never,
        'tenant-1',
        payment,
        10,
        REFUND_ONE,
      ),
    ).resolves.toBe(false);
    expect(reverseInvoice).not.toHaveBeenCalled();
  });

  it('returns null when the payment has no overpayment marker', async () => {
    await expect(
      reverseOverpaymentRefund(
        {} as never,
        'tenant-1',
        { invoice_id: 'invoice-1', metadata: {} },
        10,
      ),
    ).resolves.toBeNull();
  });

  it.each([
    ['Stripe already recorded a refund', { refunded_amount: 0.01 }],
    ['the cumulative refund is malformed', { refunded_amount: '' }],
    [
      'the exact refund state lacks a cumulative total',
      {
        manual_overpayment_refund: {
          invoice_amount: 1,
          credit_note_amount: 1,
        },
      },
    ],
    [
      'the exact refund state exceeds its allocation',
      {
        manual_overpayment_refund: {
          invoice_amount: 101,
          credit_note_amount: 0,
        },
        manual_refunded_amount: 101,
      },
    ],
  ])('fails closed when %s', async (_label, extraMetadata) => {
    const payment = overpayment();
    Object.assign(payment.metadata, extraMetadata);

    await expect(
      reverseOverpaymentRefund({} as never, 'tenant-1', payment, 10),
    ).resolves.toBe(false);
    expect(reverseInvoice).not.toHaveBeenCalled();
  });

  it('accepts an explicit zero legacy cumulative total', async () => {
    reverseInvoice.mockResolvedValue(true);
    const payment = overpayment(null);
    payment.metadata.manual_refunded_amount = 0;

    await expect(
      reverseOverpaymentRefund(
        {} as never,
        'tenant-1',
        payment,
        10,
        REFUND_ONE,
      ),
    ).resolves.toBe(true);
  });

  it('treats a zero refund as an idempotent no-op', async () => {
    const payment = overpayment();

    await expect(
      reverseOverpaymentRefund({} as never, 'tenant-1', payment, 0),
    ).resolves.toBe(true);
    expect(reverseInvoice).not.toHaveBeenCalled();
  });

  it('fails closed when the refund exceeds the unrefunded allocation', async () => {
    const payment = overpayment();

    await expect(
      reverseOverpaymentRefund({} as never, 'tenant-1', payment, 151),
    ).resolves.toBe(false);
    expect(reverseInvoice).not.toHaveBeenCalled();
  });

  it('assigns a largest remainder to the credit-note allocation', async () => {
    const tx: any = {
      credit_notes: {
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
    };
    const payment = {
      amount: 0.03,
      invoice_id: 'invoice-small',
      metadata: {
        invoice_allocations: [{ invoice_id: 'invoice-small', amount: 0.01 }],
        overpayment_allocation: {
          invoice_id: 'invoice-small',
          invoice_amount: 0.01,
          credit_note_id: 'credit-small',
          credit_note_amount: 0.02,
        },
      } as Record<string, unknown>,
    };

    await expect(
      reverseOverpaymentRefund(tx, 'tenant-1', payment, 0.01, REFUND_ONE),
    ).resolves.toBe(true);
    expect(reverseInvoice).not.toHaveBeenCalled();
    expect(tx.credit_notes.updateMany).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({
        data: {
          remaining_balance: { decrement: '0.01' },
          updated_at: expect.any(Date),
        },
      }),
    );
  });

  it('does not persist state when the invoice reversal fails', async () => {
    reverseInvoice.mockResolvedValue(false);
    const payment = overpayment(null);
    const originalMetadata = payment.metadata;

    await expect(
      reverseOverpaymentRefund({} as never, 'tenant-1', payment, 10),
    ).resolves.toBe(false);
    expect(payment.metadata).toBe(originalMetadata);
    expect(payment.metadata).not.toHaveProperty('manual_overpayment_refund');
  });
});
