import { setLockedInvoiceStatusFromCurrentPaid } from './credit-invoice';
import { assertNoOverCredit } from './credit-overcredit-guard';
import { creditInvoiceOrFail } from './credit-note-apply.helper';
import { lockAndAssertInvoiceRelations } from './finance-exact-relation-guard.helper';

jest.mock('./credit-invoice', () => ({
  setLockedInvoiceStatusFromCurrentPaid: jest.fn(),
}));
jest.mock('./credit-overcredit-guard', () => ({
  assertNoOverCredit: jest.fn(),
}));
jest.mock('./finance-exact-relation-guard.helper', () => ({
  lockAndAssertInvoiceRelations: jest.fn(),
}));

const setStatus = jest.mocked(setLockedInvoiceStatusFromCurrentPaid);
const assertNoOver = jest.mocked(assertNoOverCredit);
const lockInvoice = jest.mocked(lockAndAssertInvoiceRelations);

describe('creditInvoiceOrFail wrapper', () => {
  it('uses the exact relation capability for the staged credit and post-state proof', async () => {
    const tx = {
      invoices: { updateMany: jest.fn().mockResolvedValue({ count: 1 }) },
    };
    const capability = {
      tx,
      tenantId: 'tenant-1',
      invoiceId: 'invoice-1',
      actorScope: undefined,
    };
    lockInvoice.mockResolvedValue(capability as never);
    assertNoOver.mockResolvedValue(undefined);
    setStatus.mockResolvedValue('partial');

    await expect(
      creditInvoiceOrFail(tx as never, 'tenant-1', 'invoice-1', '10.00'),
    ).resolves.toBeUndefined();
    expect(lockInvoice).toHaveBeenCalledTimes(2);
    expect(tx.invoices.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          id: 'invoice-1',
          tenant_id: 'tenant-1',
        }),
        data: expect.objectContaining({ amount_paid: { increment: '10.00' } }),
      }),
    );
  });
});
