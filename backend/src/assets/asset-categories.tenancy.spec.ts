// INV-TENANCY-001: the delete guard counts only the caller tenant's assets.
// An unscoped count lets another tenant's rows decide this tenant's delete
// (and reveals that such rows exist); the count names the tenant itself.
import { BadRequestException } from '@nestjs/common';
import { scopedRowStore } from '../common/testing/scoped-row-store.spec-helper';
import { AssetCategoriesService } from './asset-categories.service';

jest.mock('../common/locked-parent-delete.helper', () => ({
  deleteParentWithLockedGuard: jest.fn(
    (
      prisma: unknown,
      _m: string,
      _id: string,
      _t: string,
      _nf: unknown,
      fn: (tx: unknown) => unknown,
    ) => fn(prisma),
  ),
}));

function service(assets: Record<string, unknown>[]) {
  const store = scopedRowStore('assets', assets);
  const prisma = {
    profiles: {
      findUnique: jest.fn(() => Promise.resolve({ tenant_id: 'tenant-a' })),
    },
    asset_categories: {
      findFirst: jest.fn(() => Promise.resolve({ id: 'K1' })),
      deleteMany: jest.fn(() => Promise.resolve({ count: 1 })),
    },
    assets: store,
  };
  return { store, prisma, svc: new AssetCategoriesService(prisma as never) };
}

describe('AssetCategoriesService.deleteCategory tenant predicate (INV-TENANCY-001)', () => {
  it('counts only caller-tenant assets, so a foreign row never blocks the delete', async () => {
    const { store, prisma, svc } = service([
      { id: 'A9', tenant_id: 'tenant-b', asset_category_id: 'K1' },
    ]);
    await expect(svc.deleteCategory('K1', 'user-a')).resolves.toEqual({
      count: 1,
    });
    expect(store.count).toHaveBeenCalledWith({
      where: { asset_category_id: 'K1', tenant_id: 'tenant-a' },
    });
    expect(prisma.asset_categories.deleteMany).toHaveBeenCalledWith({
      where: { id: 'K1', tenant_id: 'tenant-a' },
    });
  });

  it('still refuses when the caller tenant has an asset in the category', async () => {
    const { prisma, svc } = service([
      { id: 'A1', tenant_id: 'tenant-a', asset_category_id: 'K1' },
    ]);
    await expect(svc.deleteCategory('K1', 'user-a')).rejects.toBeInstanceOf(
      BadRequestException,
    );
    expect(prisma.asset_categories.deleteMany).not.toHaveBeenCalled();
  });
});
