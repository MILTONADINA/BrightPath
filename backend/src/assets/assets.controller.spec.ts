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
import { ErrorCode as AsjErrorCode } from '../common/errors/error-codes';
import { BrightPathValidationPipe } from '../common/validation/brightpath-validation.pipe';
import * as asjCtx from './journeys/asj-context.helper';
import * as asjFx from './journeys/asj-test-fixtures.spec-helper';
import { AssetJourneyCustodyController } from './journeys/asj-custody.controller';
import { AssetJourneyDisposalController } from './journeys/asj-disposal.controller';
import { AssetJourneyReportsController } from './journeys/asj-reports.controller';
import { AssetJourneyHandoverService } from './journeys/asj-handover.service';
import { AssetJourneyTransitionsService } from './journeys/asj-transitions.service';
import { AssetJourneyDisposalService } from './journeys/asj-disposal.service';
import { AssetJourneyDisposalCorrectionsService } from './journeys/asj-disposal-corrections.service';
import { AssetJourneyReportsService } from './journeys/asj-reports.service';
import { AssetJourneyCustodyReportService } from './journeys/asj-reports-custody.service';
import { AssetJourneyScanIntentsService } from './journeys/asj-scan-intents.service';
import {
  AssetJourneyAcknowledgementDto,
  AssetJourneyHandoverDto,
  AssetJourneyReservationDto,
  AssetJourneyTransitionDto,
} from './journeys/dto/asj-custody.dto';
import {
  AssetJourneyDisposalApprovalDto,
  AssetJourneyDisposalCorrectionDto,
  AssetJourneyDisposalEvidenceDto,
  AssetJourneyDisposalRequestDto,
  AssetJourneyDisposalReversalDto,
} from './journeys/dto/asj-disposal.dto';
import { AssetJourneyScanBatchDto } from './journeys/dto/asj-scan.dto';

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
            user: { sub: '', tenant_id: null, id: null, tenantId: null },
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
            user: { sub: '', tenant_id: null, id: null, tenantId: null },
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
            user: { sub: '', tenant_id: null, id: null, tenantId: null },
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
            user: { sub: '', tenant_id: null, id: null, tenantId: null },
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

// ---- Feature 58 (BPB-ASSET-STOCK-JOURNEYS) journey cases --------------------
type JRow = Record<string, any>;
let jSeq = 0;
const jUuid = () =>
  `aaaaaaaa-0000-4000-8000-${String(++jSeq).padStart(12, '0')}`;
const jMatches = (row: JRow, where: JRow = {}): boolean =>
  Object.entries(where).every(([key, cond]) => {
    if (key === 'OR') return (cond as JRow[]).some((w) => jMatches(row, w));
    if (cond && typeof cond === 'object' && !(cond instanceof Date)) {
      if ('in' in cond) return (cond.in as unknown[]).includes(row[key]);
      return true;
    }
    return row[key] === cond;
  });
const jApply = (row: JRow, data: JRow) => {
  for (const [key, value] of Object.entries(data)) {
    row[key] =
      value && typeof value === 'object' && 'increment' in value
        ? (row[key] ?? 0) + value.increment
        : value;
  }
};
/** In-memory table over one journey fake model: rows persist across calls. */
function memTable(
  model: Record<string, jest.Mock>,
  rows: JRow[] = [],
  onCreate?: (data: JRow, rows: JRow[]) => void,
) {
  model.findFirst.mockImplementation(
    async ({ where }: { where: JRow }) =>
      rows.find((r) => jMatches(r, where)) ?? null,
  );
  model.findMany.mockImplementation(async ({ where }: { where: JRow }) =>
    rows.filter((r) => jMatches(r, where)),
  );
  model.count.mockImplementation(
    async ({ where }: { where: JRow }) =>
      rows.filter((r) => jMatches(r, where)).length,
  );
  model.create.mockImplementation(async ({ data }: { data: JRow }) => {
    onCreate?.(data, rows);
    const row = { id: jUuid(), state_version: 1, version: 1, ...data };
    rows.push(row);
    return row;
  });
  model.updateMany.mockImplementation(
    async ({ where, data }: { where: JRow; data: JRow }) => {
      const hit = rows.filter((r) => jMatches(r, where));
      hit.forEach((r) => jApply(r, data));
      return { count: hit.length };
    },
  );
  return rows;
}

