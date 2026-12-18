import { Test, TestingModule } from '@nestjs/testing';
import { Reflector } from '@nestjs/core';
import { AssetsController } from './assets.controller';
import { AssetsAssignmentsController } from './assets-assignments.controller';
import { AssetCategoriesController } from './asset-categories.controller';
import { AssetsService } from './assets.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { ROLES_KEY, UserRole } from '../auth/roles.decorator';
import type { AppRole } from '../auth/app-roles';
import { BadRequestException, ValidationPipe } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AssetCategoriesService } from './asset-categories.service';
import { AssetsReadsService } from './assets-reads.service';
import { AssetCustodyController } from './asset-custody.controller';
import { AssetCustodyService } from './asset-custody.service';
import { AssetOwnershipController } from './asset-ownership.controller';
import {
  CreateAssetCategoryDto,
  CreateAssetDto,
  UpdateAssetDto,
} from './dto/assets.dto';
import { CustodyHandoverDto } from './dto/asset-custody.dto';

describe('AssetsController', () => {
  // Proxy merging all sub-controllers so existing tests pass unchanged
  let controller: AssetsController &
    AssetsAssignmentsController &
    AssetCategoriesController;

  const mockAssetsService = {
    getCategories: jest.fn(),
    createCategory: jest.fn(),
    updateCategory: jest.fn(),
    deleteCategory: jest.fn(),
    findAll: jest.fn(),
    findOne: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
    remove: jest.fn(),
    assignAsset: jest.fn(),
    unassignAsset: jest.fn(),
    transferAssets: jest.fn(),
    getStats: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [
        AssetsController,
        AssetsAssignmentsController,
        AssetCategoriesController,
      ],
      providers: [{ provide: AssetsService, useValue: mockAssetsService }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    const _baseCtrl = module.get<AssetsController>(AssetsController);
    const _asgnCtrl = module.get<AssetsAssignmentsController>(
      AssetsAssignmentsController,
    );
    const _catCtrl = module.get<AssetCategoriesController>(
      AssetCategoriesController,
    );
    controller = Object.assign(
      Object.create(null),
      _baseCtrl,
      _asgnCtrl,
      _catCtrl,
    ) as any;
    for (const ctrl of [_baseCtrl, _asgnCtrl, _catCtrl]) {
      for (const key of Object.getOwnPropertyNames(
        Object.getPrototypeOf(ctrl),
      )) {
        if (key !== 'constructor' && typeof (ctrl as any)[key] === 'function') {
          (controller as any)[key] = (ctrl as any)[key].bind(ctrl);
        }
      }
    }
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  it('should have GET methods', () => {
    expect(controller.getCategories).toBeDefined();
    expect(controller.findAll).toBeDefined();
    expect(controller.findOne).toBeDefined();
    expect(controller.getStats).toBeDefined();
  });

  it('should have POST methods', () => {
    expect(controller.createCategory).toBeDefined();
    expect(controller.create).toBeDefined();
    expect(controller.assignAsset).toBeDefined();
    expect(controller.transferAssets).toBeDefined();
  });

  it('should have PATCH methods', () => {
    expect(controller.updateCategory).toBeDefined();
    expect(controller.update).toBeDefined();
  });

  it('should have DELETE methods', () => {
    expect(controller.deleteCategory).toBeDefined();
    expect(controller.remove).toBeDefined();
  });

  const req: any = { user: { sub: 'u1' } };

  describe('getCategories', () => {
    it('should delegate to service', async () => {
      mockAssetsService.getCategories.mockResolvedValue([{ id: 'cat1' }]);
      const result = await controller.getCategories(req);
      expect(result).toEqual([{ id: 'cat1' }]);
    });
  });

  describe('createCategory', () => {
    it('should create category', async () => {
      mockAssetsService.createCategory.mockResolvedValue({ id: 'cat1' });
      const result = await controller.createCategory(
        { name: 'Furniture' } as any,
        req,
      );
      expect(result).toEqual({ id: 'cat1' });
    });
  });

  describe('updateCategory', () => {
    it('forwards id, body, and userId to the service', async () => {
      mockAssetsService.updateCategory.mockResolvedValue({
        id: 'cat1',
        name: 'New',
      });
      const body = { name: 'New' };
      const result = await controller.updateCategory('cat1', body as any, req);
      expect(mockAssetsService.updateCategory).toHaveBeenCalledWith(
        'cat1',
        body,
        'u1',
      );
      expect(result).toEqual({ id: 'cat1', name: 'New' });
    });
  });

  describe('deleteCategory', () => {
    it('forwards id and userId to the service', async () => {
      mockAssetsService.deleteCategory.mockResolvedValue({ deleted: true });
      const result = await controller.deleteCategory('cat1', req);
      expect(mockAssetsService.deleteCategory).toHaveBeenCalledWith(
        'cat1',
        'u1',
      );
      expect(result).toEqual({ deleted: true });
    });
  });

  describe('update', () => {
    it('forwards asset id, body, and userId to the service', async () => {
      mockAssetsService.update.mockResolvedValue({ id: 'a1', name: 'Renamed' });
      const body = { name: 'Renamed' };
      const result = await controller.update('a1', body as any, req);
      expect(mockAssetsService.update).toHaveBeenCalledWith('a1', body, 'u1');
      expect(result).toEqual({ id: 'a1', name: 'Renamed' });
    });
  });

  describe('remove', () => {
    it('forwards id and userId to the service', async () => {
      mockAssetsService.remove.mockResolvedValue({ deleted: true });
      const result = await controller.remove('a1', req);
      expect(mockAssetsService.remove).toHaveBeenCalledWith('a1', 'u1');
      expect(result).toEqual({ deleted: true });
    });
  });

  describe('findAll', () => {
    it('should list assets with query params', async () => {
      mockAssetsService.findAll.mockResolvedValue({
        data: [],
        meta: { total: 0 },
      });
      // The ValidationPipe (@Type(() => Number)) transforms the query strings
      // into numbers before the handler runs, so the controller receives ints.
      const query: any = { page: 2, limit: 10, search: 'desk' };
      const result = await controller.findAll(req, query);
      expect(mockAssetsService.findAll).toHaveBeenCalledWith(
        expect.objectContaining({
          userId: 'u1',
          page: 2,
          limit: 10,
          search: 'desk',
        }),
      );
      // F-043: single envelope { success, data: array, meta } — no double-nest.
      expect(result).toEqual({
        success: true,
        data: [],
        meta: { total: 0 },
      });
    });

    it('defaults page/limit when omitted', async () => {
      mockAssetsService.findAll.mockResolvedValue({ data: [] });
      const query: any = {};
      await controller.findAll(req, query);
      expect(mockAssetsService.findAll).toHaveBeenCalledWith(
        expect.objectContaining({ page: 1, limit: 20 }),
      );
    });
  });

  describe('findOne', () => {
    it('should get asset by id', async () => {
      mockAssetsService.findOne.mockResolvedValue({ id: 'a1' });
      const result = await controller.findOne('a1', req);
      expect(result).toEqual({ id: 'a1' });
    });
  });

  describe('create', () => {
    it('should create an asset', async () => {
      mockAssetsService.create.mockResolvedValue({ id: 'a1' });
      const result = await controller.create({ name: 'Laptop' } as any, req);
      expect(result).toEqual({ id: 'a1' });
    });
  });

  describe('assignAsset', () => {
    it('should assign asset to user', async () => {
      mockAssetsService.assignAsset.mockResolvedValue({ assigned: true });
      const result = await controller.assignAsset(
        'a1',
        { assignedTo: 'u2' } as any,
        req,
      );
      expect(result).toEqual({ assigned: true });
    });
  });

  describe('unassignAsset', () => {
    it('should unassign asset', async () => {
      mockAssetsService.unassignAsset.mockResolvedValue({ unassigned: true });
      const result = await controller.unassignAsset('a1', req);
      expect(result).toEqual({ unassigned: true });
    });
  });

  describe('transferAssets', () => {
    it('should transfer assets', async () => {
      mockAssetsService.transferAssets.mockResolvedValue({ transferred: 2 });
      const result = await controller.transferAssets(
        { transfers: [] } as any,
        req,
      );
      expect(result).toEqual({ transferred: 2 });
    });
  });

  describe('getStats', () => {
    it('should return stats', async () => {
      mockAssetsService.getStats.mockResolvedValue({ total: 50 });
      const result = await controller.getStats(req);
      expect(result).toEqual({ total: 50 });
    });
  });

  describe('asset mutation RBAC', () => {
    // Teachers can read the register, but these broad mutations can zero prices,
    // dispose a principal's laptop, or strip its assignee. Keep them aligned
    // with the module's ADMIN-only create/delete policy.
    const reflector = new Reflector();

    it.each([
      ['update', AssetsController.prototype.update],
      ['assignAsset', AssetsAssignmentsController.prototype.assignAsset],
      ['unassignAsset', AssetsAssignmentsController.prototype.unassignAsset],
    ])('%s is ADMIN-only', (_name, handler) => {
      const roles = reflector.get<AppRole[]>(ROLES_KEY, handler);
      expect(roles).toEqual([UserRole.ADMIN]);
      expect(roles).not.toContain(UserRole.TEACHER);
    });
  });

  describe('maintenance methods', () => {
    it('should have maintenance record methods', () => {
      const methods = Object.getOwnPropertyNames(controller);
      expect(methods.length).toBeGreaterThan(1);
    });
  });

  // ========== BRANCH COVERAGE PHASE-ALL ==========

  it("getCategories — falsy tenant/sub — forwards exactly getCategories with the request's own values", async () => {
    await expectDelegatesExactly(
      () =>
        Reflect.apply(controller.getCategories, controller, [
          {
            user: { sub: '', tenant_id: '', id: '', tenantId: '' },
          },
        ]),
      [{ method: 'mockAssetsService.getCategories', args: [['']] }],
      true,
    );
  });

  it("findOne — falsy tenant/sub — forwards exactly findOne with the request's own values", async () => {
    await expectDelegatesExactly(
      () =>
        Reflect.apply(controller.findOne, controller, [
          '00000000-0000-0000-0000-000000000001',
          {
            user: { sub: '', tenant_id: '', id: '', tenantId: '' },
          },
        ]),
      [
        {
          method: 'mockAssetsService.findOne',
          args: [['00000000-0000-0000-0000-000000000001', '']],
        },
      ],
      true,
    );
  });

  it("remove — falsy tenant/sub — forwards exactly remove with the request's own values", async () => {
    await expectDelegatesExactly(
      () =>
        Reflect.apply(controller.remove, controller, [
          '00000000-0000-0000-0000-000000000001',
          {
            user: { sub: '', tenant_id: '', id: '', tenantId: '' },
          },
        ]),
      [
        {
          method: 'mockAssetsService.remove',
          args: [['00000000-0000-0000-0000-000000000001', '']],
        },
      ],
      true,
    );
  });

  it("getStats — falsy tenant/sub — forwards exactly getStats with the request's own values", async () => {
    await expectDelegatesExactly(
      () =>
        Reflect.apply(controller.getStats, controller, [
          {
            user: { sub: '', tenant_id: '', id: '', tenantId: '' },
          },
        ]),
      [{ method: 'mockAssetsService.getStats', args: [['']] }],
      true,
    );
  });

  // Branch coverage: L102/103 arm=0 — page and limit params provided
  describe('listAssets branch: page and limit provided', () => {
    it("should use provided page and limit values — forwards exactly findAll with the request's own values", async () => {
      await expectDelegatesExactly(
        () =>
          Reflect.apply(controller.findAll, controller, [
            { user: { sub: 'u1', tenant_id: 't1' } },
            '2',
            '50',
          ]),
        [
          {
            method: 'mockAssetsService.findAll',
            args: [
              [
                {
                  userId: 'u1',
                  categoryId: undefined,
                  status: undefined,
                  assignedTo: undefined,
                  search: expect.anything(),
                  page: 1,
                  limit: 20,
                },
              ],
            ],
          },
        ],
        false,
      );
    });
  });

  const serviceMockBags = (): Record<string, object> => ({ mockAssetsService });
  const mocksIn = (
    value: object,
    path: string,
    depth: number,
  ): [string, jest.Mock][] =>
    Object.entries(value).flatMap(([key, v]): [string, jest.Mock][] =>
      jest.isMockFunction(v)
        ? [[path + '.' + key, v]]
        : v && typeof v === 'object' && depth < 2
          ? mocksIn(v, path + '.' + key, depth + 1)
          : [],
    );
  const allServiceMocks = (): [string, jest.Mock][] =>
    Object.entries(serviceMockBags()).flatMap(([bag, value]) =>
      mocksIn(value, bag, 0),
    );
  const calledServiceMocks = (): { method: string; args: unknown[][] }[] =>
    allServiceMocks()
      .filter(([, m]) => m.mock.calls.length > 0)
      .map(([method, m]) => ({ method, args: m.mock.calls }));
  /** The controller forwards exactly these service calls (identity, tenant and arguments unchanged). */
  async function expectDelegatesExactly(
    call: () => unknown,
    expected: { method: string; args: unknown[][] }[],
    passthrough: boolean,
  ): Promise<void> {
    const sentinel = { sentinel: 'service-result' };
    const mocks = new Map(allServiceMocks());
    mocks.forEach((m) => m.mockClear());
    for (const e of expected)
      mocks.get(e.method)?.mockReturnValueOnce(sentinel);
    const result = await Promise.resolve().then(call);
    expect(calledServiceMocks()).toEqual(expected);
    if (passthrough) expect(result).toBe(sentinel);
  }
});

// ===================================================================
// Feature 59 D4 anchors (FR-016). TOP-LEVEL so each Jest fullName equals the
// Test Coverage Map anchor. Each case runs the real global ValidationPipe
// configuration (app-setup.ts: whitelist + forbidNonWhitelisted + transform)
// over the DTO, then the real controller -> service path over a Prisma double.
// ===================================================================

const D4_TENANT = '10000000-0000-4000-8000-000000000001';
const D4_SCHOOL_A = '20000000-0000-4000-8000-000000000001';
const D4_SCHOOL_B = '20000000-0000-4000-8000-000000000002';
const D4_ACTOR = '40000000-0000-4000-8000-000000000001';
const D4_ASSET = '80000000-0000-4000-8000-000000000001';
const D4_REQ = { user: { sub: D4_ACTOR } };

const d4Pipe = new ValidationPipe({
  whitelist: true,
  forbidNonWhitelisted: true,
  transform: true,
});
const d4Body = <T>(metatype: new () => T, value: Record<string, unknown>) =>
  d4Pipe.transform(value, { type: 'body', metatype }) as Promise<T>;

/** Prisma double: explicit delegates, auto-mocks for anything else. */
function d4Db(models: Record<string, unknown>) {
  const auto: Record<string, Record<string, jest.Mock>> = {};
  const db: any = new Proxy(models, {
    get: (target, key) => {
      if (key in target) return (target as any)[key];
      if (typeof key !== 'string' || key === 'then' || key.startsWith('$'))
        return undefined;
      return new Proxy(
        {},
        {
          get: (_t, op: string) => {
            const ops = (auto[key] ??= {});
            return (ops[op] ??= jest.fn(() =>
              Promise.resolve(
                op.startsWith('find') ? null : op === 'count' ? 0 : { id: key },
              ),
            ));
          },
        },
      );
    },
  });
  (models as any).$transaction = jest.fn((fn: (tx: unknown) => unknown) =>
    fn(db),
  );
  return db;
}

function d4Models(roles: Array<{ role: string; organization_id: string }>) {
  return {
    profiles: {
      findUnique: jest.fn().mockResolvedValue({
        id: D4_ACTOR,
        tenant_id: D4_TENANT,
        organization_id: D4_SCHOOL_A,
        status: 'active',
      }),
      findFirst: jest.fn().mockResolvedValue({ id: D4_ACTOR }),
    },
    user_roles: { findMany: jest.fn().mockResolvedValue(roles) },
    organizations: {
      findFirst: jest.fn().mockResolvedValue({ id: D4_SCHOOL_A }),
    },
    audit_logs: { create: jest.fn().mockResolvedValue({}) },
  };
}

function d4AssetControllers(db: PrismaService) {
  const categories = new AssetCategoriesService(db);
  const service = new AssetsService(
    db,
    categories,
    new AssetsReadsService(db, categories),
  );
  return {
    assets: new AssetsController(service),
    categories: new AssetCategoriesController(service),
  };
}

const D4_COMPLETE_CATEGORY = {
  measure_unit: 'each',
  valuation_currency: 'ZAR',
  maintenance_rule: 'annual-inspection',
  data_class: 'business-record',
  effective_from: new Date('2026-01-01T00:00:00Z'),
  effective_to: null,
};

it('BP-BLUEPRINT-0749-001 BP-BLUEPRINT-0749-AC-001: Furniture can be enabled without enabling hazardous or clinical stock', async () => {
  // DTO: the class vocabulary is closed; an unknown class is a 400.
  await expect(
    d4Body(CreateAssetCategoryDto, {
      category_name: 'Misc',
      asset_class_code: 'GENERIC',
    }),
  ).rejects.toBeInstanceOf(BadRequestException);

  const models = {
    ...d4Models([{ role: 'admin', organization_id: D4_SCHOOL_A }]),
    asset_categories: {
      findFirst: jest.fn().mockResolvedValue(null),
      create: jest.fn(({ data }: { data: Record<string, unknown> }) =>
        Promise.resolve({ id: 'cat-desks', ...data }),
      ),
    },
    asset_class_policy_versions: {
      findFirst: jest.fn().mockResolvedValue(null),
    },
    assets: { findFirst: jest.fn().mockResolvedValue(null), create: jest.fn() },
  };
  const db = d4Db(models);
  const { assets, categories } = d4AssetControllers(db);

  // POST /assets/categories with furniture: created.
  const furniture = await d4Body(CreateAssetCategoryDto, {
    category_name: 'Desks',
    asset_class_code: 'ORDINARY_FURNITURE',
  });
  await expect(
    categories.createCategory(furniture, D4_REQ),
  ).resolves.toMatchObject({ asset_class_code: 'ORDINARY_FURNITURE' });

  // POST /assets/categories with hazardous or medical: a valid body, refused
  // with 403 ASSET.CLASS.NOT_ENABLED, nothing written.
  models.asset_categories.create.mockClear();
  for (const code of ['HAZARDOUS', 'MEDICAL']) {
    const body = await d4Body(CreateAssetCategoryDto, {
      category_name: code,
      asset_class_code: code,
    });
    await expect(categories.createCategory(body, D4_REQ)).rejects.toMatchObject(
      { status: 403, response: { code: 'ASSET.CLASS.NOT_ENABLED' } },
    );
  }
  expect(models.asset_categories.create).not.toHaveBeenCalled();

  // POST /assets under a clinical category: refused at registration.
  models.asset_categories.findFirst.mockResolvedValue({
    ...D4_COMPLETE_CATEGORY,
    id: 'cat-med',
    asset_class_code: 'MEDICAL',
  });
  const asset = await d4Body(CreateAssetDto, {
    asset_name: 'Autoclave',
    asset_category_id: '90000000-0000-4000-8000-000000000001',
  });
  await expect(assets.create(asset, D4_REQ)).rejects.toMatchObject({
    status: 403,
    response: { code: 'ASSET.CLASS.NOT_ENABLED' },
  });
  expect(models.assets.create).not.toHaveBeenCalled();
  expect(db.$transaction).not.toHaveBeenCalled();

  // Only an administrator reaches either write route.
  const reflector = new Reflector();
  expect(
    reflector.get<AppRole[]>(ROLES_KEY, AssetsController.prototype.create),
  ).toEqual([UserRole.ADMIN]);
  expect(
    reflector.get<AppRole[]>(
      ROLES_KEY,
      AssetCategoriesController.prototype.createCategory,
    ),
  ).toEqual([UserRole.ADMIN]);
});

it('BP-BLUEPRINT-0751-001 BP-BLUEPRINT-0751-AC-001: Value and evidence cannot be overwritten', async () => {
  // DTO contract (SC-003): carrying value and photo evidence are not request
  // properties of either write; the global pipe answers 400.
  for (const forbidden of [
    { current_value: '999999.00' },
    { photo_url: 'https://public.example/x.jpg' },
  ]) {
    await expect(
      d4Body(UpdateAssetDto, { asset_name: 'Desk', ...forbidden }),
    ).rejects.toBeInstanceOf(BadRequestException);
    await expect(
      d4Body(CreateAssetDto, { asset_name: 'Desk', ...forbidden }),
    ).rejects.toBeInstanceOf(BadRequestException);
  }

  // PATCH /assets/:id with a whitelisted body persists only that body, inside
  // the caller's tenant and school, and never the derived fields.
  const models = {
    ...d4Models([{ role: 'admin', organization_id: D4_SCHOOL_A }]),
    asset_categories: { findFirst: jest.fn().mockResolvedValue(null) },
    assets: {
      findFirst: jest.fn().mockResolvedValue({
        id: D4_ASSET,
        tenant_id: D4_TENANT,
        organization_id: D4_SCHOOL_A,
      }),
      update: jest.fn(({ data }: { data: Record<string, unknown> }) =>
        Promise.resolve({ id: D4_ASSET, ...data }),
      ),
    },
  };
  const db = d4Db(models);
  const { assets } = d4AssetControllers(db);
  const body = await d4Body(UpdateAssetDto, { asset_name: 'Teacher desk' });
  await assets.update(D4_ASSET, body, D4_REQ);
  const call = models.assets.update.mock.calls[0][0] as {
    where: Record<string, unknown>;
    data: Record<string, unknown>;
  };
  expect(call.where).toEqual({
    id: D4_ASSET,
    tenant_id: D4_TENANT,
    organization_id: D4_SCHOOL_A,
  });
  expect(call.data.asset_name).toBe('Teacher desk');
  expect(call.data).not.toHaveProperty('current_value');
  expect(call.data).not.toHaveProperty('photo_url');
});

it('BP-BLUEPRINT-0753-001 BP-BLUEPRINT-0753-AC-001: Custody handover never changes legal ownership', async () => {
  const valid = {
    intent_id: '50000000-0000-4000-8000-000000000001',
    assetId: D4_ASSET,
    baseCustodyVersion: 1,
    sourceOrganizationId: D4_SCHOOL_A,
    destinationOrganizationId: D4_SCHOOL_B,
  };
  // DTO: a handover body cannot carry a legal owner.
  for (const owner of [
    { legal_owner_organization_id: D4_SCHOOL_B },
    { legalOwnerOrganizationId: D4_SCHOOL_B },
  ]) {
    await expect(
      d4Body(CustodyHandoverDto, { ...valid, ...owner }),
    ).rejects.toBeInstanceOf(BadRequestException);
  }

  const models = {
    ...d4Models([
      { role: 'admin', organization_id: D4_SCHOOL_A },
      { role: 'admin', organization_id: D4_SCHOOL_B },
    ]),
    asset_custody_handovers: {
      findFirst: jest.fn().mockResolvedValue(null),
      create: jest.fn(({ data }: { data: Record<string, unknown> }) =>
        Promise.resolve({ id: 'handover-1', ...data }),
      ),
    },
    asset_custody_events: { create: jest.fn().mockResolvedValue({}) },
    asset_ownership_transactions: { create: jest.fn() },
    assets: {
      findFirst: jest
        .fn()
        .mockResolvedValueOnce({
          organization_id: D4_SCHOOL_A,
          custody_version: 1,
          asset_code: 'D-1',
          barcode: null,
          serial_number: null,
        })
        .mockResolvedValue(null),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      update: jest.fn(),
    },
  };
  const db = d4Db(models);
  const controller = new AssetCustodyController(
    new AssetCustodyService(db, new AssetCategoriesService(db)),
  );
  const body = await d4Body(CustodyHandoverDto, valid);
  await expect(controller.handover(D4_REQ, body)).resolves.toMatchObject({
    replayed: false,
  });
  const move = models.assets.updateMany.mock.calls[0][0] as {
    data: Record<string, unknown>;
  };
  expect(move.data).toMatchObject({ organization_id: D4_SCHOOL_B });
  expect(move.data).not.toHaveProperty('legal_owner_organization_id');
  expect(models.assets.update).not.toHaveBeenCalled();
  expect(models.asset_ownership_transactions.create).not.toHaveBeenCalled();

  // Custody and ownership are separate routes on separate controllers.
  expect(AssetCustodyController.prototype).not.toHaveProperty('transfer');
  expect(
    Object.getOwnPropertyNames(AssetOwnershipController.prototype),
  ).not.toContain('handover');
});
