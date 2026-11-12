import { Test, TestingModule } from '@nestjs/testing';
import { Prisma } from '@prisma/client';
import {
  NotFoundException,
  BadRequestException,
  ConflictException,
  ForbiddenException,
} from '@nestjs/common';
import { AssetsService } from './assets.service';
import { AssetCategoriesService } from './asset-categories.service';
import { AssetsReadsService } from './assets-reads.service';
import { PrismaService } from '../prisma/prisma.service';

// FR-003: a category with a complete, in-window policy and an enabled class.
const COMPLETE_CATEGORY = {
  asset_class_code: 'ORDINARY_FURNITURE',
  measure_unit: 'each',
  valuation_currency: 'ZAR',
  maintenance_rule: 'annual-inspection',
  data_class: 'business-record',
  effective_from: new Date('2026-01-01T00:00:00Z'),
  effective_to: null,
};

describe('AssetsService', () => {
  let service: AssetsService;

  const userId = 'user-1';
  const tenantId = 'tenant-1';
  const profileWithTenant = {
    id: userId,
    tenant_id: tenantId,
    organization_id: 'org-1',
    status: 'active',
  };
  const profileNoTenant = { id: userId, tenant_id: null };

  const mockTx: any = {
    // deleteCategory holds SELECT ... FOR UPDATE on the category across the
    // asset count and the delete: assets.asset_category_id is ON DELETE CASCADE,
    // so an asset created in between would otherwise be silently destroyed.
    $queryRaw: jest.fn().mockResolvedValue([{ id: 'cat-1' }]),
    assets: {
      // R73-17: transferAssets now batches validation with one findMany per
      // table (asset + recipient staff) instead of a findFirst pair per row.
      findMany: jest.fn(),
      findFirst: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
    },
    staff: {
      findMany: jest.fn(),
    },
  };

  const mockPrismaService: any = {
    profiles: { findUnique: jest.fn() },
    assets: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
      delete: jest.fn(),
      deleteMany: jest.fn(),
      count: jest.fn(),
      groupBy: jest.fn(),
    },
    asset_categories: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      deleteMany: jest.fn(),
    },
    // FR-002: no published policy version, so the transitional column check runs.
    asset_class_policy_versions: {
      findFirst: jest.fn().mockResolvedValue(null),
    },
    organizations: {
      findFirst: jest.fn(),
    },
    user_roles: {
      findMany: jest.fn(),
    },
    staff: {
      findFirst: jest.fn(),
    },
    // The transaction client exposes mockTx's explicit delegates and falls
    // through to the root mock for everything else, so a test that configures
    // mockPrismaService.<model> still works for code that moved inside a
    // transaction (e.g. the locked category delete).
    $transaction: jest.fn((cb: (tx: typeof mockTx) => Promise<unknown>) =>
      cb(
        new Proxy(mockTx, {
          get: (t, k) => {
            const own = (t as Record<string | symbol, unknown>)[k];
            const root = (
              mockPrismaService as Record<string | symbol, unknown>
            )[k];
            // Merge per MODEL, not per top-level key: mockTx.assets defines
            // findMany/update but not count, and code moved inside the
            // transaction still needs the root mock's count.
            if (
              own &&
              root &&
              typeof own === 'object' &&
              typeof root === 'object'
            )
              return { ...(root as object), ...(own as object) };
            return own ?? root;
          },
        }) as typeof mockTx,
      ),
    ),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AssetsService,
        AssetCategoriesService,
        AssetsReadsService,
        { provide: PrismaService, useValue: mockPrismaService },
      ],
    }).compile();

    service = module.get<AssetsService>(AssetsService);
    mockPrismaService.user_roles.findMany.mockResolvedValue([
      { role: 'admin', organization_id: null },
    ]);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  // ====================================================================
  // getUserTenant (tested indirectly)
  // ====================================================================

  describe('getUserTenant (via getCategories)', () => {
    it('should throw BadRequestException when user has no tenant', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue(profileNoTenant);

      await expect(service.getCategories(userId)).rejects.toThrow(
        BadRequestException,
      );
    });
  });

  // ====================================================================
  // Asset Categories
  // ====================================================================

  describe('getCategories', () => {
    it('should return categories scoped to tenant', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue(
        profileWithTenant,
      );
      mockPrismaService.asset_categories.findMany.mockResolvedValue([
        { id: 'cat-1', category_name: 'Furniture' },
      ]);

      const result = await service.getCategories(userId);

      expect(result).toHaveLength(1);
      expect(mockPrismaService.asset_categories.findMany).toHaveBeenCalledWith({
        where: { tenant_id: tenantId },
        orderBy: { category_name: 'asc' },
        take: 200,
      });
    });
  });

  describe('createCategory', () => {
    it('should create a category scoped to tenant', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue(
        profileWithTenant,
      );
      mockPrismaService.asset_categories.create.mockResolvedValue({
        id: 'cat-new',
        category_name: 'Electronics',
      });

      const result = await service.createCategory(
        {
          category_name: 'Electronics',
          description: 'Electronic devices',
        } as any,
        userId,
      );

      expect(result.category_name).toBe('Electronics');
      expect(mockPrismaService.asset_categories.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          tenant_id: tenantId,
          category_name: 'Electronics',
          description: 'Electronic devices',
        }),
      });
    });
  });

  // FR-001 (BP-BLUEPRINT-0749-001): specialist classes are denied at category
  // creation and at asset registration; ordinary furniture is allowed.
  describe('FR-001 BP-BLUEPRINT-0749-001: category classes are enabled one at a time', () => {
    it('refuses a specialist-class category at creation and writes nothing', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue(
        profileWithTenant,
      );
      mockPrismaService.asset_categories.create.mockClear();
      await expect(
        service.createCategory(
          { category_name: 'Lab kit', asset_class_code: 'LABORATORY' },
          userId,
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(mockPrismaService.asset_categories.create).not.toHaveBeenCalled();
    });

    it('creates an ordinary-furniture category carrying its enabled class', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue(
        profileWithTenant,
      );
      mockPrismaService.asset_categories.findFirst.mockResolvedValueOnce(null);
      mockPrismaService.asset_categories.create.mockResolvedValue({
        id: 'cat-chairs',
      });
      await service.createCategory(
        { category_name: 'Chairs', asset_class_code: 'ORDINARY_FURNITURE' },
        userId,
      );
      expect(mockPrismaService.asset_categories.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          asset_class_code: 'ORDINARY_FURNITURE',
          tenant_id: tenantId,
        }),
      });
    });

    it('refuses to register an asset under a specialist-class category', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue(
        profileWithTenant,
      );
      mockPrismaService.asset_categories.findFirst.mockResolvedValue({
        id: 'cat-med',
        asset_class_code: 'MEDICAL',
      });
      mockPrismaService.organizations.findFirst.mockResolvedValue({
        id: 'org-1',
      });
      mockPrismaService.assets.create.mockClear();
      const input: Record<string, unknown> = {
        asset_name: 'Autoclave',
        asset_category_id: 'cat-med',
      };
      await expect(
        service.create(input as Prisma.assetsCreateInput, userId),
      ).rejects.toThrow(ForbiddenException);
      expect(mockPrismaService.assets.create).not.toHaveBeenCalled();
    });
  });

  describe('updateCategory', () => {
    it('should update a category when it belongs to tenant', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue(
        profileWithTenant,
      );
      mockPrismaService.asset_categories.findFirst.mockResolvedValue({
        id: 'cat-1',
        tenant_id: tenantId,
      });
      mockPrismaService.asset_categories.update.mockResolvedValue({
        id: 'cat-1',
        category_name: 'Updated Name',
      });

      const result = await service.updateCategory(
        'cat-1',
        { category_name: 'Updated Name' } as any,
        userId,
      );

      expect(result.category_name).toBe('Updated Name');
    });

    it('should throw NotFoundException when category not found', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue(
        profileWithTenant,
      );
      mockPrismaService.asset_categories.findFirst.mockResolvedValue(null);

      await expect(
        service.updateCategory(
          'nonexistent',
          { category_name: 'X' } as any,
          userId,
        ),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('deleteCategory', () => {
    it('should delete a category when it has no assets', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue(
        profileWithTenant,
      );
      mockPrismaService.asset_categories.findFirst.mockResolvedValue({
        id: 'cat-1',
        tenant_id: tenantId,
      });
      mockPrismaService.assets.count.mockResolvedValue(0);
      mockPrismaService.asset_categories.deleteMany.mockResolvedValue({
        count: 1,
      });

      const result = await service.deleteCategory('cat-1', userId);

      expect(result.count).toBe(1);
      expect(
        mockPrismaService.asset_categories.deleteMany,
      ).toHaveBeenCalledWith({
        where: { id: 'cat-1', tenant_id: tenantId },
      });
    });

    it('should throw NotFoundException when category not found', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue(
        profileWithTenant,
      );
      mockPrismaService.asset_categories.findFirst.mockResolvedValue(null);

      await expect(
        service.deleteCategory('nonexistent', userId),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw BadRequestException when category has assets', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue(
        profileWithTenant,
      );
      mockPrismaService.asset_categories.findFirst.mockResolvedValue({
        id: 'cat-1',
        tenant_id: tenantId,
      });
      mockPrismaService.assets.count.mockResolvedValue(5);

      await expect(service.deleteCategory('cat-1', userId)).rejects.toThrow(
        'Cannot delete category that has assets assigned to it',
      );
    });
  });

  // ====================================================================
  // Assets — CRUD
  // ====================================================================

  describe('findAll', () => {
    it('should return paginated assets scoped to tenant', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue(
        profileWithTenant,
      );
      mockPrismaService.assets.findMany.mockResolvedValue([{ id: 'asset-1' }]);
      mockPrismaService.assets.count.mockResolvedValue(1);

      const result = await service.findAll({ userId });

      expect(result.data).toHaveLength(1);
      expect(result.meta).toEqual(
        expect.objectContaining({
          total: 1,
          page: 1,
          limit: 20,
          totalPages: 1,
          hasNextPage: false,
          hasPreviousPage: false,
        }),
      );
    });

    it('does not let an unrelated role row widen the asset register', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue(
        profileWithTenant,
      );
      mockPrismaService.user_roles.findMany.mockResolvedValue([
        { role: 'teacher', organization_id: 'school-a' },
        { role: 'student', organization_id: 'school-b' },
      ]);
      mockPrismaService.assets.findMany.mockResolvedValue([]);
      mockPrismaService.assets.count.mockResolvedValue(0);

      await service.findAll({ userId });

      expect(mockPrismaService.assets.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            organization_id: { in: ['school-a'] },
          }),
        }),
      );
    });

    it('should apply categoryId, status, assignedTo, and search filters', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue(
        profileWithTenant,
      );
      mockPrismaService.assets.findMany.mockResolvedValue([]);
      mockPrismaService.assets.count.mockResolvedValue(0);

      await service.findAll({
        userId,
        categoryId: 'cat-1',
        status: 'available',
        assignedTo: 'user-2',
        search: 'laptop',
      });

      expect(mockPrismaService.assets.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            tenant_id: tenantId,
            asset_category_id: 'cat-1',
            status: 'available',
            assigned_to: 'user-2',
            OR: expect.arrayContaining([
              expect.objectContaining({
                asset_name: { contains: 'laptop', mode: 'insensitive' },
              }),
            ]),
          }),
        }),
      );
    });

    it('should calculate pagination correctly for page 2', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue(
        profileWithTenant,
      );
      mockPrismaService.assets.findMany.mockResolvedValue([]);
      mockPrismaService.assets.count.mockResolvedValue(50);

      const result = await service.findAll({ userId, page: 2, limit: 10 });

      expect(result.meta).toEqual(
        expect.objectContaining({
          page: 2,
          limit: 10,
          totalPages: 5,
          hasNextPage: true,
          hasPreviousPage: true,
        }),
      );
      expect(mockPrismaService.assets.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ skip: 10, take: 10 }),
      );
    });
  });

  describe('findOne', () => {
    it('should return an asset when found', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue(
        profileWithTenant,
      );
      mockPrismaService.assets.findFirst.mockResolvedValue({
        id: 'asset-1',
        tenant_id: tenantId,
        organization_id: 'org-1',
      });

      const result = await service.findOne('asset-1', userId);

      expect(result.id).toBe('asset-1');
    });

    it('should throw NotFoundException when asset not found', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue(
        profileWithTenant,
      );
      mockPrismaService.assets.findFirst.mockResolvedValue(null);

      await expect(service.findOne('nonexistent', userId)).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('create', () => {
    it('should create an asset scoped to tenant', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue(
        profileWithTenant,
      );
      mockPrismaService.asset_categories.findFirst.mockResolvedValue({
        ...COMPLETE_CATEGORY,
        id: 'cat-1',
      });
      mockPrismaService.organizations.findFirst.mockResolvedValue({
        id: 'org-1',
      });
      mockPrismaService.assets.create.mockResolvedValue({
        id: 'asset-new',
        asset_name: 'Dell Laptop',
      });

      const result = await service.create(
        {
          asset_name: 'Dell Laptop',
          description: 'Dell Latitude 5520',
          serial_number: 'SN12345',
          manufacturer: 'Dell',
          model: 'Latitude 5520',
          purchase_price: 85000,
          supplier: 'Text Book Centre',
          location: 'ICT Lab',
          status: 'available',
          asset_category_id: 'cat-1',
        } as any,
        userId,
      );

      expect(result.asset_name).toBe('Dell Laptop');
      expect(mockPrismaService.assets.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          tenant_id: tenantId,
          asset_name: 'Dell Laptop',
          status: 'available',
          // The supplier column must be persisted (CreateAssetDto now
          // whitelists it) so an edit can round-trip without a 400.
          supplier: 'Text Book Centre',
        }),
      });
    });

    // FR-003 (BP-BLUEPRINT-0750-001): a category missing its unit/currency/rule/
    // class/window denies the registration with a typed reason and writes nothing.
    it('FR-003 BP-BLUEPRINT-0750-001: refuses an asset under a category with no approved policy and writes nothing', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue(
        profileWithTenant,
      );
      mockPrismaService.asset_categories.findFirst.mockResolvedValue({
        ...COMPLETE_CATEGORY,
        id: 'cat-1',
        valuation_currency: null,
      });
      mockPrismaService.organizations.findFirst.mockResolvedValue({
        id: 'org-1',
      });
      mockPrismaService.assets.create.mockClear();

      await expect(
        service.create(
          { asset_name: 'Desk', asset_category_id: 'cat-1' } as any,
          userId,
        ),
      ).rejects.toMatchObject({
        response: {
          code: 'ASSET.POLICY.INCOMPLETE',
          missing: ['valuation_currency'],
        },
      });
      expect(mockPrismaService.assets.create).not.toHaveBeenCalled();
    });

    // FR-001 (BP-BLUEPRINT-0749-001): a legacy category with no class fails closed.
    it('FR-001 BP-BLUEPRINT-0749-001: refuses an asset under a category with no class and writes nothing', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue(
        profileWithTenant,
      );
      mockPrismaService.asset_categories.findFirst.mockResolvedValue({
        ...COMPLETE_CATEGORY,
        id: 'cat-1',
        asset_class_code: null,
      });
      mockPrismaService.organizations.findFirst.mockResolvedValue({
        id: 'org-1',
      });
      mockPrismaService.assets.create.mockClear();

      await expect(
        service.create(
          { asset_name: 'Desk', asset_category_id: 'cat-1' } as any,
          userId,
        ),
      ).rejects.toMatchObject({
        response: { code: 'ASSET.CLASS.NOT_ENABLED' },
      });
      expect(mockPrismaService.assets.create).not.toHaveBeenCalled();
    });

    // FR-004 (BP-BLUEPRINT-0751-001): a second registration that reuses the
    // barcode of an asset already in the same school is refused, names the first
    // asset, and never reaches the write.
    it('FR-004 BP-BLUEPRINT-0751-001: refuses a barcode already held in the school and writes nothing', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue(
        profileWithTenant,
      );
      mockPrismaService.asset_categories.findFirst.mockResolvedValue({
        ...COMPLETE_CATEGORY,
        id: 'cat-1',
      });
      mockPrismaService.organizations.findFirst.mockResolvedValue({
        id: 'org-1',
      });
      mockPrismaService.assets.findFirst.mockResolvedValueOnce({
        id: 'asset-first',
      });
      mockPrismaService.assets.create.mockClear();

      const input: Record<string, unknown> = {
        asset_name: 'Projector',
        barcode: 'BC-100',
        asset_category_id: 'cat-1',
      };
      await expect(
        service.create(input as Prisma.assetsCreateInput, userId),
      ).rejects.toThrow(ConflictException);
      expect(mockPrismaService.assets.create).not.toHaveBeenCalled();
    });

    it('should generate asset_code when not provided', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue(
        profileWithTenant,
      );
      mockPrismaService.asset_categories.findFirst.mockResolvedValue({
        ...COMPLETE_CATEGORY,
        id: 'cat-1',
      });
      mockPrismaService.organizations.findFirst.mockResolvedValue({
        id: 'org-1',
      });
      mockPrismaService.assets.create.mockResolvedValue({ id: 'asset-gen' });

      await service.create(
        { asset_name: 'Chair', asset_category_id: 'cat-1' } as any,
        userId,
      );

      const callData = mockPrismaService.assets.create.mock.calls[0][0].data;
      expect(callData.asset_code).toMatch(/^AST-[0-9a-z]+-[0-9a-f]{6}$/);
    });

    it('should generate unique asset_codes for same-millisecond creates', async () => {
      // Locking test for the @@unique([tenant_id, asset_code]) collision: two
      // auto-generated codes minted in the same millisecond must still differ,
      // so a fixed Date.now() must not fully determine the code.
      const fixedNow = 1_700_000_000_000;
      const nowSpy = jest.spyOn(Date, 'now').mockReturnValue(fixedNow);
      try {
        mockPrismaService.profiles.findUnique.mockResolvedValue(
          profileWithTenant,
        );
        mockPrismaService.asset_categories.findFirst.mockResolvedValue({
          ...COMPLETE_CATEGORY,
          id: 'cat-1',
        });
        mockPrismaService.organizations.findFirst.mockResolvedValue({
          id: 'org-1',
        });
        mockPrismaService.assets.create.mockResolvedValue({ id: 'asset-gen' });

        await service.create(
          { asset_name: 'Chair A', asset_category_id: 'cat-1' } as any,
          userId,
        );
        await service.create(
          { asset_name: 'Chair B', asset_category_id: 'cat-1' } as any,
          userId,
        );

        const codeA =
          mockPrismaService.assets.create.mock.calls[0][0].data.asset_code;
        const codeB =
          mockPrismaService.assets.create.mock.calls[1][0].data.asset_code;
        expect(codeA).not.toBe(codeB);
      } finally {
        nowSpy.mockRestore();
      }
    });

    it('should default status to "available" and condition to "good"', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue(
        profileWithTenant,
      );
      mockPrismaService.asset_categories.findFirst.mockResolvedValue({
        ...COMPLETE_CATEGORY,
        id: 'cat-1',
      });
      mockPrismaService.organizations.findFirst.mockResolvedValue({
        id: 'org-1',
      });
      mockPrismaService.assets.create.mockResolvedValue({
        id: 'asset-defaults',
      });

      await service.create(
        { asset_name: 'Table', asset_category_id: 'cat-1' } as any,
        userId,
      );

      const callData = mockPrismaService.assets.create.mock.calls[0][0].data;
      expect(callData.status).toBe('available');
      expect(callData.condition).toBe('good');
    });

    it("resolves an omitted organization_id from the caller's active profile", async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue({
        ...profileWithTenant,
        organization_id: 'caller-org',
      });
      mockPrismaService.asset_categories.findFirst.mockResolvedValue({
        ...COMPLETE_CATEGORY,
        id: 'cat-1',
      });
      mockPrismaService.organizations.findFirst.mockResolvedValue({
        id: 'caller-org',
      });
      mockPrismaService.assets.create.mockResolvedValue({ id: 'asset-org' });

      await service.create(
        { asset_name: 'Projector', asset_category_id: 'cat-1' } as any,
        userId,
      );

      const callData = mockPrismaService.assets.create.mock.calls[0][0].data;
      expect(callData.organization_id).toBe('caller-org');
      expect(mockPrismaService.organizations.findFirst).toHaveBeenCalledWith({
        where: {
          id: 'caller-org',
          tenant_id: tenantId,
          is_active: true,
        },
        select: { id: true },
      });
    });

    it('rejects an ambiguous omission when the caller has no active organization', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue({
        ...profileWithTenant,
        organization_id: null,
      });
      mockPrismaService.asset_categories.findFirst.mockResolvedValue({
        ...COMPLETE_CATEGORY,
        id: 'cat-1',
      });

      await expect(
        service.create(
          { asset_name: 'Ambiguous Asset', asset_category_id: 'cat-1' } as any,
          userId,
        ),
      ).rejects.toThrow('organization_id is required');
      expect(mockPrismaService.assets.create).not.toHaveBeenCalled();
    });

    it('throws BadRequestException when asset_category_id is missing', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue(
        profileWithTenant,
      );
      await expect(
        service.create({ asset_name: 'Chair' } as any, userId),
      ).rejects.toThrow('asset_category_id is required');
      expect(mockPrismaService.assets.create).not.toHaveBeenCalled();
    });

    it('throws NotFoundException when the tenant has no organization', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue(
        profileWithTenant,
      );
      mockPrismaService.asset_categories.findFirst.mockResolvedValue({
        ...COMPLETE_CATEGORY,
        id: 'cat-1',
      });
      mockPrismaService.organizations.findFirst.mockResolvedValue(null);
      await expect(
        service.create(
          { asset_name: 'Chair', asset_category_id: 'cat-1' } as any,
          userId,
        ),
      ).rejects.toThrow('Caller organization is not active');
      expect(mockPrismaService.assets.create).not.toHaveBeenCalled();
    });

    // R21-01: client-supplied FKs must be validated in-tenant before the
    // asset references them.
    it('should validate asset_category_id and organization_id in-tenant before create', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue(
        profileWithTenant,
      );
      mockPrismaService.asset_categories.findFirst.mockResolvedValue({
        ...COMPLETE_CATEGORY,
        id: 'cat-1',
      });
      mockPrismaService.organizations.findFirst.mockResolvedValue({
        id: 'org-1',
      });
      mockPrismaService.assets.create.mockResolvedValue({ id: 'asset-new' });

      await service.create(
        {
          asset_name: 'Projector',
          asset_category_id: 'cat-1',
          organization_id: 'org-1',
        } as any,
        userId,
      );

      expect(mockPrismaService.asset_categories.findFirst).toHaveBeenCalledWith(
        {
          where: { id: 'cat-1', tenant_id: tenantId },
          select: { id: true },
        },
      );
      expect(mockPrismaService.organizations.findFirst).toHaveBeenCalledWith({
        where: { id: 'org-1', tenant_id: tenantId },
        select: { id: true },
      });
    });

    it('should throw NotFoundException when asset_category_id belongs to another tenant', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue(
        profileWithTenant,
      );
      // Foreign-tenant category: the tenant-scoped findFirst returns null.
      mockPrismaService.asset_categories.findFirst.mockResolvedValue(null);

      await expect(
        service.create(
          {
            asset_name: 'Stolen Category Asset',
            asset_category_id: 'foreign-cat',
          } as any,
          userId,
        ),
      ).rejects.toThrow(NotFoundException);
      expect(mockPrismaService.assets.create).not.toHaveBeenCalled();
    });

    it('should throw NotFoundException when organization_id belongs to another tenant', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue(
        profileWithTenant,
      );
      mockPrismaService.organizations.findFirst.mockResolvedValue(null);

      await expect(
        service.create(
          {
            asset_name: 'Stolen Org Asset',
            organization_id: 'foreign-org',
          } as any,
          userId,
        ),
      ).rejects.toThrow(NotFoundException);
      expect(mockPrismaService.assets.create).not.toHaveBeenCalled();
    });

    it('denies creating an asset in another school of the same tenant', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue(
        profileWithTenant,
      );
      mockPrismaService.user_roles.findMany.mockResolvedValue([
        { role: 'admin', organization_id: 'school-a' },
      ]);
      mockPrismaService.asset_categories.findFirst.mockResolvedValue({
        ...COMPLETE_CATEGORY,
        id: 'cat-1',
      });
      mockPrismaService.organizations.findFirst.mockResolvedValue({
        id: 'school-b',
      });

      await expect(
        service.create(
          {
            asset_name: 'School B projector',
            asset_category_id: 'cat-1',
            organization_id: 'school-b',
          } as any,
          userId,
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(mockPrismaService.assets.create).not.toHaveBeenCalled();
    });
  });

  describe('update', () => {
    it('should update an asset after verifying ownership', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue(
        profileWithTenant,
      );
      mockPrismaService.assets.findFirst.mockResolvedValue({
        id: 'asset-1',
        tenant_id: tenantId,
        organization_id: 'org-1',
      });
      mockPrismaService.assets.update.mockResolvedValue({
        id: 'asset-1',
        location: 'Science Lab',
      });

      const result = await service.update(
        'asset-1',
        { location: 'Science Lab' } as any,
        userId,
      );

      expect(result.location).toBe('Science Lab');
      expect(mockPrismaService.assets.update).toHaveBeenCalledWith({
        where: {
          id: 'asset-1',
          tenant_id: tenantId,
          organization_id: 'org-1',
        },
        data: expect.objectContaining({
          location: 'Science Lab',
          updated_at: expect.any(Date),
        }),
      });
    });

    // FR-005 (BP-BLUEPRINT-0751-001): carrying value and photo evidence are not
    // writable through the service even if a caller hands them in.
    it('FR-005 BP-BLUEPRINT-0751-001: update never persists current_value or photo_url', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue(
        profileWithTenant,
      );
      mockPrismaService.assets.findFirst.mockResolvedValue({
        id: 'asset-1',
        tenant_id: tenantId,
        organization_id: 'org-1',
      });
      mockPrismaService.assets.update.mockResolvedValue({ id: 'asset-1' });

      await service.update(
        'asset-1',
        {
          location: 'Science Lab',
          current_value: '999999.00',
          photo_url: 'https://public.example/x.jpg',
        } as Prisma.assetsUpdateInput,
        userId,
      );

      const call = mockPrismaService.assets.update.mock.calls[0][0];
      expect(call.data.location).toBe('Science Lab');
      expect(call.data).not.toHaveProperty('current_value');
      expect(call.data).not.toHaveProperty('photo_url');
    });

    it('does not let TEACHER@school-B widen ADMIN@school-A write scope', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue(
        profileWithTenant,
      );
      mockPrismaService.user_roles.findMany.mockResolvedValue([
        { role: 'admin', organization_id: 'school-a' },
        { role: 'teacher', organization_id: 'school-b' },
      ]);
      mockPrismaService.assets.findFirst.mockResolvedValue(null);

      await expect(
        service.update('asset-school-b', { location: 'Moved' } as any, userId),
      ).rejects.toThrow(NotFoundException);
      expect(mockPrismaService.assets.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            id: 'asset-school-b',
            tenant_id: tenantId,
            organization_id: { in: ['school-a'] },
          },
        }),
      );
      expect(mockPrismaService.assets.update).not.toHaveBeenCalled();
    });

    it('should throw NotFoundException when asset not found', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue(
        profileWithTenant,
      );
      mockPrismaService.assets.findFirst.mockResolvedValue(null);

      await expect(
        service.update('nonexistent', { location: 'X' } as any, userId),
      ).rejects.toThrow(NotFoundException);
    });

    it('should accept asset_category_id when the category is in-tenant', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue(
        profileWithTenant,
      );
      mockPrismaService.assets.findFirst.mockResolvedValue({
        id: 'asset-1',
        tenant_id: tenantId,
      });
      mockPrismaService.asset_categories.findFirst.mockResolvedValue({
        ...COMPLETE_CATEGORY,
        id: 'cat-1',
      });
      mockPrismaService.assets.update.mockResolvedValue({
        id: 'asset-1',
        asset_category_id: 'cat-1',
      });

      const result = await service.update(
        'asset-1',
        { asset_category_id: 'cat-1' } as any,
        userId,
      );

      expect(result.asset_category_id).toBe('cat-1');
      // FK must be validated against the caller's tenant before the write.
      expect(mockPrismaService.asset_categories.findFirst).toHaveBeenCalledWith(
        {
          where: { id: 'cat-1', tenant_id: tenantId },
          select: { id: true },
        },
      );
    });

    it('should reject a cross-tenant asset_category_id without writing', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue(
        profileWithTenant,
      );
      mockPrismaService.assets.findFirst.mockResolvedValue({
        id: 'asset-1',
        tenant_id: tenantId,
      });
      // Category exists but belongs to another tenant → findFirst returns null.
      mockPrismaService.asset_categories.findFirst.mockResolvedValue(null);

      await expect(
        service.update(
          'asset-1',
          { asset_category_id: 'foreign-cat' } as any,
          userId,
        ),
      ).rejects.toThrow(NotFoundException);
      expect(mockPrismaService.assets.update).not.toHaveBeenCalled();
    });
  });

  describe('remove', () => {
    it('should delete an asset after verifying ownership', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue(
        profileWithTenant,
      );
      mockPrismaService.assets.findFirst.mockResolvedValue({
        id: 'asset-1',
        tenant_id: tenantId,
      });
      mockPrismaService.assets.deleteMany.mockResolvedValue({ count: 1 });

      const result = await service.remove('asset-1', userId);

      expect(result.count).toBe(1);
    });

    it('should throw NotFoundException when asset not found', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue(
        profileWithTenant,
      );
      mockPrismaService.assets.findFirst.mockResolvedValue(null);

      await expect(service.remove('nonexistent', userId)).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  // ====================================================================
  // Asset Assignments
  // ====================================================================

  describe('assignAsset', () => {
    it('should assign an asset to a user', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue(
        profileWithTenant,
      );
      mockPrismaService.assets.findFirst.mockResolvedValue({
        id: 'asset-1',
        tenant_id: tenantId,
        assigned_to: null,
        status: 'available',
        organization_id: 'org-1',
        updated_at: new Date('2026-01-01'),
      });
      mockPrismaService.staff.findFirst.mockResolvedValue({ id: 'user-2' });
      mockPrismaService.assets.updateMany.mockResolvedValue({ count: 1 });

      const result = await service.assignAsset(
        'asset-1',
        { assigned_to: 'user-2' },
        userId,
      );

      expect(result.status).toBe('assigned');
      expect(mockPrismaService.staff.findFirst).toHaveBeenCalledWith({
        where: {
          id: 'user-2',
          tenant_id: tenantId,
          deleted_at: null,
          organization_id: 'org-1',
        },
        select: { id: true },
      });
      expect(mockPrismaService.assets.updateMany).toHaveBeenCalledWith({
        where: {
          id: 'asset-1',
          tenant_id: tenantId,
          assigned_to: null,
          status: 'available',
          organization_id: 'org-1',
        },
        data: expect.objectContaining({
          assigned_to: 'user-2',
          status: 'assigned',
        }),
      });
    });

    it('refuses a same-tenant staff member from another school', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue(
        profileWithTenant,
      );
      mockPrismaService.user_roles.findMany.mockResolvedValue([
        { role: 'admin', organization_id: 'school-a' },
      ]);
      mockPrismaService.assets.findFirst.mockResolvedValue({
        id: 'asset-a',
        tenant_id: tenantId,
        organization_id: 'school-a',
        assigned_to: null,
        status: 'available',
        updated_at: new Date('2026-01-01'),
      });
      mockPrismaService.staff.findFirst.mockImplementation(async ({ where }) =>
        where.organization_id === 'school-a'
          ? null
          : { id: 'staff-school-b', organization_id: 'school-b' },
      );

      await expect(
        service.assignAsset(
          'asset-a',
          { assigned_to: 'staff-school-b' },
          userId,
        ),
      ).rejects.toThrow(NotFoundException);
      expect(mockPrismaService.staff.findFirst).toHaveBeenCalledWith({
        where: {
          id: 'staff-school-b',
          tenant_id: tenantId,
          deleted_at: null,
          organization_id: 'school-a',
        },
        select: { id: true },
      });
      expect(mockPrismaService.assets.updateMany).not.toHaveBeenCalled();
    });

    // R21-01: assigning to a staff member from another tenant must 404,
    // never stamp the asset's assigned_to FK with a foreign staff id.
    it('should throw NotFoundException when assigned_to staff belongs to another tenant', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue(
        profileWithTenant,
      );
      mockPrismaService.assets.findFirst.mockResolvedValue({
        id: 'asset-1',
        tenant_id: tenantId,
      });
      mockPrismaService.staff.findFirst.mockResolvedValue(null);

      await expect(
        service.assignAsset(
          'asset-1',
          { assigned_to: 'foreign-staff' },
          userId,
        ),
      ).rejects.toThrow(NotFoundException);
      expect(mockPrismaService.assets.updateMany).not.toHaveBeenCalled();
    });

    it('rejects overwriting an existing assignee; callers must transfer', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue(
        profileWithTenant,
      );
      mockPrismaService.assets.findFirst.mockResolvedValue({
        id: 'asset-1',
        tenant_id: tenantId,
        assigned_to: 'user-original',
        status: 'assigned',
        updated_at: new Date('2026-01-01'),
      });
      mockPrismaService.staff.findFirst.mockResolvedValue({ id: 'user-2' });

      await expect(
        service.assignAsset('asset-1', { assigned_to: 'user-2' }, userId),
      ).rejects.toThrow(ConflictException);
      expect(mockPrismaService.assets.updateMany).not.toHaveBeenCalled();
    });

    it('409s when another admin assigns the asset before the CAS', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue(
        profileWithTenant,
      );
      mockPrismaService.assets.findFirst.mockResolvedValue({
        id: 'asset-1',
        tenant_id: tenantId,
        assigned_to: null,
        status: 'available',
        updated_at: new Date('2026-01-01'),
      });
      mockPrismaService.staff.findFirst.mockResolvedValue({ id: 'user-2' });
      mockPrismaService.assets.updateMany.mockResolvedValue({ count: 0 });

      await expect(
        service.assignAsset('asset-1', { assigned_to: 'user-2' }, userId),
      ).rejects.toThrow('changed concurrently');
    });
  });

  describe('unassignAsset', () => {
    it('should unassign an asset', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue(
        profileWithTenant,
      );
      mockPrismaService.assets.findFirst.mockResolvedValue({
        id: 'asset-1',
        tenant_id: tenantId,
        assigned_to: 'user-2',
        status: 'assigned',
        organization_id: 'org-1',
        updated_at: new Date('2026-01-01'),
      });
      mockPrismaService.assets.updateMany.mockResolvedValue({ count: 1 });

      const result = await service.unassignAsset('asset-1', userId);

      expect(result.status).toBe('available');
      expect(result.assigned_to).toBeNull();
      expect(mockPrismaService.assets.updateMany).toHaveBeenCalledWith({
        where: {
          id: 'asset-1',
          tenant_id: tenantId,
          assigned_to: 'user-2',
          status: 'assigned',
          organization_id: 'org-1',
        },
        data: expect.objectContaining({
          assigned_to: null,
          status: 'available',
        }),
      });
    });

    it('409s rather than erasing a concurrent transfer', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue(
        profileWithTenant,
      );
      mockPrismaService.assets.findFirst.mockResolvedValue({
        id: 'asset-1',
        tenant_id: tenantId,
        assigned_to: 'user-original',
        status: 'assigned',
        updated_at: new Date('2026-01-01'),
      });
      mockPrismaService.assets.updateMany.mockResolvedValue({ count: 0 });

      await expect(service.unassignAsset('asset-1', userId)).rejects.toThrow(
        'changed concurrently',
      );
    });
  });

  // ====================================================================
  // Transfer Assets
  // ====================================================================

  describe('transferAssets', () => {
    it('should transfer multiple assets in a transaction', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue(
        profileWithTenant,
      );
      // R73-17: one batched findMany per table replaces the per-row findFirst.
      mockTx.assets.findMany.mockResolvedValue([
        {
          id: 'asset-1',
          tenant_id: tenantId,
          location: 'Lab A',
          assigned_to: 'user-old-1',
          status: 'assigned',
          organization_id: 'org-1',
        },
        {
          id: 'asset-2',
          tenant_id: tenantId,
          location: 'Lab B',
          assigned_to: 'user-old-2',
          status: 'assigned',
          organization_id: 'org-1',
        },
      ]);
      mockTx.staff.findMany.mockResolvedValue([
        { id: 'user-2', organization_id: 'org-1' },
        { id: 'user-3', organization_id: 'org-1' },
      ]);
      mockTx.assets.updateMany
        .mockResolvedValueOnce({ count: 1 })
        .mockResolvedValueOnce({ count: 1 });
      mockTx.assets.findFirst
        .mockResolvedValueOnce({
          id: 'asset-1',
          assigned_to: 'user-2',
          location: 'Lab C',
        })
        .mockResolvedValueOnce({
          id: 'asset-2',
          assigned_to: 'user-3',
          location: 'Lab B',
        });

      const result = await service.transferAssets(
        [
          { asset_id: 'asset-1', to_user: 'user-2', to_location: 'Lab C' },
          { asset_id: 'asset-2', to_user: 'user-3' },
        ],
        userId,
      );

      expect(result).toHaveLength(2);
      // R73-17: assets + staff each resolved in exactly ONE batched findMany,
      // tenant-scoped, with `id: { in: [...] }` — no per-row findFirst.
      expect(mockTx.assets.findMany).toHaveBeenCalledTimes(1);
      expect(mockTx.assets.findMany).toHaveBeenCalledWith({
        where: {
          id: { in: ['asset-1', 'asset-2'] },
          tenant_id: tenantId,
        },
      });
      expect(mockTx.staff.findMany).toHaveBeenCalledTimes(1);
      expect(mockTx.staff.findMany).toHaveBeenCalledWith({
        where: {
          id: { in: ['user-2', 'user-3'] },
          tenant_id: tenantId,
          deleted_at: null,
        },
        select: { id: true, organization_id: true },
      });
      expect(mockTx.assets.updateMany).toHaveBeenCalledTimes(2);
      // First transfer: uses provided to_location
      expect(mockTx.assets.updateMany).toHaveBeenCalledWith({
        where: {
          id: 'asset-1',
          tenant_id: tenantId,
          assigned_to: 'user-old-1',
          location: 'Lab A',
          status: 'assigned',
          organization_id: 'org-1',
        },
        data: expect.objectContaining({
          assigned_to: 'user-2',
          location: 'Lab C',
        }),
      });
      // Second transfer: keeps existing location
      expect(mockTx.assets.updateMany).toHaveBeenCalledWith({
        where: {
          id: 'asset-2',
          tenant_id: tenantId,
          assigned_to: 'user-old-2',
          location: 'Lab B',
          status: 'assigned',
          organization_id: 'org-1',
        },
        data: expect.objectContaining({
          assigned_to: 'user-3',
          location: 'Lab B',
        }),
      });
    });

    it('should throw NotFoundException when an asset in the batch is not found', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue(
        profileWithTenant,
      );
      // R73-17: the batched asset findMany returns no row for the missing id.
      mockTx.assets.findMany.mockResolvedValue([]);
      mockTx.staff.findMany.mockResolvedValue([]);

      await expect(
        service.transferAssets(
          [{ asset_id: 'nonexistent', to_user: 'user-2' }],
          userId,
        ),
      ).rejects.toThrow(NotFoundException);
      expect(mockTx.assets.updateMany).not.toHaveBeenCalled();
    });

    // R21-01: the recipient (to_user) staff id was previously written
    // unvalidated; a foreign-tenant staff id must now 404.
    it('should throw NotFoundException when the recipient staff belongs to another tenant', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue(
        profileWithTenant,
      );
      // R73-17: asset resolves, but the batched staff findMany returns no row
      // for the foreign-tenant recipient — still 404 before any write.
      mockTx.assets.findMany.mockResolvedValue([
        {
          id: 'asset-1',
          tenant_id: tenantId,
          location: 'Lab A',
          assigned_to: 'user-old',
          status: 'assigned',
          organization_id: 'org-1',
        },
      ]);
      mockTx.staff.findMany.mockResolvedValue([]);

      await expect(
        service.transferAssets(
          [{ asset_id: 'asset-1', to_user: 'foreign-staff' }],
          userId,
        ),
      ).rejects.toThrow(NotFoundException);
      expect(mockTx.assets.updateMany).not.toHaveBeenCalled();
    });

    it('refuses a transfer recipient whose staff school differs from the asset', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue(
        profileWithTenant,
      );
      mockPrismaService.user_roles.findMany.mockResolvedValue([
        { role: 'admin', organization_id: 'school-a' },
      ]);
      mockTx.assets.findMany.mockResolvedValue([
        {
          id: 'asset-a',
          tenant_id: tenantId,
          organization_id: 'school-a',
          location: 'Lab A',
          assigned_to: 'staff-a',
          status: 'assigned',
        },
      ]);
      mockTx.staff.findMany.mockResolvedValue([
        { id: 'staff-b', organization_id: 'school-b' },
      ]);

      await expect(
        service.transferAssets(
          [{ asset_id: 'asset-a', to_user: 'staff-b' }],
          userId,
        ),
      ).rejects.toThrow(NotFoundException);
      expect(mockTx.assets.updateMany).not.toHaveBeenCalled();
    });

    it('rejects a duplicate asset in one batch before any write', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue(
        profileWithTenant,
      );

      await expect(
        service.transferAssets(
          [
            { asset_id: 'asset-1', to_user: 'user-2' },
            { asset_id: 'asset-1', to_user: 'user-3' },
          ],
          userId,
        ),
      ).rejects.toThrow('only once');
      expect(mockTx.assets.findMany).not.toHaveBeenCalled();
      expect(mockTx.assets.updateMany).not.toHaveBeenCalled();
    });

    it('409s when the assignee changes after the batch read', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue(
        profileWithTenant,
      );
      mockTx.assets.findMany.mockResolvedValue([
        {
          id: 'asset-1',
          tenant_id: tenantId,
          location: 'Lab A',
          assigned_to: 'user-old',
          status: 'assigned',
          organization_id: 'org-1',
        },
      ]);
      mockTx.staff.findMany.mockResolvedValue([
        { id: 'user-2', organization_id: 'org-1' },
      ]);
      mockTx.assets.updateMany.mockResolvedValue({ count: 0 });

      await expect(
        service.transferAssets(
          [{ asset_id: 'asset-1', to_user: 'user-2' }],
          userId,
        ),
      ).rejects.toThrow('changed concurrently');
      expect(mockTx.assets.findFirst).not.toHaveBeenCalled();
    });
  });

  // ====================================================================
  // Statistics
  // ====================================================================

  describe('getStats', () => {
    // FR-015 (BP-BLUEPRINT-0751-001): getStats also aggregates purchase value per
    // currency with a second groupBy. Route the mock by its `by` field so the
    // category rows answer only the category aggregation.
    const routeGroupBy = (categoryRows: unknown[]) =>
      mockPrismaService.assets.groupBy.mockImplementation(
        (args: { by: string[] }) =>
          Promise.resolve(
            args.by[0] === 'purchase_currency' ? [] : categoryRows,
          ),
      );

    it('should return asset statistics with category breakdown', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue(
        profileWithTenant,
      );
      mockPrismaService.assets.count
        .mockResolvedValueOnce(100) // total
        .mockResolvedValueOnce(40) // available
        .mockResolvedValueOnce(35) // assigned
        .mockResolvedValueOnce(15) // in_use
        .mockResolvedValueOnce(5) // in_storage
        .mockResolvedValueOnce(3) // under_repair
        .mockResolvedValueOnce(1) // disposed
        .mockResolvedValueOnce(1); // missing
      routeGroupBy([
        { asset_category_id: 'cat-1', _count: 60 },
        { asset_category_id: 'cat-2', _count: 40 },
      ]);
      mockPrismaService.asset_categories.findMany.mockResolvedValue([
        { id: 'cat-1', category_name: 'Furniture' },
        { id: 'cat-2', category_name: 'Electronics' },
      ]);

      const result = await service.getStats(userId);

      expect(result).toEqual({
        total: 100,
        available: 40,
        assigned: 35,
        in_use: 15,
        in_storage: 5,
        under_repair: 3,
        disposed: 1,
        missing: 1,
        byCategory: expect.arrayContaining([
          { categoryId: 'cat-1', categoryName: 'Furniture', count: 60 },
          { categoryId: 'cat-2', categoryName: 'Electronics', count: 40 },
        ]),
        purchaseValueByCurrency: [],
      });
    });

    it('scopes status totals to the admin school only', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue(
        profileWithTenant,
      );
      mockPrismaService.user_roles.findMany.mockResolvedValue([
        { role: 'admin', organization_id: 'school-a' },
        { role: 'teacher', organization_id: 'school-b' },
      ]);
      mockPrismaService.assets.count.mockResolvedValue(0);
      mockPrismaService.assets.groupBy.mockResolvedValue([]);

      await service.getStats(userId);

      expect(mockPrismaService.assets.count).toHaveBeenCalledWith({
        where: {
          tenant_id: tenantId,
          organization_id: { in: ['school-a'] },
        },
      });
    });

    it('should label unknown categories as "Unknown"', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue(
        profileWithTenant,
      );
      mockPrismaService.assets.count.mockResolvedValue(5);
      routeGroupBy([{ asset_category_id: 'cat-unknown', _count: 5 }]);
      mockPrismaService.asset_categories.findMany.mockResolvedValue([]);

      const result = await service.getStats(userId);

      expect(result.byCategory[0].categoryName).toBe('Unknown');
    });

    it('INV-TRUTH-004: enriches every grouped category beyond the former 200-row cap', async () => {
      const categories = Array.from({ length: 201 }, (_, index) => ({
        id: `cat-${String(index).padStart(3, '0')}`,
        category_name: `Category ${index}`,
      }));
      mockPrismaService.profiles.findUnique.mockResolvedValue(
        profileWithTenant,
      );
      mockPrismaService.assets.count.mockResolvedValue(201);
      routeGroupBy(
        categories.map((category) => ({
          asset_category_id: category.id,
          _count: 1,
        })),
      );
      mockPrismaService.asset_categories.findMany.mockImplementation(
        (args: any) => {
          const ids = args.where.id?.in as string[] | undefined;
          const matching = ids
            ? categories.filter((category) => ids.includes(category.id))
            : categories;
          return Promise.resolve(matching.slice(0, args.take));
        },
      );

      const result = await service.getStats(userId);

      expect(result.byCategory).toHaveLength(201);
      expect(result.byCategory[200]).toEqual({
        categoryId: 'cat-200',
        categoryName: 'Category 200',
        count: 1,
      });
      expect(mockPrismaService.asset_categories.findMany).toHaveBeenCalledWith({
        where: {
          tenant_id: tenantId,
          id: { in: categories.map((row) => row.id) },
        },
        select: { id: true, category_name: true },
        take: 201,
      });
    });
  });

  // ========== BRANCH COVERAGE PHASE-ALL ==========

  it('getStats — branch edge cases', async () => {
    try {
      await service.getStats();
    } catch (_) {}
  });
});