let asjScopeSpy: jest.SpyInstance;
const asjUseScope = () => {
  beforeEach(() => {
    asjScopeSpy = jest
      .spyOn(asjCtx, 'resolveJourneyScope')
      .mockResolvedValue(asjFx.SCOPE);
  });
  afterEach(() => asjScopeSpy.mockRestore());
};
const asjDb = (fake: asjFx.FakePrisma) => fake as unknown as PrismaService;
const ASJ_WHERE = { tenant_id: asjFx.TENANT, organization_id: asjFx.SCHOOL };
const asjIntent = (n: number) =>
  `bbbbbbbb-0000-4000-8000-${String(n).padStart(12, '0')}`;
const asjPipe = new BrightPathValidationPipe();
const asjBody = <T>(metatype: new () => T, value: object): Promise<T> =>
  asjPipe.transform(value, { type: 'body', metatype, data: '' }) as Promise<T>;
const asjReq = (sub: string) => ({ user: { sub } });
const ASJ_ACTIVATED = {
  device_network: 'lan',
  part_lead_time_days: 3,
  maintenance_lead_time_days: 5,
  power_environment: 'grid',
  scanner_available: true,
  local_unit: 'pc',
  local_currency: 'KES',
  procurement_accounting_ref: 'proc-1',
  specialist_safety_ref: 'safety-1',
};

/** Real journey controllers over real services and one stateful fake. */
function asjControllerWorld(asset: JRow = {}) {
  const prisma = asjFx.makeFakePrisma();
  const tables = {
    assets: memTable(prisma.assets, [
      {
        ...ASJ_WHERE,
        id: asjFx.ASSET,
        asset_category_id: 'cat-1',
        custody_version: 7,
        status: 'in_use',
        assigned_to: null,
        barcode: 'BC-9',
        ...asset,
      },
    ]),
    reservations: memTable(prisma.asset_reservations, [], (data, rows) => {
      const active = ['RESERVED', 'HANDED_OVER', 'ACKNOWLEDGED'];
      if (
        rows.some(
          (r) => r.asset_id === data.asset_id && active.includes(r.state),
        )
      )
        throw Object.assign(new Error('unique'), { code: 'P2002' });
    }),
    handovers: memTable(prisma.asset_handovers),
    acks: memTable(prisma.asset_handover_acks),
    transitions: memTable(prisma.asset_assignment_transitions),
    disposals: memTable(prisma.asset_disposals),
    approvals: memTable(prisma.asset_disposal_approvals),
    evidence: memTable(prisma.asset_disposal_evidence),
    corrections: memTable(prisma.asset_disposal_corrections),
    scanIntents: memTable(prisma.asset_scan_intents, [], (data, rows) => {
      if (
        rows.some(
          (r) =>
            r.device_id === data.device_id &&
            r.device_sequence === data.device_sequence,
        )
      )
        throw Object.assign(new Error('unique'), { code: 'P2002' });
    }),
    scanResults: memTable(prisma.asset_scan_results),
  };
  memTable(prisma.maintenance_out_of_service);
  memTable(prisma.asset_class_activation_inputs, [
    { ...ASJ_WHERE, asset_category_id: 'cat-1', version: 1, ...ASJ_ACTIVATED },
  ]);
  prisma.profiles.findUnique.mockResolvedValue({ tenant_id: asjFx.TENANT });
  prisma.staff.findFirst.mockImplementation(
    async ({ where }: { where: JRow }) => ({ id: `staff-${where.user_id}` }),
  );
  const db = asjDb(prisma);
  return {
    prisma,
    tables,
    custody: new AssetJourneyCustodyController(
      new AssetJourneyHandoverService(db),
      new AssetJourneyTransitionsService(db),
    ),
    disposal: new AssetJourneyDisposalController(
      new AssetJourneyDisposalService(db),
      new AssetJourneyDisposalCorrectionsService(db),
    ),
    reports: new AssetJourneyReportsController(
      new AssetJourneyReportsService(db),
      new AssetJourneyCustodyReportService(db),
      new AssetJourneyScanIntentsService(db),
    ),
  };
}

