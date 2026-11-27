import { ErrorCode } from '../common/errors/error-codes';
import { removeScopedAsset, updateScopedAsset } from './assets-write.helper';
import type { AssetCategoriesService } from './asset-categories.service';
import type { AssetsReadsService } from './assets-reads.service';
import type { PrismaService } from '../prisma/prisma.service';

const TENANT = 'tenant-1';
const SCHOOL = 'sch-1';

function harness() {
  const prisma = {
    assets: {
      update: jest.fn().mockResolvedValue({ id: 'asset-1' }),
      deleteMany: jest.fn().mockResolvedValue({ count: 1 }),
      findFirst: jest.fn().mockResolvedValue(null),
    },
    organizations: { findFirst: jest.fn().mockResolvedValue({ id: SCHOOL }) },
    user_roles: {
      findMany: jest
        .fn()
        .mockResolvedValue([{ role: 'admin', organization_id: null }]),
    },
  };
  const categories = {
    getUserTenant: jest.fn().mockResolvedValue(TENANT),
  } as unknown as AssetCategoriesService;
  const reads = {
    findOneForCapability: jest.fn().mockResolvedValue({
      id: 'asset-1',
      organization_id: SCHOOL,
      tenant_id: TENANT,
      status: 'in_use',
    }),
  } as unknown as AssetsReadsService;
  return { prisma, categories, reads };
}

describe('assets write helper uncovered branches', () => {
  it('checks the actor can reach a school named on update', async () => {
    const { prisma, categories, reads } = harness();
    await updateScopedAsset(
      prisma as unknown as PrismaService,
      categories,
      reads,
      'asset-1',
      { organization_id: SCHOOL } as never,
      'user-1',
    );
    expect(prisma.user_roles.findMany).toHaveBeenCalled();
    expect(prisma.assets.update.mock.calls[0][0].where).toMatchObject({
      id: 'asset-1',
      tenant_id: TENANT,
      organization_id: SCHOOL,
    });
  });

  it('refuses to delete an asset that still has history', async () => {
    const { prisma, categories, reads } = harness();
    prisma.assets.deleteMany.mockRejectedValue({ code: 'P2003' });
    await expect(
      removeScopedAsset(
        prisma as unknown as PrismaService,
        categories,
        reads,
        'asset-1',
        'user-1',
      ),
    ).rejects.toMatchObject({ code: ErrorCode.ASSET_HISTORY_RETAINED });
  });

  it('rethrows a delete failure that is not a foreign key', async () => {
    const { prisma, categories, reads } = harness();
    const boom = new Error('db down');
    prisma.assets.deleteMany.mockRejectedValue(boom);
    await expect(
      removeScopedAsset(
        prisma as unknown as PrismaService,
        categories,
        reads,
        'asset-1',
        'user-1',
      ),
    ).rejects.toBe(boom);
  });
});
