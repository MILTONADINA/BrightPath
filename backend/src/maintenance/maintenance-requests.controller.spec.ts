import { auditFactsFake } from '../audit/integrity/testing/audit-facts.spec-helper';
import { Test, TestingModule } from '@nestjs/testing';
import { MaintenanceRequestsController } from './maintenance-requests.controller';
import { MaintenanceRequestsService } from './maintenance-requests.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { ROLES_KEY, UserRole } from '../auth/roles.decorator';
import { getStaffRoles } from '../auth/app-roles';
import { CompleteWorkOrderDto } from './dto/maintenance-completion.dto';
import { BadRequestException, ValidationPipe } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { PrismaService } from '../prisma/prisma.service';
import { UpdateMaintenanceRequestDto } from './dto/maintenance.dto';
import { ErrorCode as AsjErrorCode } from '../common/errors/error-codes';
import { BrightPathValidationPipe } from '../common/validation/brightpath-validation.pipe';
import * as asjCtx from '../assets/journeys/asj-context.helper';
import * as asjFx from '../assets/journeys/asj-test-fixtures.spec-helper';
import { AssetJourneyMaintenanceController } from '../assets/journeys/asj-maintenance.controller';
import { AssetJourneyMaintenanceService } from '../assets/journeys/asj-maintenance.service';
import { AssetJourneyCustodyController } from '../assets/journeys/asj-custody.controller';
import { AssetJourneyHandoverService } from '../assets/journeys/asj-handover.service';
import { AssetJourneyTransitionsService } from '../assets/journeys/asj-transitions.service';
import {
  AssetJourneyAcceptanceDto,
  AssetJourneyFaultDto,
  AssetJourneyWorkOrderDto,
} from '../assets/journeys/dto/asj-maintenance.dto';
import { AssetJourneyReservationDto } from '../assets/journeys/dto/asj-custody.dto';

describe('MaintenanceRequestsController', () => {
  let controller: MaintenanceRequestsController;

  const svc = {
    stats: jest.fn(),
    list: jest.fn(),
    findOne: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
    complete: jest.fn(),
  };
  const req = (sub = 'user-1') =>
    ({ user: { sub } }) as unknown as AuthenticatedRequest;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [MaintenanceRequestsController],
      providers: [{ provide: MaintenanceRequestsService, useValue: svc }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(MaintenanceRequestsController);
  });

  afterEach(() => jest.clearAllMocks());

  it('stats → service.stats(sub)', () => {
    svc.stats.mockReturnValue('s');
    expect(controller.stats(req('a'))).toBe('s');
    expect(svc.stats).toHaveBeenCalledWith('a');
  });

  it('list → service.list(sub, pagination query)', () => {
    svc.list.mockReturnValue('l');
    expect(controller.list(req('a'), {})).toBe('l');
    expect(svc.list).toHaveBeenCalledWith('a', {});
  });

  it('list → passes an explicit limit', () => {
    controller.list(req('a'), { limit: 5 });
    expect(svc.list).toHaveBeenCalledWith('a', { limit: 5 });
  });

  it('findOne → service.findOne(sub, id)', () => {
    svc.findOne.mockReturnValue('one');
    expect(controller.findOne(req('a'), 'r1')).toBe('one');
    expect(svc.findOne).toHaveBeenCalledWith('a', 'r1');
  });

  it('create → service.create(sub, dto)', () => {
    const dto = { title: 't', category: 'c', priority: 'normal' as const };
    controller.create(req('a'), dto);
    expect(svc.create).toHaveBeenCalledWith('a', dto);
  });

  it('authorizes CLEANER only for the report-issue create endpoint', () => {
    expect(getStaffRoles()).toContain(UserRole.CLEANER);
    const createRoles = Reflect.getMetadata(
      ROLES_KEY,
      MaintenanceRequestsController.prototype.create,
    ) as string[];
    expect(createRoles).toContain(UserRole.CLEANER);
    for (const method of ['stats', 'list', 'findOne', 'update'] as const) {
      const roles = Reflect.getMetadata(
        ROLES_KEY,
        MaintenanceRequestsController.prototype[method],
      ) as string[];
      expect(roles).not.toContain(UserRole.CLEANER);
    }
  });

  it('update → service.update(sub, id, dto)', () => {
    const dto = { status: 'completed' as const };
    controller.update(req('a'), 'r1', dto);
    expect(svc.update).toHaveBeenCalledWith('a', 'r1', dto);
  });

  // FR-006 (BP-BLUEPRINT-0752-001): POST /maintenance/work-orders/:id/completion
  // hands the authenticated caller (the acceptor) and the validated body to the
  // service; the service decides acceptance, separation and staleness.
  it('FR-006 BP-BLUEPRINT-0752-001: POST work-orders/:id/completion → service.complete(sub, id, dto)', () => {
    const dto = {
      intent_id: 'intent-maint-complete-01',
      workOrderVersion: 3,
      performerRef: 'performer-1',
      performedAt: '2026-11-10T08:30:00Z',
      cost: { amount: '125.50', currency: 'ZAR' },
      financeRef: 'FIN-2026-0042',
      inspectionRef: 'INSP-2026-0107',
      inspectionAccepted: true,
      nextDueRule: 'annual',
    };
    const body = Object.assign(new CompleteWorkOrderDto(), dto);
    controller.complete(req('inspector-1'), 'r1', body);
    expect(svc.complete).toHaveBeenCalledWith('inspector-1', 'r1', body);
  });
});

