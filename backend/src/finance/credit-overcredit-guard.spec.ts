import { BadRequestException } from '@nestjs/common';
import { assertNoOverCredit } from './credit-overcredit-guard';

describe('assertNoOverCredit', () => {
  const tx = (amountPaid: string, totalAmount: string) =>
    ({
      invoices: {
        findFirst: jest.fn().mockResolvedValue({
          amount_paid: amountPaid,
          total_amount: totalAmount,
        }),
      },
    }) as never;

  it('allows exact coverage', async () => {
    await expect(
      assertNoOverCredit(tx('100.00', '100.00'), 'tenant-1', 'invoice-1'),
    ).resolves.toBeUndefined();
  });

  it('rejects a one-cent credit-note overage', async () => {
    await expect(
      assertNoOverCredit(tx('100.01', '100.00'), 'tenant-1', 'invoice-1'),
    ).rejects.toBeInstanceOf(BadRequestException);
  });
});
