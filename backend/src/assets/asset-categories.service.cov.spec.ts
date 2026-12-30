import {
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { AssetCategoriesService } from './asset-categories.service';
import type { PrismaService } from '../prisma/prisma.service';

const TENANT = '11111111-1111-4111-8111-111111111111';
const ID = '22222222-2222-4222-8222-222222222222';

function service() {
  const prisma = {
    profiles: {
      findUnique: jest.fn().mockResolvedValue({ tenant_id: TENANT }),
    },
    asset_categories: {
      findFirst: jest.fn().mockResolvedValue(null),
      create: jest.fn(),
      update: jest.fn(),
    },
    $transaction: jest.fn(async (cb: (tx: unknown) => unknown) => cb(prisma)),
    $queryRaw: jest.fn().mockResolvedValue([]),
  };
  return {
    prisma,
    svc: new AssetCategoriesService(prisma as unknown as PrismaService),
  };
}

describe('asset categories service uncovered branches', () => {
  it('rejects a duplicate category name before insert', async () => {
    const { prisma, svc } = service();
    prisma.asset_categories.findFirst.mockResolvedValue({ id: ID });
    await expect(
      svc.createCategory({ category_name: 'Chairs' } as never, 'user-1'),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(prisma.asset_categories.create).not.toHaveBeenCalled();
  });

  it('rejects an update that moves the category into a disabled class', async () => {
    const { prisma, svc } = service();
    prisma.asset_categories.findFirst.mockResolvedValue({
      id: ID,
      tenant_id: TENANT,
    });
    await expect(
      svc.updateCategory(
        ID,
        { asset_class_code: 'NOT_ENABLED' } as never,
        'user-1',
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.asset_categories.update).not.toHaveBeenCalled();
  });

  it('404s a delete when the locked row is gone', async () => {
    const { svc } = service();
    await expect(svc.deleteCategory(ID, 'user-1')).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });
});