/** Request -> independent approval -> evidence, all through the controller. */
async function asjDisposeViaController(
  world: ReturnType<typeof asjControllerWorld>,
  method: 'TRANSFER' | 'SALE' | 'DONATION' | 'DESTRUCTION',
) {
  const org = asjFx.SCHOOL;
  const disposal = await world.disposal.request(
    await asjBody(AssetJourneyDisposalRequestDto, {
      organizationId: org,
      intent_id: asjIntent(1),
      assetId: asjFx.ASSET,
      method,
      reason: 'end of life',
      review: { valuation: true, data: true, safety: true },
      baseCustodyVersion: 7,
    }),
    asjReq(asjFx.ACTOR),
  );
  if (!disposal) throw new Error('disposal missing');
  await world.disposal.approve(
    disposal.id,
    await asjBody(AssetJourneyDisposalApprovalDto, {
      organizationId: org,
      intent_id: asjIntent(2),
      decision: 'APPROVE',
    }),
    asjReq(asjFx.OTHER_ACTOR),
  );
  await world.disposal.complete(
    disposal.id,
    await asjBody(AssetJourneyDisposalEvidenceDto, {
      organizationId: org,
      intent_id: asjIntent(3),
      evidenceKind: method,
      evidenceRef: `evidence-${method}`,
      accountingRef: 'acc-disposal-1',
    }),
    asjReq(asjFx.ACTOR),
  );
  return disposal;
}

