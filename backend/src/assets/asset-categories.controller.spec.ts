import { Test, TestingModule } from '@nestjs/testing';
import { asPrisma } from '../common/testing/in-memory-where';
import { AssetCategoriesController } from './asset-categories.controller';
import { AssetsService } from './assets.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { BadRequestException, ValidationPipe } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ROLES_KEY, UserRole } from '../auth/roles.decorator';
import { PrismaService } from '../prisma/prisma.service';
import { AssetCategoriesService } from './asset-categories.service';
import { AssetsReadsService } from './assets-reads.service';
import { AssetPolicyVersionsController } from './asset-policy-versions.controller';
import { AssetPolicyVersionsService } from './asset-policy-versions.service';
import { AssetCategoryPolicyStatusDto } from './dto/asset-category-policy-status.dto';
import { AssetPolicyVersionDto } from './dto/asset-policy-versions.dto';
import { ErrorCode as AsjErrorCode } from '../common/errors/error-codes';
import { BrightPathValidationPipe } from '../common/validation/brightpath-validation.pipe';
import * as asjCtx from './journeys/asj-context.helper';
import * as asjFx from './journeys/asj-test-fixtures.spec-helper';
import { AssetJourneyAcquisitionController } from './journeys/asj-acquisition.controller';
import { AssetJourneyAcquisitionService } from './journeys/asj-acquisition.service';
import { AssetJourneyAdvisoriesService } from './journeys/asj-advisories.service';
import { AssetJourneyClassActivationService } from './journeys/asj-class-activation.service';
import { AssetJourneyDisposalController } from './journeys/asj-disposal.controller';
import { AssetJourneyDisposalService } from './journeys/asj-disposal.service';
import { AssetJourneyDisposalCorrectionsService } from './journeys/asj-disposal-corrections.service';
import { AssetJourneyReportsController } from './journeys/asj-reports.controller';
import { AssetJourneyReportsService } from './journeys/asj-reports.service';
import { AssetJourneyCustodyReportService } from './journeys/asj-reports-custody.service';
import { AssetJourneyScanIntentsService } from './journeys/asj-scan-intents.service';
import { AssetJourneyClassActivationDto } from './journeys/dto/asj-reports.dto';
import { AssetJourneyDisposalEvidenceDto } from './journeys/dto/asj-disposal.dto';
import { AssetJourneyScanBatchDto } from './journeys/dto/asj-scan.dto';

