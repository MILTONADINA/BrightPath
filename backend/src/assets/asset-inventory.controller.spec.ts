import { auditFactsFake } from '../audit/integrity/testing/audit-facts.spec-helper';
import { asPrisma } from '../common/testing/in-memory-where';
import { Test, TestingModule } from '@nestjs/testing';
import { AssetInventoryController } from './asset-inventory.controller';
import { AssetInventoryService } from './asset-inventory.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { BadRequestException, ValidationPipe } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ROLES_KEY, UserRole } from '../auth/roles.decorator';
import { PrismaService } from '../prisma/prisma.service';
import { AssetPolicyVersionsController } from './asset-policy-versions.controller';
import { AssetPolicyVersionsService } from './asset-policy-versions.service';
import { AssetApprovalDeclarationDto } from './dto/asset-policy-versions.dto';
import { Prisma } from '@prisma/client';
import { ErrorCode as AsjErrorCode } from '../common/errors/error-codes';
import { BrightPathValidationPipe } from '../common/validation/brightpath-validation.pipe';
import * as asjCtx from './journeys/asj-context.helper';
import * as asjFx from './journeys/asj-test-fixtures.spec-helper';
import { AssetJourneyReportsController } from './journeys/asj-reports.controller';
import { AssetJourneyReportsService } from './journeys/asj-reports.service';
import { AssetJourneyCustodyReportService } from './journeys/asj-reports-custody.service';
import { AssetJourneyScanIntentsService } from './journeys/asj-scan-intents.service';
import { AssetJourneyReportQueryDto } from './journeys/dto/asj-reports.dto';

