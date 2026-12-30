import { BadRequestException, ConflictException } from '@nestjs/common';
import { assertNoOverCredit } from './credit-overcredit-guard';
import {
  ledgerHeadroomMocks,
  ledgerObligationRow,
} from './ledger-obligation.spec-helper';

/**
 * FR-018: a credit never increments invoices.amount_paid; the backstop is the
 * shared ledger headroom (legacy paid + allocations + credits + waivers must
 * not exceed the obligation total).
 */
describe('assertNoOverCredit', () => {
  const tx = (credited: string, total: string, amountPaid = '0.00') =>
    ({
      invoices: {
        findFirst: jest
          .fn()
          .mockResolvedValue(ledgerObligationRow({ total, amountPaid })),
      },
      ...ledgerHeadroomMocks({ credited }),
    }) as never;

  it('allows exact coverage', async () => {
    await expect(
      assertNoOverCredit(tx('100.00', '100.00'), 'tenant-1', 'invoice-1'),
    ).resolves.toBeUndefined();
  });

  it('allows exact coverage split between legacy paid and credit', async () => {
    await expect(
      assertNoOverCredit(
        tx('40.00', '100.00', '60.00'),
        'tenant-1',
        'invoice-1',
      ),
    ).resolves.toBeUndefined();
  });

  it('rejects a one-cent credit-note overage', async () => {
    await expect(
      assertNoOverCredit(tx('100.01', '100.00'), 'tenant-1', 'invoice-1'),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('refuses when the invoice is no longer readable in scope', async () => {
    const gone = {
      invoices: { findFirst: jest.fn().mockResolvedValue(null) },
      ...ledgerHeadroomMocks({}),
    } as never;
    await expect(
      assertNoOverCredit(gone, 'tenant-1', 'invoice-1'),
    ).rejects.toBeInstanceOf(ConflictException);
  });
});
