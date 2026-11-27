import { appendOverpaymentDebit } from './overpayment-credit-debit-ledger.helper';
import { applyPaymentUpdate } from './payment-recredit';
import {
  assertNoRefundMetadataForLedgerChange,
  preparePaymentMetadataUpdate,
  readStrictInvoiceAllocations,
} from './payment-update-metadata.helper';
import {
  readOverpaymentCorrectionAllocation,
  reverseOverpaymentForCorrection,
} from './payment-overpayment-correction.helper';
import { creditLockedRequired } from './required-invoice-credit.helper';
import { assertNoOverCollection } from './payments-invoice-guards';
import {
  lockAndAssertInvoiceRelations,
  lockAndAssertPaymentRelations,
} from './finance-exact-relation-guard.helper';

jest.mock('./required-invoice-credit.helper', () => ({
  creditLockedRequired: jest.fn(),
}));
jest.mock('./payments-invoice-guards', () => ({
  assertNoOverCollection: jest.fn(),
}));
jest.mock('./payment-update-metadata.helper', () => ({
  assertNoRefundMetadataForLedgerChange: jest.fn(),
  preparePaymentMetadataUpdate: jest.fn(),
  readStrictInvoiceAllocations: jest.fn(),
}));
jest.mock('./payment-overpayment-correction.helper', () => ({
  readOverpaymentCorrectionAllocation: jest.fn(),
  reverseOverpaymentForCorrection: jest.fn(),
}));
jest.mock('./overpayment-credit-debit-ledger.helper', () => ({
  appendOverpaymentDebit: jest.fn(),
}));
jest.mock('./finance-exact-relation-guard.helper', () => ({
  lockAndAssertInvoiceRelations: jest.fn(),
  lockAndAssertPaymentRelations: jest.fn(),
}));

const appendDebit = jest.mocked(appendOverpaymentDebit);
const assertNoRefunds = jest.mocked(assertNoRefundMetadataForLedgerChange);
const assertNoOver = jest.mocked(assertNoOverCollection);
const creditLocked = jest.mocked(creditLockedRequired);
const lockInvoice = jest.mocked(lockAndAssertInvoiceRelations);
const lockPayment = jest.mocked(lockAndAssertPaymentRelations);
const prepareMetadata = jest.mocked(preparePaymentMetadataUpdate);
const readOverpayment = jest.mocked(readOverpaymentCorrectionAllocation);
const readStrict = jest.mocked(readStrictInvoiceAllocations);
const reverseOverpayment = jest.mocked(reverseOverpaymentForCorrection);

const TENANT = 'tenant-recredit-coverage';
const PAYMENT = '11111111-1111-4111-8111-111111111111';
const INVOICE = '22222222-2222-4222-8222-222222222222';
const SECOND_INVOICE = '33333333-3333-4333-8333-333333333333';

type Existing = {
  amount: unknown;
  status: string;
  invoice_id: string | null;
  student_id: string;
  metadata: unknown;
  currency: string;
};

function payment(overrides: Partial<Existing> = {}): Existing {
  return {
    amount: '100.00',
    status: 'completed',
    invoice_id: INVOICE,
    student_id: 'student-1',
    metadata: {},
    currency: 'KES',
    ...overrides,
  };
}

function txFor(existing: Existing) {
  return {
    payments: {
      findFirst: jest.fn().mockResolvedValue(existing),
      update: jest.fn().mockResolvedValue({ id: PAYMENT }),
    },
    refunds: { findFirst: jest.fn().mockResolvedValue(null) },
    payment_reversals: { findFirst: jest.fn().mockResolvedValue(null) },
    invoices: { findFirst: jest.fn() },
  };
}

