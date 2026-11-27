import { Prisma } from '@prisma/client';
import { purchaseValueByCurrency } from './asset-money-totals.helper';

/**
 * FR-015 (BP-BLUEPRINT-0751-001, SC-005): purchase value is totalled per
 * currency; a total never adds amounts in different currencies, and a priced
 * asset with no currency is unknown, not zero.
 */
describe('FR-015 BP-BLUEPRINT-0751-001: purchase value is totalled per currency', () => {
  const groupBy = jest.fn();
  const client = { assets: { groupBy } };

  afterEach(() => jest.clearAllMocks());

  it('groups priced assets by their own currency and never adds across currencies', async () => {
    groupBy.mockResolvedValueOnce([
      {
        purchase_currency: 'USD',
        _sum: { purchase_price: new Prisma.Decimal('1250.5') },
        _count: { _all: 2 },
      },
      {
        purchase_currency: 'ZAR',
        _sum: { purchase_price: new Prisma.Decimal('900') },
        _count: { _all: 1 },
      },
    ]);
    const result = await purchaseValueByCurrency(client, {
      tenant_id: 'tenant-1',
    });
    expect(groupBy).toHaveBeenCalledWith(
      expect.objectContaining({ by: ['purchase_currency'] }),
    );
    expect(result).toEqual([
      { currency: 'USD', total: '1250.50', assetCount: 2 },
      { currency: 'ZAR', total: '900.00', assetCount: 1 },
    ]);
  });

  it('keeps tenant and school scope and counts only priced assets', async () => {
    groupBy.mockResolvedValueOnce([]);
    await purchaseValueByCurrency(client, {
      tenant_id: 'tenant-1',
      organization_id: 'org-1',
    });
    expect(groupBy.mock.calls[0][0].where).toEqual({
      tenant_id: 'tenant-1',
      organization_id: 'org-1',
      purchase_price: { not: null },
    });
  });

  it('reports a priced asset with no currency as unknown, not as zero', async () => {
    groupBy.mockResolvedValueOnce([
      {
        purchase_currency: null,
        _sum: { purchase_price: new Prisma.Decimal('75') },
        _count: { _all: 1 },
      },
    ]);
    const result = await purchaseValueByCurrency(client, {
      tenant_id: 'tenant-1',
    });
    expect(result).toEqual([{ currency: null, total: null, assetCount: 1 }]);
  });
});