describe('AssetCategoriesController', () => {
  let controller: AssetCategoriesController;

  const mockAssetsService = {
    getCategories: jest.fn(),
    createCategory: jest.fn(),
    updateCategory: jest.fn(),
    deleteCategory: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [AssetCategoriesController],
      providers: [{ provide: AssetsService, useValue: mockAssetsService }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<AssetCategoriesController>(
      AssetCategoriesController,
    );
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  const req: any = { user: { sub: 'u1' } };

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('getCategories', () => {
    it('forwards userId to the service', async () => {
      mockAssetsService.getCategories.mockResolvedValue([{ id: 'cat1' }]);
      const result = await controller.getCategories(req);
      expect(mockAssetsService.getCategories).toHaveBeenCalledWith('u1');
      expect(result).toEqual([{ id: 'cat1' }]);
    });
  });

  describe('createCategory', () => {
    it('forwards body and userId to the service', async () => {
      mockAssetsService.createCategory.mockResolvedValue({ id: 'cat1' });
      const body = { name: 'Furniture' };
      const result = await controller.createCategory(body as any, req);
      expect(mockAssetsService.createCategory).toHaveBeenCalledWith(body, 'u1');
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
});

// ===================================================================
// Feature 59 D4 anchor (FR-016). TOP-LEVEL so the Jest fullName equals the
// Test Coverage Map anchor: the real global ValidationPipe config over the
// policy-version DTO, then the real category controller -> service path.
// ===================================================================

it('BP-BLUEPRINT-0750-001 BP-BLUEPRINT-0750-AC-001: Valuation uses approved policy versions, not a category label', async () => {
  const TENANT = '10000000-0000-4000-8000-000000000001';
  const SCHOOL = '20000000-0000-4000-8000-000000000001';
  const ACTOR = '40000000-0000-4000-8000-000000000001';
  const CATEGORY = '90000000-0000-4000-8000-000000000001';
  const pipe = new ValidationPipe({
    whitelist: true,
    forbidNonWhitelisted: true,
    transform: true,
  });
  const version = {
    intent_id: '50000000-0000-4000-8000-000000000001',
    organizationId: SCHOOL,
    measureUnit: 'each',
    valuationCurrency: 'ZAR',
    maintenanceRule: 'annual-inspection',
    dataClass: 'business-record',
    accountingPolicyRef: 'ACC-POLICY-2026-1',
    effectiveFrom: '2026-01-01',
  };
  const asVersion = (value: Record<string, unknown>) =>
    pipe.transform(value, { type: 'body', metatype: AssetPolicyVersionDto });

  // A version is complete or it is not a version: no currency, no accounting
  // policy, or a category-label-only body are 400s; nothing is defaulted.
  await expect(asVersion(version)).resolves.toBeInstanceOf(
    AssetPolicyVersionDto,
  );
  for (const missing of [
    'valuationCurrency',
    'accountingPolicyRef',
    'effectiveFrom',
  ]) {
    const body: Record<string, unknown> = { ...version };
    delete body[missing];
    await expect(asVersion(body)).rejects.toBeInstanceOf(BadRequestException);
  }
  await expect(
    asVersion({ ...version, depreciation_rate: '10' }),
  ).rejects.toBeInstanceOf(BadRequestException);
  await expect(
    asVersion({
      category_name: 'Furniture',
      asset_class_code: 'ORDINARY_FURNITURE',
    }),
  ).rejects.toBeInstanceOf(BadRequestException);

  // GET /assets/categories/:id/policy-status: a category that carries only a
  // class label (no unit, currency, rule or window) is not operable, and the
  // answer names what is missing.
  const db = {
    profiles: {
      findUnique: jest.fn().mockResolvedValue({ tenant_id: TENANT }),
    },
    asset_categories: {
      findFirst: jest.fn().mockResolvedValue({
        id: CATEGORY,
        asset_class_code: 'ORDINARY_FURNITURE',
        measure_unit: null,
        valuation_currency: null,
        maintenance_rule: null,
        data_class: null,
        effective_from: null,
        effective_to: null,
      }),
    },
  } as unknown as PrismaService;
  const categories = new AssetCategoriesService(db);
  const controller = new AssetCategoriesController(
    new AssetsService(db, categories, new AssetsReadsService(db, categories)),
  );
  const status = await controller.getCategoryPolicyStatus(CATEGORY, {
    user: { sub: ACTOR },
  });
  expect(status).toMatchObject({
    category_id: CATEGORY,
    asset_class_code: 'ORDINARY_FURNITURE',
    class_enabled: true,
    operable: false,
  });
  expect(status.missing).toEqual(
    expect.arrayContaining([
      'measure_unit',
      'valuation_currency',
      'maintenance_rule',
      'data_class',
      'effective_window',
    ]),
  );
  expect(
    (db as unknown as { asset_categories: { findFirst: jest.Mock } })
      .asset_categories.findFirst.mock.calls[0][0].where,
  ).toEqual({ id: CATEGORY, tenant_id: TENANT });

  // Contract: the status answer is documented with its typed DTO, and the
  // policy version is published only through the administrator route.
  const responses = Reflect.getMetadata(
    'swagger/apiResponse',
    AssetCategoriesController.prototype.getCategoryPolicyStatus,
  ) as Record<string, { type?: unknown }>;
  expect(responses['200']?.type).toBe(AssetCategoryPolicyStatusDto);
  expect(
    new Reflector().get(
      ROLES_KEY,
      AssetPolicyVersionsController.prototype.publishVersion,
    ),
  ).toEqual([UserRole.ADMIN]);

  // POST /assets/categories/:id/policy-versions forwards the validated version
  // to the service unchanged.
  const service = {
    publishVersion: jest.fn().mockResolvedValue({ id: 'v-1' }),
  } as unknown as AssetPolicyVersionsService;
  const body = (await asVersion(version)) as AssetPolicyVersionDto;
  await new AssetPolicyVersionsController(service).publishVersion(
    { user: { sub: ACTOR } },
    CATEGORY,
    body,
  );
  expect(service.publishVersion).toHaveBeenCalledWith(ACTOR, CATEGORY, body);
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
const asjDb = (fake: asjFx.FakePrisma) => asPrisma(fake);
const ASJ_WHERE = { tenant_id: asjFx.TENANT, organization_id: asjFx.SCHOOL };
const asjIntent = (n: number) =>
  `bbbbbbbb-0000-4000-8000-${String(n).padStart(12, '0')}`;
const asjPipe = new BrightPathValidationPipe();
const asjBody = <T>(metatype: new () => T, value: object): Promise<T> =>
  asjPipe.transform(value, { type: 'body', metatype, data: '' }) as Promise<T>;
const asjReq = { user: { sub: asjFx.ACTOR } };

describe('BP-BLUEPRINT-0763-001', () => {
  asjUseScope();
  const org = asjFx.SCHOOL;
  const CATEGORY = '99999999-9999-4999-8999-999999999999';

  it('BP-BLUEPRINT-0763-AC-001: Class activation needs real inputs and a scan never proves custody', async () => {
    const prisma = asjFx.makeFakePrisma();
    const assets = memTable(prisma.assets, [
      {
        ...ASJ_WHERE,
        id: asjFx.ASSET,
        asset_category_id: CATEGORY,
        custody_version: 4,
        status: 'in_use',
        assigned_to: null,
        location: 'Store A',
        barcode: 'BC-77',
      },
    ]);
    const inputs = memTable(prisma.asset_class_activation_inputs);
    prisma.asset_class_activation_inputs.findFirst.mockImplementation(
      async ({ where }: { where: JRow }) =>
        inputs
          .filter((r) => jMatches(r, where))
          .sort((a, b) => b.version - a.version)[0] ?? null,
    );
    memTable(prisma.asset_categories, [
      { id: CATEGORY, tenant_id: asjFx.TENANT },
    ]);
    const disposals = memTable(prisma.asset_disposals, [
      {
        ...ASJ_WHERE,
        id: 'aaaaaaaa-1111-4111-8111-111111111111',
        asset_id: asjFx.ASSET,
        method: 'TRANSFER',
        state: 'APPROVED',
        requested_by: asjFx.OTHER_ACTOR,
        base_custody_version: 4,
        version: 2,
      },
    ]);
    memTable(prisma.asset_disposal_evidence);
    const scanIntents = memTable(prisma.asset_scan_intents);
    memTable(prisma.asset_scan_results);
    const db = asjDb(prisma);
    const acquisition = new AssetJourneyAcquisitionController(
      new AssetJourneyAcquisitionService(db),
      new AssetJourneyAdvisoriesService(db),
      new AssetJourneyClassActivationService(db),
    );
    const disposal = new AssetJourneyDisposalController(
      new AssetJourneyDisposalService(db),
      new AssetJourneyDisposalCorrectionsService(db),
    );
    const reports = new AssetJourneyReportsController(
      new AssetJourneyReportsService(db),
      new AssetJourneyCustodyReportService(db),
      new AssetJourneyScanIntentsService(db),
    );
    const activation = {
      organizationId: org,
      intent_id: asjIntent(1),
      assetCategoryId: CATEGORY,
      deviceNetwork: 'lan',
      partLeadTimeDays: 3,
      maintenanceLeadTimeDays: 5,
      powerEnvironment: 'grid',
      scannerAvailable: true,
      localUnit: 'pc',
      localCurrency: 'KES',
      procurementAccountingRef: 'proc-1',
      specialistSafetyRef: 'safety-1',
    };
    // Activation without the operating inputs is refused at the boundary, naming them.
    const refused = await asjBody(AssetJourneyClassActivationDto, {
      organizationId: org,
      intent_id: asjIntent(1),
      assetCategoryId: CATEGORY,
      scannerAvailable: true,
      localUnit: 'pc',
    }).catch((e: unknown) => e);
    expect(refused).toBeInstanceOf(Error);
    const named = JSON.stringify(
      (refused as { getResponse(): unknown }).getResponse(),
    );
    for (const field of [
      'deviceNetwork',
      'partLeadTimeDays',
      'maintenanceLeadTimeDays',
      'powerEnvironment',
      'localCurrency',
      'procurementAccountingRef',
      'specialistSafetyRef',
    ]) {
      expect(named).toContain(field);
    }
    expect(inputs).toHaveLength(0);
    // The dependent operation is blocked while the class is not activated.
    const evidence = await asjBody(AssetJourneyDisposalEvidenceDto, {
      organizationId: org,
      intent_id: asjIntent(2),
      evidenceKind: 'TRANSFER',
      evidenceRef: 'transfer-note',
      accountingRef: 'acc-1',
    });
    const blocked = await disposal
      .complete(disposals[0].id, evidence, asjReq)
      .catch(
        (e: {
          code?: string;
          response?: { details?: { missing?: string[] } };
        }) => e,
      );
    expect(blocked).toMatchObject({
      code: AsjErrorCode.ASSET_CLASS_INPUTS_MISSING,
    });
    expect(
      (blocked as { response: { details: { missing: string[] } } }).response
        .details.missing,
    ).toContain('specialist_safety_ref');
    const scan = async (n: number) =>
      reports.scan(
        await asjBody(AssetJourneyScanBatchDto, {
          organizationId: org,
          items: [
            {
              schemaVersion: 1,
              principalId: asjFx.ACTOR,
              deviceId: 'device-1',
              deviceSequence: n,
              identityHint: 'BC-77',
              baseVersion: 4,
              quantity: '1',
              unit: 'pc',
              capturedAt: '2026-11-10T08:00:00Z',
            },
          ],
        }),
        asjReq,
      );
    expect((await scan(1)).results[0]).toMatchObject({
      result: 'CONFLICT',
      reason: 'CLASS_INPUTS_MISSING',
    });
    // With the real inputs recorded, a scan is still an identity hint only.
    await acquisition.activateClass(
      await asjBody(AssetJourneyClassActivationDto, activation),
      asjReq,
    );
    expect(inputs).toEqual([
      expect.objectContaining({
        version: 1,
        scanner_available: true,
        local_currency: 'KES',
      }),
    ]);
    expect((await scan(2)).results[0]).toMatchObject({ result: 'APPLIED' });
    expect(scanIntents.map((r) => r.identity_hint)).toEqual(['BC-77', 'BC-77']);
    expect(assets[0]).toMatchObject({
      custody_version: 4,
      assigned_to: null,
      location: 'Store A',
    });
    for (const model of [
      'assets',
      'asset_reservations',
      'asset_handovers',
    ] as const) {
      expect(asjFx.writesTo(prisma, model)).toBe(0);
    }
  });
});
