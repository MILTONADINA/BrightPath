import {
  currencyForRecordedPayment,
  resolveTenantCurrency,
} from './financial-currency.helper';

describe('financial currency canonicalization (INV-MONEY-006)', () => {
  it('normalizes a legacy lowercase tenant currency for every reader', async () => {
    const prisma = {
      tenants: {
        findUnique: jest.fn().mockResolvedValue({ currency: ' ngn ' }),
      },
    } as any;
    await expect(resolveTenantCurrency(prisma, 'tenant-1')).resolves.toBe(
      'NGN',
    );
  });

  it('fails closed on an unknown stored currency', async () => {
    const prisma = {
      tenants: { findUnique: jest.fn().mockResolvedValue({ currency: 'ZZZ' }) },
    } as any;
    await expect(
      resolveTenantCurrency(prisma, 'tenant-1'),
    ).rejects.toMatchObject({
      // Feature 19 FR-009 (BP-GLOBAL-AC-006): an unsupported stored code is
      // UNRESOLVED (422); no default unit is substituted.
      status: 422,
      code: 'FINANCE.CURRENCY.UNRESOLVED',
    });
  });

  it('normalizes an invoice currency without changing its unit', () => {
    expect(currencyForRecordedPayment({ currency: ' usd ' }, 'KES')).toBe(
      'USD',
    );
  });
});
