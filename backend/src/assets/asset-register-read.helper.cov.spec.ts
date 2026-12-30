import { readAssetRegister } from './asset-register-read.helper';
import type { PrismaService } from '../prisma/prisma.service';

describe('asset register empty page and school filter', () => {
  it('returns no rows and skips ownership lookup when the page is empty', async () => {
    const db = {
      assets: {
        findMany: jest.fn().mockResolvedValue([]),
        count: jest.fn().mockResolvedValue(0),
      },
      asset_ownership_transactions: { findMany: jest.fn() },
    };
    const page = await readAssetRegister(
      db as unknown as PrismaService,
      {
        tenantId: 'tenant-1',
        leafIds: ['sch'],
      },
      { organizationId: 'sch' } as never,
    );
    expect(page.items).toEqual([]);
    expect(page.completeness).toEqual({ returned: 0, total: 0 });
    expect(db.asset_ownership_transactions.findMany).not.toHaveBeenCalled();
    expect(db.assets.findMany.mock.calls[0][0].where.organization_id).toBe(
      'sch',
    );
  });
});
