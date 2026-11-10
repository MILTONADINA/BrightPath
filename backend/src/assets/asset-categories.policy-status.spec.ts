import { NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { AssetCategoriesService } from './asset-categories.service';
import { AssetCategoriesController } from './asset-categories.controller';
import { AssetsService } from './assets.service';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

/**
 * FR-001 (BP-BLUEPRINT-0749-001) and FR-003 (BP-BLUEPRINT-0750-001): the
 * policy-status route reports class enablement and the missing policy fields
 * from the real service path, scoped to the caller's tenant.
 */
const TENANT = 'tenant-1';
const CATEGORY = 'cat-1';
const COMPLETE = {
  id: CATEGORY,
  asset_class_code: 'ORDINARY_FURNITURE',
  measure_unit: 'each',
  valuation_currency: 'ZAR',
  maintenance_rule: 'annual-inspection',
  data_class: 'business-record',
  effective_from: new Date('2020-01-01T00:00:00Z'),
  effective_to: null,
};

describe('FR-001/FR-003 asset category policy status route', () => {
  let controller: AssetCategoriesController;
  const prisma = {
    profiles: { findUnique: jest.fn() },
    asset_categories: { findFirst: jest.fn() },
  };
  const req = { user: { sub: 'admin-1' } };

  beforeEach(async () => {
    prisma.profiles.findUnique.mockResolvedValue({ tenant_id: TENANT });
    const module: TestingModule = await Test.createTestingModule({
      controllers: [AssetCategoriesController],
      providers: [
        AssetCategoriesService,
        {
          provide: AssetsService,
          useFactory: (categories: AssetCategoriesService) => ({
            getCategoryPolicyStatus: (id: string, userId: string) =>
              categories.getCategoryPolicyStatus(id, userId),
          }),
          inject: [AssetCategoriesService],
        },
        { provide: PrismaService, useValue: prisma },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(AssetCategoriesController);
  });

  afterEach(() => jest.resetAllMocks());

  it('reports an enabled, complete category as operable and queries by tenant', async () => {
    prisma.asset_categories.findFirst.mockResolvedValue(COMPLETE);
    const status = await controller.getCategoryPolicyStatus(CATEGORY, req);
    expect(status).toMatchObject({
      category_id: CATEGORY,
      class_enabled: true,
      missing: [],
      operable: true,
    });
    expect(prisma.asset_categories.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: CATEGORY, tenant_id: TENANT },
      }),
    );
  });

  it('names the missing fields and is not operable when the policy is incomplete', async () => {
    prisma.asset_categories.findFirst.mockResolvedValue({
      ...COMPLETE,
      measure_unit: null,
      effective_from: null,
    });
    const status = await controller.getCategoryPolicyStatus(CATEGORY, req);
    expect(status.missing).toEqual(['measure_unit', 'effective_window']);
    expect(status.operable).toBe(false);
    expect(status.required_fields).toEqual(
      expect.arrayContaining(['measure_unit', 'effective_window']),
    );
  });

  it('is not operable for a specialist class or an unclassified legacy category', async () => {
    prisma.asset_categories.findFirst.mockResolvedValueOnce({
      ...COMPLETE,
      asset_class_code: 'MEDICAL',
    });
    expect(
      await controller.getCategoryPolicyStatus(CATEGORY, req),
    ).toMatchObject({ class_enabled: false, operable: false });
    prisma.asset_categories.findFirst.mockResolvedValueOnce({
      ...COMPLETE,
      asset_class_code: null,
    });
    expect(
      await controller.getCategoryPolicyStatus(CATEGORY, req),
    ).toMatchObject({
      asset_class_code: null,
      class_enabled: false,
      operable: false,
    });
  });

  it('answers 404 for a category outside the caller tenant', async () => {
    prisma.asset_categories.findFirst.mockResolvedValue(null);
    await expect(
      controller.getCategoryPolicyStatus(CATEGORY, req),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
});
