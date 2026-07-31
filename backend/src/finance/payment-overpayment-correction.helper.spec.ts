import { creditRequired } from './required-invoice-credit.helper';
import {
  readOverpaymentCorrectionAllocation,
  reverseOverpaymentForCorrection,
} from './payment-overpayment-correction.helper';

jest.mock('./required-invoice-credit.helper', () => ({
  creditRequired: jest.fn(),
}));

const reverseInvoice = creditRequired as jest.MockedFunction<
  typeof creditRequired
>;

const allocation = {
  invoiceId: 'invoice-1',
  invoiceAmount: 100,
  creditNoteId: 'credit-over',
  creditNoteAmount: 50,
};

describe('overpayment correction helpers', () => {
  beforeEach(() => jest.clearAllMocks());

  it('reads the exact redundant invoice and surplus allocation', () => {
    expect(
      readOverpaymentCorrectionAllocation(
        {
          invoice_allocations: [{ invoice_id: 'invoice-1', amount: 100 }],
          overpayment_allocation: {
            invoice_id: 'invoice-1',
            invoice_amount: 100,
            credit_note_id: 'credit-over',
            credit_note_amount: 50,
          },
        },
        150,
        'invoice-1',
      ),
    ).toEqual(allocation);
  });

  it('rejects disagreement between the payment and redundant allocation data', () => {
    expect(() =>
      readOverpaymentCorrectionAllocation(
        {
          invoice_allocations: [{ invoice_id: 'invoice-1', amount: 99 }],
          overpayment_allocation: {
            invoice_id: 'invoice-1',
            invoice_amount: 100,
            credit_note_id: 'credit-over',
            credit_note_amount: 50,
          },
        },
        150,
        'invoice-1',
      ),
    ).toThrow(/inconsistent/i);
  });

  it('claims the exact tenant-scoped originating note before reversing the invoice', async () => {
    reverseInvoice.mockResolvedValue('pending');
    const tx: any = {
      credit_notes: {
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
    };

    await reverseOverpaymentForCorrection(tx, 'tenant-1', allocation);

    expect(tx.credit_notes.updateMany).toHaveBeenCalledWith({
      where: {
        id: 'credit-over',
        tenant_id: 'tenant-1',
        refund_id: null,
        amount: 50,
        remaining_balance: 50,
        status: 'active',
        deleted_at: null,
      },
      data: {
        remaining_balance: 0,
        status: 'used',
        updated_at: expect.any(Date),
      },
    });
    expect(reverseInvoice).toHaveBeenCalledWith(
      tx,
      'tenant-1',
      'invoice-1',
      -100,
    );
    expect(tx.credit_notes.updateMany.mock.invocationCallOrder[0]).toBeLessThan(
      reverseInvoice.mock.invocationCallOrder[0],
    );
  });

  it('fails before invoice reversal when the originating note was spent', async () => {
    const tx: any = {
      credit_notes: {
        updateMany: jest.fn().mockResolvedValue({ count: 0 }),
      },
    };

    await expect(
      reverseOverpaymentForCorrection(tx, 'tenant-1', allocation),
    ).rejects.toThrow(/missing or already spent/i);
    expect(reverseInvoice).not.toHaveBeenCalled();
  });
});
