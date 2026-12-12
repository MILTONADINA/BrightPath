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

  it('is defined', () => expect(controller).toBeDefined());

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