describe('AssetInventoryController', () => {
  let controller: AssetInventoryController;

  const mockInventoryService = {
    list: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
    remove: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [AssetInventoryController],
      providers: [
        { provide: AssetInventoryService, useValue: mockInventoryService },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<AssetInventoryController>(AssetInventoryController);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  const req: { user: { sub: string } } = { user: { sub: 'u1' } };

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('list', () => {
    it('forwards userId to the service', async () => {
      const page = {
        data: [{ id: 'inv-1' }],
        meta: { page: 2, limit: 50, total: 51, hasMore: false },
      };
      const query = { page: 2, limit: 50, search: 'paper' };
      mockInventoryService.list.mockResolvedValue(page);
      const result = await controller.list(query, req);
      expect(mockInventoryService.list).toHaveBeenCalledWith('u1', query);
      expect(result).toEqual(page);
    });
  });

  describe('create', () => {
    it('forwards body and userId to the service', async () => {
      mockInventoryService.create.mockResolvedValue({ id: 'inv-1' });
      const body = { item_name: 'Paper', quantity: 5 };
      const result = await controller.create(body, req);
      expect(mockInventoryService.create).toHaveBeenCalledWith(body, 'u1');
      expect(result).toEqual({ id: 'inv-1' });
    });
  });

  describe('update', () => {
    it('forwards id, body, and userId to the service', async () => {
      mockInventoryService.update.mockResolvedValue({
        id: 'inv-1',
        quantity: 9,
      });
      const body = { quantity: 9 };
      const result = await controller.update('inv-1', body, req);
      expect(mockInventoryService.update).toHaveBeenCalledWith(
        'inv-1',
        body,
        'u1',
      );
      expect(result).toEqual({ id: 'inv-1', quantity: 9 });
    });
  });

  describe('remove', () => {
    it('forwards id and userId to the service', async () => {
      mockInventoryService.remove.mockResolvedValue(undefined);
      const result = await controller.remove('inv-1', req);
      expect(mockInventoryService.remove).toHaveBeenCalledWith('inv-1', 'u1');
      expect(result).toBeUndefined();
    });
  });
});

// ===================================================================
// Feature 59 D4 anchor (FR-016). TOP-LEVEL so the Jest fullName equals the
// Test Coverage Map anchor: the real global ValidationPipe config over the
// approval-declaration DTO, then the real controller -> service path over a
// Prisma double.
// ===================================================================

it('BP-BLUEPRINT-0756-001 BP-BLUEPRINT-0756-AC-001: Approval recipe is declared per asset class', async () => {
  const TENANT = '10000000-0000-4000-8000-000000000001';
  const SCHOOL = '20000000-0000-4000-8000-000000000001';
  const ACTOR = '40000000-0000-4000-8000-000000000001';
  const pipe = new ValidationPipe({
    whitelist: true,
    forbidNonWhitelisted: true,
    transform: true,
  });
  const recipe = {
    intent_id: '50000000-0000-4000-8000-000000000001',
    organizationId: SCHOOL,
    approverActors: ['head_teacher'],
    statuses: ['REQUESTED', 'APPROVED'],
    separationOfDuties: true,
    offlineSemantics: 'queue request offline; approve online',
    safetySemantics: 'none',
    accountingSemantics: 'capitalised above threshold',
  };
  const asDeclaration = (value: Record<string, unknown>) =>
    pipe.transform(value, {
      type: 'body',
      metatype: AssetApprovalDeclarationDto,
    }) as Promise<AssetApprovalDeclarationDto>;

  // DTO: a recipe states who approves, the statuses, separation of duties and
  // its own offline, safety and accounting semantics; none may be omitted, and
  // a declaration cannot switch a class on.
  for (const bad of [
    { approverActors: [] },
    { statuses: [] },
    { separationOfDuties: 'yes' },
    { safetySemantics: '' },
    { offlineSemantics: undefined },
    { accountingSemantics: undefined },
    { enabled: true },
  ]) {
    await expect(asDeclaration({ ...recipe, ...bad })).rejects.toBeInstanceOf(
      BadRequestException,
    );
  }

  const declarations = {
    findFirst: jest.fn(),
    aggregate: jest.fn().mockResolvedValue({ _max: { version_no: null } }),
    create: jest.fn(({ data }: { data: Record<string, unknown> }) =>
      Promise.resolve({ id: `decl-${String(data.class_code)}`, ...data }),
    ),
  };
  const db: Record<string, unknown> = {
    profiles: {
      findUnique: jest.fn().mockResolvedValue({ tenant_id: TENANT }),
    },
    user_roles: {
      findMany: jest
        .fn()
        .mockResolvedValue([{ role: 'admin', organization_id: SCHOOL }]),
    },
    organizations: { findFirst: jest.fn().mockResolvedValue({ id: SCHOOL }) },
    asset_class_approval_declarations: declarations,
    ...auditFactsFake(),
    audit_logs: { create: jest.fn().mockResolvedValue({}) },
  };
  db.$transaction = jest.fn((fn: (tx: unknown) => unknown) => fn(db));
  const controller = new AssetPolicyVersionsController(
    new AssetPolicyVersionsService(db as unknown as PrismaService),
  );
  const req = { user: { sub: ACTOR } };

  // POST /assets/classes/ORDINARY_FURNITURE/approval-declarations
  declarations.findFirst
    .mockResolvedValueOnce(null)
    .mockResolvedValueOnce(null);
  await expect(
    controller.declareApproval(
      req,
      'ORDINARY_FURNITURE',
      await asDeclaration(recipe),
    ),
  ).resolves.toMatchObject({
    declaration: { class_code: 'ORDINARY_FURNITURE', organization_id: SCHOOL },
  });

  // The same recipe under /classes/MEDICAL is refused with 422 GENERIC_REUSE.
  declarations.create.mockClear();
  declarations.findFirst
    .mockResolvedValueOnce(null)
    .mockResolvedValueOnce({ class_code: 'ORDINARY_FURNITURE' });
  await expect(
    controller.declareApproval(
      req,
      'MEDICAL',
      await asDeclaration({
        ...recipe,
        intent_id: '50000000-0000-4000-8000-000000000002',
      }),
    ),
  ).rejects.toMatchObject({
    status: 422,
    response: { code: 'ASSET.APPROVAL.GENERIC_REUSE' },
  });
  expect(declarations.create).not.toHaveBeenCalled();

  // An unknown class in the path is a 400.
  await expect(
    controller.declareApproval(req, 'GENERIC', await asDeclaration(recipe)),
  ).rejects.toBeInstanceOf(BadRequestException);

  // Contract: administrator-only, with the reuse refusal documented.
  expect(
    new Reflector().get(
      ROLES_KEY,
      AssetPolicyVersionsController.prototype.declareApproval,
    ),
  ).toEqual([UserRole.ADMIN]);
  const responses = Reflect.getMetadata(
    'swagger/apiResponse',
    AssetPolicyVersionsController.prototype.declareApproval,
  ) as Record<string, { description?: string }>;
  expect(responses['422']?.description).toContain(
    'ASSET.APPROVAL.GENERIC_REUSE',
  );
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
const asjPipe = new BrightPathValidationPipe();
const asjQuery = (value: object): Promise<AssetJourneyReportQueryDto> =>
  asjPipe.transform(value, {
    type: 'query',
    metatype: AssetJourneyReportQueryDto,
    data: '',
  }) as Promise<AssetJourneyReportQueryDto>;
const asjReq = { user: { sub: asjFx.ACTOR } };

/** School cohort with disposed, missing, incomplete and later-acquired assets in two currencies. */
function asjReportWorld() {
  const prisma = asjFx.makeFakePrisma();
  const d = (v: string) => new Prisma.Decimal(v);
  const asset = (
    id: string,
    status: string,
    price: string | null,
    currency: string | null,
    purchased: string | null,
  ) => ({
    ...ASJ_WHERE,
    id,
    asset_code: id.toUpperCase(),
    asset_name: `Asset ${id}`,
    asset_category_id: 'cat-1',
    status,
    condition: 'good',
    purchase_date: purchased ? new Date(purchased) : null,
    purchase_price: price === null ? null : d(price),
    purchase_currency: currency,
    custody_version: 3,
    created_at: new Date('2026-01-01T00:00:00Z'),
  });
  const rows = [
    asset('a-active', 'in_use', '100.00', 'KES', '2026-02-01'),
    asset('a-disposed', 'disposed', '50.00', 'KES', '2026-02-02'),
    asset('a-missing', 'lost', '2000.00', 'NGN', '2026-02-03'),
    asset('a-incomplete', 'in_use', null, null, null),
    asset('a-later', 'in_use', '75.00', 'KES', '2026-12-01'),
    {
      ...asset('a-other-school', 'in_use', '9.00', 'KES', '2026-02-01'),
      organization_id: 'other',
    },
  ];
  const inCohort = (where: JRow) => {
    const asOf: Date = where.OR[0].purchase_date.lte;
    return rows.filter(
      (r) =>
        r.tenant_id === where.tenant_id &&
        r.organization_id === where.organization_id &&
        (r.purchase_date ?? r.created_at).getTime() <= asOf.getTime(),
    );
  };
  prisma.assets.findMany.mockImplementation(
    async ({ where }: { where: JRow }) => inCohort(where),
  );
  prisma.assets.count.mockImplementation(
    async ({ where }: { where: JRow }) => inCohort(where).length,
  );
  prisma.assets.groupBy.mockImplementation(
    async ({ where }: { where: JRow }) => {
      const groups = new Map<string | null, JRow[]>();
      for (const r of inCohort(where)) {
        groups.set(r.purchase_currency, [
          ...(groups.get(r.purchase_currency) ?? []),
          r,
        ]);
      }
      return [...groups].map(([currency, members]) => ({
        purchase_currency: currency,
        _count: { _all: members.length },
        _sum: {
          purchase_price: members.some((m) => m.purchase_price)
            ? members.reduce((s, m) => s.plus(m.purchase_price ?? 0), d('0'))
            : null,
        },
      }));
    },
  );
  // Journey facts behind the disposed and missing states.
  memTable(prisma.asset_disposals, [
    { ...ASJ_WHERE, id: 'disp-1', asset_id: 'a-disposed', state: 'DISPOSED' },
  ]);
  memTable(prisma.asset_disposal_evidence, [
    { ...ASJ_WHERE, disposal_id: 'disp-1' },
  ]);
  memTable(prisma.asset_disposal_corrections);
  memTable(prisma.asset_assignment_transitions, [
    {
      ...ASJ_WHERE,
      asset_id: 'a-missing',
      kind: 'LOST',
      outcome: 'APPLIED',
      created_at: new Date('2026-03-01T00:00:00Z'),
    },
  ]);
  memTable(prisma.maintenance_out_of_service);
  const db = asjDb(prisma);
  return {
    prisma,
    reports: new AssetJourneyReportsController(
      new AssetJourneyReportsService(db),
      new AssetJourneyCustodyReportService(db),
      new AssetJourneyScanIntentsService(db),
    ),
  };
}

describe('BP-BLUEPRINT-0762-001', () => {
  asjUseScope();
  const org = asjFx.SCHOOL;
  const asOf = '2026-11-30T00:00:00Z';

  it('BP-BLUEPRINT-0762-AC-001: Reports keep disposed and missing assets and separate currencies', async () => {
    const { prisma, reports } = asjReportWorld();
    const register = await reports.register(
      await asjQuery({ organizationId: org, asOf }),
      asjReq,
    );
    expect(register.cohort.total).toBe(4);
    expect(register.data.map((r) => [r.id, r.state])).toEqual([
      ['a-active', 'ACTIVE'],
      ['a-disposed', 'DISPOSED'],
      ['a-missing', 'MISSING'],
      ['a-incomplete', 'ACTIVE'],
    ]);
    expect(register.data.find((r) => r.id === 'a-incomplete')!.missing).toEqual(
      ['purchase_date', 'purchase_price', 'purchase_currency'],
    );
    expect(register.completeness).toEqual({
      rowsWithMissingFields: 1,
      sourceVersion: 'assets.custody_version',
    });
    const valuation = await reports.valuation(
      await asjQuery({ organizationId: org, asOf }),
      asjReq,
    );
    expect(valuation.partitions).toEqual([
      { currency: 'KES', assetCount: 2, recordedCost: '150.0000' },
      { currency: 'NGN', assetCount: 1, recordedCost: '2000.0000' },
    ]);
    expect(valuation.completeness).toEqual({ currencyMissingCount: 1 });
    expect(JSON.stringify(valuation)).not.toContain('2150');
    // A query-string identity field is denied before any read.
    const reads = prisma.assets.findMany.mock.calls.length;
    const query = await asjQuery({
      organizationId: org,
      asOf,
      fields: 'assetCode,holderEmail',
    });
    await expect(reports.register(query, asjReq)).rejects.toMatchObject({
      code: AsjErrorCode.ASSET_REPORT_IDENTITY_FIELD_DENIED,
    });
    expect(prisma.assets.findMany.mock.calls.length).toBe(reads);
  });
});
