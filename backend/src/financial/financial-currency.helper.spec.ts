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

  describe('the refusal names WHICH configuration value was missing (never an identifier)', () => {
    const refusal = (source: string) =>
      expect.objectContaining({
        code: 'FINANCE.CURRENCY.UNRESOLVED',
        details: { source },
        message: `The ${source} has no explicit ISO 4217 currency; no default is substituted`,
      });

    it('a tenant row with no currency is refused as the tenant configuration', async () => {
      const prisma = {
        tenants: {
          findUnique: jest.fn().mockResolvedValue({ currency: null }),
        },
      } as never;
      await expect(resolveTenantCurrency(prisma, 'tenant-1')).rejects.toThrow(
        'The tenant configuration has no explicit ISO 4217 currency',
      );
      await expect(
        resolveTenantCurrency(prisma, 'tenant-1'),
      ).rejects.toMatchObject({
        response: refusal('tenant configuration'),
      });
    });

    it('a missing tenant row is refused as the tenant configuration', async () => {
      const prisma = {
        tenants: { findUnique: jest.fn().mockResolvedValue(null) },
      } as never;
      await expect(
        resolveTenantCurrency(prisma, 'tenant-1'),
      ).rejects.toMatchObject({ response: refusal('tenant configuration') });
    });

    it('an invoice with no currency is refused as the invoice, not the tenant', () => {
      let thrown: unknown;
      try {
        currencyForRecordedPayment({ currency: null }, 'KES');
      } catch (error) {
        thrown = error;
      }
      expect(thrown).toMatchObject({ response: refusal('invoice') });
    });

    it('an unlinked payment with an unresolved tenant currency is refused as the tenant configuration', () => {
      let thrown: unknown;
      try {
        currencyForRecordedPayment(null, '');
      } catch (error) {
        thrown = error;
      }
      expect(thrown).toMatchObject({
        response: refusal('tenant configuration'),
      });
    });

    it('an unlinked payment takes the resolved tenant currency, never an invoice unit', () => {
      expect(currencyForRecordedPayment(null, ' ghs ')).toBe('GHS');
    });
  });
});