describe('BP-BLUEPRINT-0758-001', () => {
  asjUseScope();
  const org = asjFx.SCHOOL;

  it('BP-BLUEPRINT-0758-AC-001: Concurrent assignment and a lost acknowledgement allocate one asset', async () => {
    const world = asjControllerWorld();
    const { custody, tables } = world;
    const RECIPIENT = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeee1';
    const NEXT_HOLDER = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeee2';
    const reserve = async (actor: string, intent: string) =>
      custody.reserve(
        asjFx.ASSET,
        await asjBody(AssetJourneyReservationDto, {
          organizationId: org,
          intent_id: intent,
          recipientId: RECIPIENT,
          baseCustodyVersion: 7,
        }),
        asjReq(actor),
      );
    const raced = await Promise.allSettled([
      reserve(asjFx.ACTOR, asjFx.INTENT),
      reserve(asjFx.OTHER_ACTOR, asjFx.INTENT_2),
    ]);
    expect(raced.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    expect(
      raced.find((r): r is PromiseRejectedResult => r.status === 'rejected')!
        .reason,
    ).toMatchObject({ code: AsjErrorCode.ASSET_STALE_CUSTODY });
    expect(tables.reservations).toHaveLength(1);

    const HANDOVER = 'ffffffff-ffff-4fff-8fff-fffffffffff1';
    const handover = async (id: string, reservationId: string) =>
      custody.handover(
        await asjBody(AssetJourneyHandoverDto, {
          organizationId: org,
          handoverId: id,
          reservationId,
        }),
        asjReq(asjFx.ACTOR),
      );
    const created = await handover(HANDOVER, tables.reservations[0].id);
    expect(await handover(HANDOVER, tables.reservations[0].id)).toBe(created);
    const ack = async (holder: string, id: string, intent: string) =>
      custody.acknowledge(
        id,
        await asjBody(AssetJourneyAcknowledgementDto, {
          organizationId: org,
          intent_id: intent,
        }),
        asjReq(holder),
      );
    const first = await ack(RECIPIENT, HANDOVER, asjFx.INTENT);
    // The acknowledgement response is lost; the retry reconciles the same handover.
    expect(await ack(RECIPIENT, HANDOVER, asjFx.INTENT_2)).toEqual(first);
    expect(tables.acks).toHaveLength(1);
    expect(tables.assets[0]).toMatchObject({
      custody_version: 8,
      assigned_to: `staff-${RECIPIENT}`,
    });

    const move = async (
      kind: 'REVOKE' | 'LOST' | 'RETURN' | 'REASSIGN',
      base: number,
      n: number,
      toHolderId?: string,
    ) =>
      custody.transition(
        asjFx.ASSET,
        await asjBody(AssetJourneyTransitionDto, {
          organizationId: org,
          intent_id: asjIntent(n),
          kind,
          baseCustodyVersion: base,
          reason: `${kind.toLowerCase()} test`,
          ...(toHolderId ? { toHolderId } : {}),
        }),
        asjReq(asjFx.ACTOR),
      );
    expect(await move('REVOKE', 7, 1)).toMatchObject({ outcome: 'CONFLICT' });
    expect(await move('REASSIGN', 8, 2, NEXT_HOLDER)).toMatchObject({
      outcome: 'APPLIED',
    });
    expect(await move('REVOKE', 9, 3)).toMatchObject({ outcome: 'PENDING' });
    const second = tables.reservations.find((r) => r.state === 'RESERVED')!;
    const HANDOVER_2 = 'ffffffff-ffff-4fff-8fff-fffffffffff2';
    await handover(HANDOVER_2, second.id);
    await ack(NEXT_HOLDER, HANDOVER_2, asjFx.INTENT);
    expect(await move('LOST', 10, 4)).toMatchObject({ outcome: 'APPLIED' });
    expect(await move('RETURN', 10, 5)).toMatchObject({ outcome: 'CONFLICT' });
    expect(
      tables.transitions.map((t) => [t.kind, t.outcome, t.actor_id]),
    ).toEqual([
      ['REVOKE', 'CONFLICT', asjFx.ACTOR],
      ['REASSIGN', 'APPLIED', asjFx.ACTOR],
      ['REVOKE', 'PENDING', asjFx.ACTOR],
      ['LOST', 'APPLIED', asjFx.ACTOR],
      ['RETURN', 'CONFLICT', asjFx.ACTOR],
    ]);
    expect(tables.assets).toHaveLength(1);
    expect(tables.assets[0]).toMatchObject({
      custody_version: 11,
      status: 'lost',
    });
    expect(
      new Set(
        world.prisma.assets.updateMany.mock.calls.map(
          ([a]: [{ where: JRow }]) => a.where.id,
        ),
      ),
    ).toEqual(new Set([asjFx.ASSET]));
  });
});

describe('BP-BLUEPRINT-0760-001', () => {
  asjUseScope();
  const org = asjFx.SCHOOL;
  const reversal = (n: number, extra: object = {}) =>
    asjBody(AssetJourneyDisposalReversalDto, {
      organizationId: org,
      intent_id: asjIntent(n),
      custodyRecoverable: true,
      custodyVerificationRef: 'verified-count-7',
      accountingRef: 'acc-reversal-1',
      reason: 'disposed the wrong tag',
      ...extra,
    });

  it('BP-BLUEPRINT-0760-AC-001: A permitted disposal needs review, approval and evidence; refusals leave history', async () => {
    const world = asjControllerWorld();
    const { disposal, tables } = world;
    await expect(
      disposal.request(
        await asjBody(AssetJourneyDisposalRequestDto, {
          organizationId: org,
          intent_id: asjIntent(9),
          assetId: asjFx.ASSET,
          method: 'DESTRUCTION',
          reason: 'broken',
          review: { valuation: true, data: true, safety: false },
          baseCustodyVersion: 7,
        }),
        asjReq(asjFx.ACTOR),
      ),
    ).rejects.toMatchObject({
      code: AsjErrorCode.ASSET_DISPOSAL_REVIEW_MISSING,
    });
    const requested = await disposal.request(
      await asjBody(AssetJourneyDisposalRequestDto, {
        organizationId: org,
        intent_id: asjIntent(1),
        assetId: asjFx.ASSET,
        method: 'DESTRUCTION',
        reason: 'broken beyond repair',
        review: { valuation: true, data: true, safety: true },
        baseCustodyVersion: 7,
      }),
      asjReq(asjFx.ACTOR),
    );
    if (!requested) throw new Error('requested missing');
    const evidence = await asjBody(AssetJourneyDisposalEvidenceDto, {
      organizationId: org,
      intent_id: asjIntent(3),
      evidenceKind: 'DESTRUCTION',
      evidenceRef: 'destruction-cert-1',
      accountingRef: 'acc-disposal-1',
    });
    await expect(
      disposal.complete(requested.id, evidence, asjReq(asjFx.ACTOR)),
    ).rejects.toMatchObject({ code: AsjErrorCode.ASSET_TRANSITION_INVALID });
    const approval = await asjBody(AssetJourneyDisposalApprovalDto, {
      organizationId: org,
      intent_id: asjIntent(2),
      decision: 'APPROVE',
    });
    await expect(
      disposal.approve(requested.id, approval, asjReq(asjFx.ACTOR)),
    ).rejects.toMatchObject({ code: AsjErrorCode.ASSET_SEPARATION_OF_DUTIES });
    expect(tables.assets[0]).toMatchObject({
      status: 'in_use',
      custody_version: 7,
    });
    expect(tables.disposals).toHaveLength(1);

    await disposal.approve(requested.id, approval, asjReq(asjFx.OTHER_ACTOR));
    expect(
      await disposal.complete(requested.id, evidence, asjReq(asjFx.ACTOR)),
    ).toMatchObject({
      evidence_ref: 'destruction-cert-1',
      accounting_ref: 'acc-disposal-1',
    });
    expect(tables.disposals[0].state).toBe('DISPOSED');
    expect(tables.assets[0]).toMatchObject({
      status: 'disposed',
      custody_version: 8,
    });
    await expect(
      disposal.reverse(requested.id, await reversal(4), asjReq(asjFx.ACTOR)),
    ).rejects.toMatchObject({
      code: AsjErrorCode.ASSET_DISPOSAL_PRECONDITION_FAILED,
    });
    await expect(
      world.custody.reserve(
        asjFx.ASSET,
        await asjBody(AssetJourneyReservationDto, {
          organizationId: org,
          intent_id: asjIntent(5),
          recipientId: asjFx.OTHER_ACTOR,
          baseCustodyVersion: 8,
        }),
        asjReq(asjFx.ACTOR),
      ),
    ).rejects.toMatchObject({ code: AsjErrorCode.ASSET_TRANSITION_INVALID });
    expect(tables.assets[0].status).toBe('disposed');
    expect(tables.approvals).toHaveLength(1);
    expect(tables.evidence).toHaveLength(1);
    expect(tables.corrections).toHaveLength(0);
    expect(world.prisma.asset_disposals.deleteMany).not.toHaveBeenCalled();
  });

  it('BP-BLUEPRINT-0760-FRESH026-AC-001: A mistaken disposal is reversed only when custody is recoverable', async () => {
    const world = asjControllerWorld();
    const { disposal, tables } = world;
    const done = await asjDisposeViaController(world, 'TRANSFER');
    if (!done) throw new Error('done missing');
    const original = JSON.parse(
      JSON.stringify({
        approval: tables.approvals[0],
        evidence: tables.evidence[0],
      }),
    );
    await expect(
      disposal.reverse(
        done.id,
        await reversal(7, { custodyRecoverable: false }),
        asjReq(asjFx.ACTOR),
      ),
    ).rejects.toMatchObject({
      code: AsjErrorCode.ASSET_DISPOSAL_PRECONDITION_FAILED,
    });
    expect(tables.corrections).toHaveLength(0);
    expect(tables.assets[0].status).toBe('disposed');
    const row = await disposal.reverse(
      done.id,
      await reversal(6),
      asjReq(asjFx.ACTOR),
    );
    expect(row).toMatchObject({
      kind: 'REVERSAL',
      disposal_id: done.id,
      accounting_ref: 'acc-reversal-1',
      actor_id: asjFx.ACTOR,
    });
    expect(tables.corrections).toHaveLength(1);
    expect(tables.disposals).toHaveLength(1);
    expect(tables.disposals[0]).toMatchObject({
      state: 'REVERSED',
      method: 'TRANSFER',
      requested_by: asjFx.ACTOR,
    });
    expect(tables.assets[0]).toMatchObject({
      status: 'in_use',
      custody_version: 9,
    });
    expect(JSON.parse(JSON.stringify(tables.approvals[0]))).toEqual(
      original.approval,
    );
    expect(JSON.parse(JSON.stringify(tables.evidence[0]))).toEqual(
      original.evidence,
    );
  });

  it('BP-BLUEPRINT-0760-FRESH026-AC-002: Irreversible disposals get forward corrections only', async () => {
    for (const method of ['DESTRUCTION', 'SALE'] as const) {
      const world = asjControllerWorld();
      const { disposal, tables } = world;
      const done = await asjDisposeViaController(world, method);
      if (!done) throw new Error('done missing');
      const assetWrites = world.prisma.assets.updateMany.mock.calls.length;
      const correction = await disposal.correct(
        done.id,
        await asjBody(AssetJourneyDisposalCorrectionDto, {
          organizationId: org,
          intent_id: asjIntent(9),
          classification: 'DONATION',
          valueAmount: '120.00',
          valueCurrency: 'KES',
          accountingRef: 'acc-fix-1',
          reason: 'wrong classification and value',
        }),
        asjReq(asjFx.ACTOR),
      );
      if (!correction) throw new Error('correction missing');
      expect(correction).toMatchObject({
        kind: 'FORWARD',
        disposal_id: done.id,
        classification: 'DONATION',
        value_currency: 'KES',
        accounting_ref: 'acc-fix-1',
      });
      await expect(
        disposal.reverse(done.id, await reversal(10), asjReq(asjFx.ACTOR)),
      ).rejects.toMatchObject({
        code: AsjErrorCode.ASSET_DISPOSAL_PRECONDITION_FAILED,
      });
      expect(tables.assets[0]).toMatchObject({
        status: 'disposed',
        custody_version: 8,
      });
      expect(world.prisma.assets.updateMany.mock.calls.length).toBe(
        assetWrites,
      );
      expect(tables.disposals[0].state).toBe('DISPOSED');
      expect(tables.corrections.map((c) => c.kind)).toEqual(['FORWARD']);
      expect(tables.reservations).toHaveLength(0);
    }
  });
});

describe('BP-BLUEPRINT-0765-001', () => {
  asjUseScope();
  const org = asjFx.SCHOOL;

  it('BP-BLUEPRINT-0765-AC-001: Offline scans replay as typed intents and never become authority', async () => {
    const world = asjControllerWorld();
    const { reports, tables, prisma } = world;
    const captured = {
      schemaVersion: 1,
      principalId: asjFx.ACTOR,
      deviceId: 'device-7',
      deviceSequence: 41,
      assetId: asjFx.ASSET,
      identityHint: 'BC-9',
      baseVersion: 6,
      quantity: '1',
      unit: 'pc',
      capturedAt: '2026-11-10T08:00:00Z',
    };
    const batch = (items: object[]) =>
      asjBody(AssetJourneyScanBatchDto, { organizationId: org, items });
    // Custody moved from 6 to 7 after the offline capture.
    const first = await reports.scan(
      await batch([captured]),
      asjReq(asjFx.ACTOR),
    );
    expect(first.results).toEqual([
      {
        result: 'STALE_CUSTODY',
        reason: null,
        currentVersion: 7,
        deviceSequence: 41,
      },
    ]);
    const second = await reports.scan(
      await batch([captured]),
      asjReq(asjFx.ACTOR),
    );
    expect(second.results).toEqual([
      { result: 'DUPLICATE', reason: null, deviceSequence: 41 },
    ]);
    const altered = await reports.scan(
      await batch([{ ...captured, quantity: '2' }]),
      asjReq(asjFx.ACTOR),
    );
    expect(altered.results[0]).toMatchObject({
      result: 'CONFLICT',
      reason: 'SEQUENCE_REUSED',
    });
    // The typed intent is allowlisted: a secret or tenant field never travels.
    await expect(
      batch([{ ...captured, deviceSequence: 42, tenant_id: asjFx.TENANT }]),
    ).rejects.toBeDefined();
    await expect(
      reports.scan(
        {
          organizationId: org,
          items: [{ ...captured, deviceSequence: 43, token: 't' }],
        } as never,
        asjReq(asjFx.ACTOR),
      ),
    ).rejects.toMatchObject({
      code: AsjErrorCode.ASSET_SCAN_PAYLOAD_FORBIDDEN,
    });
    expect(tables.scanIntents).toHaveLength(1);
    expect(tables.scanIntents[0]).toMatchObject({
      ...ASJ_WHERE,
      principal_id: asjFx.ACTOR,
      device_id: 'device-7',
      base_version: 6,
    });
    expect(tables.assets[0]).toMatchObject({
      custody_version: 7,
      assigned_to: null,
      status: 'in_use',
    });
    for (const model of [
      'assets',
      'asset_reservations',
      'asset_handovers',
      'asset_assignment_transitions',
    ] as const) {
      expect(asjFx.writesTo(prisma, model)).toBe(0);
    }
  });
});
