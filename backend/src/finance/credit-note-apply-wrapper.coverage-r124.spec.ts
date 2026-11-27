import { Prisma } from '@prisma/client';
import { appendCreditNoteCredit } from '../finance-collection/ledger/ledger-credit-note.helper';
import { assertNoOverCredit } from './credit-overcredit-guard';
import { creditInvoiceOrFail } from './credit-note-apply.helper';
import { lockAndAssertInvoiceRelations } from './finance-exact-relation-guard.helper';

jest.mock('../finance-collection/ledger/ledger-credit-note.helper', () => ({
  appendCreditNoteCredit: jest.fn(),
}));
jest.mock('./credit-overcredit-guard', () => ({
  assertNoOverCredit: jest.fn(),
}));
jest.mock('./finance-exact-relation-guard.helper', () => ({
  lockAndAssertInvoiceRelations: jest.fn(),
}));

const appendCredit = jest.mocked(appendCreditNoteCredit);
const assertNoOver = jest.mocked(assertNoOverCredit);
const lockInvoice = jest.mocked(lockAndAssertInvoiceRelations);

const fact = {
  creditNoteId: 'credit-1',
  applicationId: 'application-1',
  currency: 'KES',
  actorId: 'user-1',
};

/**
 * FR-018 (feature 19): the invoice half of a redemption appends one ledger
 * credit fact under the exact same-transaction relation capability, then
 * proves the post-state; it never increments invoices.amount_paid.
 */
describe('creditInvoiceOrFail wrapper', () => {
  it('uses the exact relation capability for the staged credit and post-state proof', async () => {
    const tx = {
      invoices: {
        findFirst: jest.fn().mockResolvedValue({ id: 'invoice-1' }),
        updateMany: jest.fn(),
      },
    };
    const capability = {
      tx,
      tenantId: 'tenant-1',
      invoiceId: 'invoice-1',
      actorScope: undefined,
    };
    lockInvoice.mockResolvedValue(capability as never);
    appendCredit.mockResolvedValue({ adjustmentId: 'adj-1' });
    assertNoOver.mockResolvedValue(undefined);

    await expect(
      creditInvoiceOrFail(tx as never, 'tenant-1', 'invoice-1', '10.00', fact),
    ).resolves.toBeUndefined();
    expect(lockInvoice).toHaveBeenCalledTimes(2);
    expect(tx.invoices.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          id: 'invoice-1',
          tenant_id: 'tenant-1',
          status: { in: ['pending', 'partial', 'overdue'] },
        }),
      }),
    );
    expect(appendCredit).toHaveBeenCalledWith(tx, {
      tenantId: 'tenant-1',
      invoiceId: 'invoice-1',
      creditNoteId: 'credit-1',
      applicationId: 'application-1',
      amount: new Prisma.Decimal('10.00'),
      currency: 'KES',
      actorId: 'user-1',
      actorScope: undefined,
    });
    expect(assertNoOver).toHaveBeenCalledWith(
      tx,
      'tenant-1',
      'invoice-1',
      expect.objectContaining({ deleted_at: null }),
      undefined,
    );
    expect(tx.invoices.updateMany).not.toHaveBeenCalled();
  });

  it('refuses a capability minted on another transaction before any credit', async () => {
    const tx = { invoices: { findFirst: jest.fn(), updateMany: jest.fn() } };
    lockInvoice.mockResolvedValue({
      tx: {},
      tenantId: 'tenant-1',
      invoiceId: 'invoice-1',
      actorScope: undefined,
    } as never);
    appendCredit.mockClear();

    await expect(
      creditInvoiceOrFail(tx as never, 'tenant-1', 'invoice-1', '10.00', fact),
    ).rejects.toThrow(/does not belong to this transaction/);
    expect(appendCredit).not.toHaveBeenCalled();
  });
});