describe('applyPaymentUpdate defensive ledger boundaries', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    appendDebit.mockReturnValue({});
    assertNoRefunds.mockReturnValue(undefined);
    assertNoOver.mockResolvedValue(undefined);
    creditLocked.mockResolvedValue('partial');
    lockPayment.mockResolvedValue({} as never);
    lockInvoice.mockImplementation(
      async (tx, args) =>
        ({
          tx,
          tenantId: args.tenantId,
          invoiceId: args.invoiceId,
          actorScope: args.actorScope,
        }) as never,
    );
    prepareMetadata.mockReturnValue(undefined);
    readOverpayment.mockReturnValue(null);
    readStrict.mockReturnValue([]);
    reverseOverpayment.mockResolvedValue(undefined);
  });

  it('rejects a non-exact split amount before debiting an invoice', async () => {
    readStrict.mockReturnValue([{ invoice_id: INVOICE, amount: 'not-money' }]);
    const tx = txFor(payment());
    tx.invoices.findFirst.mockResolvedValue({ id: INVOICE });

    await expect(
      applyPaymentUpdate(tx as never, TENANT, PAYMENT, { status: 'failed' }),
    ).rejects.toThrow('Payment allocation amount is not exact');
    expect(creditLocked).not.toHaveBeenCalled();
    expect(tx.payments.update).not.toHaveBeenCalled();
  });

  it('rejects a malformed overpayment allocation before staging its debit', async () => {
    readOverpayment.mockReturnValue({
      invoiceId: INVOICE,
      invoiceAmount: 'not-money',
      creditNoteId: 'credit-1',
      creditNoteAmount: '50.00',
    });
    const tx = txFor(payment({ amount: '150.00' }));

    await expect(
      applyPaymentUpdate(tx as never, TENANT, PAYMENT, { status: 'failed' }),
    ).rejects.toThrow('overpayment correction debit was not exact');
    expect(appendDebit).not.toHaveBeenCalled();
    expect(tx.payments.update).not.toHaveBeenCalled();
  });

  it('rejects an overpayment debit the durable ledger cannot append', async () => {
    readOverpayment.mockReturnValue({
      invoiceId: INVOICE,
      invoiceAmount: '100.00',
      creditNoteId: 'credit-1',
      creditNoteAmount: '50.00',
    });
    appendDebit.mockReturnValue(null);
    const tx = txFor(payment({ amount: '150.00' }));

    await expect(
      applyPaymentUpdate(tx as never, TENANT, PAYMENT, { status: 'failed' }),
    ).rejects.toThrow('overpayment correction debit was not exact');
    expect(appendDebit).toHaveBeenCalled();
    expect(tx.payments.update).not.toHaveBeenCalled();
  });

  it('rejects a missing same-transaction invoice capability before a debit', async () => {
    readStrict.mockReturnValue([{ invoice_id: INVOICE, amount: '100.00' }]);
    lockInvoice.mockResolvedValue(undefined as never);
    const tx = txFor(payment());
    tx.invoices.findFirst.mockResolvedValue({ id: INVOICE });

    await expect(
      applyPaymentUpdate(tx as never, TENANT, PAYMENT, { status: 'failed' }),
    ).rejects.toThrow('invoice lock was not retained');
    expect(creditLocked).not.toHaveBeenCalled();
    expect(tx.payments.update).not.toHaveBeenCalled();
  });

  it('rejects a re-pointed invoice that vanishes after initial lock acquisition', async () => {
    const tx = txFor(payment({ status: 'pending' }));
    tx.invoices.findFirst
      .mockResolvedValueOnce({ id: INVOICE })
      .mockResolvedValueOnce(null);

    await expect(
      applyPaymentUpdate(tx as never, TENANT, PAYMENT, {
        invoice_id: SECOND_INVOICE,
        status: 'verified',
      }),
    ).rejects.toThrow('Invoice not found');
    expect(tx.invoices.findFirst).toHaveBeenCalledTimes(2);
    expect(tx.payments.update).not.toHaveBeenCalled();
  });

  it('rejects malformed target invoice money before an increment', async () => {
    const tx = txFor(payment({ status: 'pending' }));
    tx.invoices.findFirst
      .mockResolvedValueOnce({ id: INVOICE })
      .mockResolvedValueOnce({
        amount_paid: 'not-money',
        total_amount: '100.00',
      });

    await expect(
      applyPaymentUpdate(tx as never, TENANT, PAYMENT, {
        status: 'completed',
      }),
    ).rejects.toThrow('Invoice money is not exact');
    expect(creditLocked).not.toHaveBeenCalled();
    expect(tx.payments.update).not.toHaveBeenCalled();
  });

  it('re-credits every exact split when a failed payment becomes received', async () => {
    readStrict.mockReturnValue([
      { invoice_id: INVOICE, amount: '60.00' },
      { invoice_id: SECOND_INVOICE, amount: '40.00' },
    ]);
    const tx = txFor(payment({ status: 'failed' }));
    tx.invoices.findFirst.mockResolvedValue({ id: INVOICE });

    await expect(
      applyPaymentUpdate(tx as never, TENANT, PAYMENT, {
        status: 'completed',
      }),
    ).resolves.toEqual({ id: PAYMENT });
    expect(creditLocked).toHaveBeenCalledTimes(2);
    expect(creditLocked.mock.calls.map((call) => call[2])).toEqual([
      '60.00',
      '40.00',
    ]);
    expect(assertNoOver).not.toHaveBeenCalled();
  });
});