// ===================================================================
// Feature 59 D4 anchor (FR-016). TOP-LEVEL so the Jest fullName equals the
// Test Coverage Map anchor: the real global ValidationPipe config over the
// completion DTO, then the real controller -> service path over a Prisma
// double.
// ===================================================================

it('BP-BLUEPRINT-0752-001 BP-BLUEPRINT-0752-AC-001: Maintenance completes only with current acceptance evidence', async () => {
  const TENANT = '10000000-0000-4000-8000-000000000001';
  const REQUEST = '60000000-0000-4000-8000-000000000001';
  const INSPECTOR = '40000000-0000-4000-8000-000000000001';
  const PERFORMER = '40000000-0000-4000-8000-000000000002';
  const pipe = new ValidationPipe({
    whitelist: true,
    forbidNonWhitelisted: true,
    transform: true,
  });
  const evidence = {
    intent_id: '50000000-0000-4000-8000-000000000001',
    workOrderVersion: 3,
    performerRef: PERFORMER,
    performedAt: '2026-11-10T08:30:00Z',
    cost: { amount: '125.50', currency: 'ZAR' },
    financeRef: 'FIN-2026-0042',
    inspectionRef: 'INSP-2026-0107',
    inspectionAccepted: true,
    nextDueRule: 'annual',
  };
  const asCompletion = (value: Record<string, unknown>) =>
    pipe.transform(value, {
      type: 'body',
      metatype: CompleteWorkOrderDto,
    }) as Promise<CompleteWorkOrderDto>;

  // DTO: evidence is required in full - the inspection, the work-order
  // version it was made against, the performer and exact money.
  for (const missing of [
    'inspectionRef',
    'inspectionAccepted',
    'workOrderVersion',
    'performerRef',
    'intent_id',
  ]) {
    const body: Record<string, unknown> = { ...evidence };
    delete body[missing];
    await expect(asCompletion(body)).rejects.toBeInstanceOf(
      BadRequestException,
    );
  }
  await expect(
    asCompletion({ ...evidence, cost: { amount: 125.5, currency: 'ZAR' } }),
  ).rejects.toBeInstanceOf(BadRequestException);
  await expect(
    asCompletion({ ...evidence, accepted_by: PERFORMER }),
  ).rejects.toBeInstanceOf(BadRequestException);

  const tx = {
    maintenance_completions: {
      findFirst: jest.fn().mockResolvedValue(null),
      create: jest.fn(({ data }: { data: Record<string, unknown> }) =>
        Promise.resolve({ id: 'completion-1', ...data }),
      ),
    },
    maintenance_requests: {
      findFirst: jest.fn().mockResolvedValue({
        status: 'in_progress',
        work_order_version: 3,
        organization_id: 'school-1',
        asset_id: null,
      }),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    ...auditFactsFake(),
    audit_logs: { create: jest.fn() },
  };
  const db = {
    tenants: {
      findUnique: jest.fn().mockResolvedValue({ timezone: 'Africa/Nairobi' }),
    },
    profiles: {
      findUnique: jest.fn().mockResolvedValue({ tenant_id: TENANT }),
      findFirst: jest.fn().mockResolvedValue({ id: PERFORMER }),
    },
    user_roles: {
      findMany: jest
        .fn()
        .mockResolvedValue([{ role: 'admin', organization_id: null }]),
    },
    maintenance_requests: { findFirst: jest.fn(), updateMany: jest.fn() },
    $transaction: jest.fn((fn: (client: typeof tx) => unknown) => fn(tx)),
  };
  const controller = new MaintenanceRequestsController(
    new MaintenanceRequestsService(db as unknown as PrismaService),
  );
  const asInspector = {
    user: { sub: INSPECTOR },
  } as unknown as AuthenticatedRequest;

  // A rejected inspection is a valid body but no acceptance: 422, no write.
  const rejected = await asCompletion({
    ...evidence,
    inspectionAccepted: false,
  });
  await expect(
    controller.complete(asInspector, REQUEST, rejected),
  ).rejects.toMatchObject({
    status: 422,
    response: { code: 'MAINTENANCE.ACCEPTANCE.MISSING' },
  });
  expect(db.$transaction).not.toHaveBeenCalled();

  // PATCH status=completed is a valid update body, and is refused the same way.
  const patch = (await pipe.transform(
    { status: 'completed' },
    { type: 'body', metatype: UpdateMaintenanceRequestDto },
  )) as UpdateMaintenanceRequestDto;
  await expect(
    Promise.resolve().then(() =>
      controller.update(asInspector, REQUEST, patch),
    ),
  ).rejects.toMatchObject({
    status: 422,
    response: { code: 'MAINTENANCE.ACCEPTANCE.MISSING' },
  });
  expect(db.maintenance_requests.updateMany).not.toHaveBeenCalled();

  // Evidence against an older work-order version is not current: 409.
  const stale = await asCompletion({
    ...evidence,
    intent_id: '50000000-0000-4000-8000-000000000002',
    workOrderVersion: 2,
  });
  await expect(
    controller.complete(asInspector, REQUEST, stale),
  ).rejects.toMatchObject({
    status: 409,
    response: { code: 'MAINTENANCE.WORK_ORDER.STALE' },
  });
  expect(tx.maintenance_completions.create).not.toHaveBeenCalled();

  // Current, independent evidence completes; the acceptor is the caller, never
  // a body field.
  const current = await asCompletion({
    ...evidence,
    intent_id: '50000000-0000-4000-8000-000000000003',
  });
  await expect(
    controller.complete(asInspector, REQUEST, current),
  ).resolves.toMatchObject({ accepted_by: INSPECTOR, work_order_version: 3 });
  expect(tx.maintenance_requests.updateMany).toHaveBeenCalledTimes(1);

  // Contract: documented refusals and staff-only completion roles.
  const responses = Reflect.getMetadata(
    'swagger/apiResponse',
    MaintenanceRequestsController.prototype.complete,
  ) as Record<string, unknown>;
  expect(Object.keys(responses)).toEqual(
    expect.arrayContaining(['201', '403', '409', '422']),
  );
  const roles = new Reflector().get<string[]>(
    ROLES_KEY,
    MaintenanceRequestsController.prototype.complete,
  );
  expect(roles).toEqual(
    expect.arrayContaining([UserRole.ADMIN, UserRole.MAINTENANCE_OFFICER]),
  );
  expect(roles).not.toContain(UserRole.CLEANER);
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

describe('BP-BLUEPRINT-0759-001', () => {
  asjUseScope();
  const org = asjFx.SCHOOL;
  const PERFORMER = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeee3';
  const INSPECTOR = asjFx.OTHER_ACTOR;

  it('BP-BLUEPRINT-0759-AC-001: A fault resolution without inspection keeps the asset out of service', async () => {
    const prisma = asjFx.makeFakePrisma();
    const assets = memTable(prisma.assets, [
      {
        ...ASJ_WHERE,
        id: asjFx.ASSET,
        asset_category_id: 'cat-1',
        custody_version: 7,
        condition_version: 2,
        condition: 'fair',
        status: 'in_use',
      },
    ]);
    const faults = memTable(prisma.maintenance_faults);
    const controls = memTable(prisma.maintenance_out_of_service);
    const orders = memTable(prisma.maintenance_work_orders);
    const acceptances = memTable(prisma.maintenance_acceptances);
    memTable(prisma.asset_reservations);
    memTable(prisma.asset_class_activation_inputs, [
      {
        ...ASJ_WHERE,
        asset_category_id: 'cat-1',
        device_network: 'lan',
        part_lead_time_days: 5,
        maintenance_lead_time_days: 10,
        power_environment: 'grid+solar',
        scanner_available: false,
        local_unit: 'pc',
        local_currency: 'KES',
        procurement_accounting_ref: 'policy-1',
        specialist_safety_ref: 'none-required',
      },
    ]);
    const db = asjDb(prisma);
    const controller = new AssetJourneyMaintenanceController(
      new AssetJourneyMaintenanceService(db),
    );
    const custody = new AssetJourneyCustodyController(
      new AssetJourneyHandoverService(db),
      new AssetJourneyTransitionsService(db),
    );

    await controller.reportFault(
      await asjBody(AssetJourneyFaultDto, {
        organizationId: org,
        intent_id: asjIntent(1),
        assetId: asjFx.ASSET,
        risk: 'HIGH',
        description: 'exposed wiring',
      }),
      asjReq(asjFx.ACTOR),
    );
    expect(controls).toEqual([
      expect.objectContaining({ asset_id: asjFx.ASSET, state: 'ACTIVE' }),
    ]);
    // A work order without evidence is refused at the boundary.
    await expect(
      asjBody(AssetJourneyWorkOrderDto, {
        organizationId: org,
        intent_id: asjIntent(2),
        faultId: faults[0].id,
        performerId: PERFORMER,
        parts: [{ name: 'fuse', quantity: '2', unit: 'pc' }],
        costAmount: '350.50',
        costCurrency: 'KES',
      }),
    ).rejects.toBeDefined();
    const order = await controller.issue(
      await asjBody(AssetJourneyWorkOrderDto, {
        organizationId: org,
        intent_id: asjIntent(2),
        faultId: faults[0].id,
        performerId: PERFORMER,
        parts: [{ name: 'fuse', quantity: '2', unit: 'pc' }],
        costAmount: '350.50',
        costCurrency: 'KES',
        evidenceRef: 'work-photo-1',
        resolution: 'replaced fuse',
      }),
      asjReq(asjFx.ACTOR),
    );
    if (!order) throw new Error('order missing');
    expect(prisma.asset_class_activation_inputs.findFirst).toHaveBeenCalledWith(
      {
        where: { ...ASJ_WHERE, asset_category_id: 'cat-1' },
        orderBy: { version: 'desc' },
      },
    );
    expect(order).toMatchObject({
      state: 'ISSUED',
      cost_currency: 'KES',
      evidence_ref: 'work-photo-1',
    });
    const accept = async (actor: string, n: number, extra: object = {}) =>
      controller.accept(
        order.id,
        await asjBody(AssetJourneyAcceptanceDto, {
          organizationId: org,
          intent_id: asjIntent(n),
          safetyInspectionRef: 'inspection-9',
          inspectionOutcome: 'PASSED',
          condition: 'good',
          baseCustodyVersion: 7,
          ...extra,
        }),
        asjReq(actor),
      );
    // Resolution without the independent safety inspection stays out of service.
    await expect(
      accept(INSPECTOR, 3, { safetyInspectionRef: ' ' }),
    ).rejects.toMatchObject({ code: AsjErrorCode.ASSET_ACCEPTANCE_MISSING });
    await expect(
      accept(INSPECTOR, 4, { inspectionOutcome: 'FAILED' }),
    ).rejects.toMatchObject({ code: AsjErrorCode.ASSET_ACCEPTANCE_MISSING });
    await expect(accept(PERFORMER, 5)).rejects.toMatchObject({
      code: AsjErrorCode.ASSET_SEPARATION_OF_DUTIES,
    });
    // A provider timeout aborts the acceptance: nothing returns it to service.
    prisma.$transaction.mockImplementationOnce(() =>
      Promise.reject(Object.assign(new Error('timeout'), { code: 'P2028' })),
    );
    await expect(accept(INSPECTOR, 6)).rejects.toMatchObject({ code: 'P2028' });
    expect(controls[0].state).toBe('ACTIVE');
    expect(acceptances).toHaveLength(0);
    await expect(
      custody.reserve(
        asjFx.ASSET,
        await asjBody(AssetJourneyReservationDto, {
          organizationId: org,
          intent_id: asjIntent(7),
          recipientId: PERFORMER,
          baseCustodyVersion: 7,
        }),
        asjReq(asjFx.ACTOR),
      ),
    ).rejects.toMatchObject({ code: AsjErrorCode.ASSET_TRANSITION_INVALID });

    const accepted = await accept(INSPECTOR, 8);
    if (!accepted) throw new Error('accepted missing');
    expect(accepted).toMatchObject({
      inspector_id: INSPECTOR,
      custody_version: 8,
      condition_version: 3,
      condition: 'good',
    });
    expect(assets[0]).toMatchObject({
      custody_version: 8,
      condition_version: 3,
      condition: 'good',
    });
    expect(controls[0]).toMatchObject({
      state: 'RELEASED',
      released_by_acceptance_id: accepted.id,
    });
    expect(orders[0].state).toBe('ACCEPTED');
    expect(faults).toEqual([
      expect.objectContaining({ risk: 'HIGH', description: 'exposed wiring' }),
    ]);
    expect(prisma.maintenance_faults.deleteMany).not.toHaveBeenCalled();
    expect(prisma.maintenance_faults.updateMany).not.toHaveBeenCalled();
  });
});
