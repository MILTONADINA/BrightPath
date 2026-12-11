import { Test } from '@nestjs/testing';
import { SchoolCapabilityGuard } from '../auth/role-grants/school-capability.guard';
import { PrismaService } from '../prisma/prisma.service';
import { ForbiddenException } from '@nestjs/common';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { ParentChildGuard } from '../common/guards/parent-child.guard';
import { StudentSchoolScopeGuard } from '../common/guards/school-scoped-resource.guards';
import { EnrollmentsController } from './enrollments.controller';
import { EnrollmentsBulkController } from './enrollments-bulk.controller';
import { EnrollmentsBatchWithdrawController } from './enrollments-batch-withdraw.controller';
import { EnrollmentsMutationsController } from './enrollments-mutations.controller';
import { EnrollmentCreateController } from './enrollment-create.controller';
import { EnrolmentExitController } from './enrolment-exit.controller';
import { EnrolmentExitService } from './enrolment-exit.service';
import { EnrollmentWriteScopeGuard } from './enrollment-write-scope.guard';
import { EnrollmentsService } from './enrollments.service';

/**
 * The controllers must hand the service the scope the request carries (set by
 * RolesGuard), never an empty one: a hard-coded `NO_SCOPE` would otherwise
 * satisfy every spec that asserts `NO_SCOPE` on a scope-less request.
 */
const SCOPE = { tenantWide: false, organizationIds: ['school-1'] };
const req = (organizationScope: object = SCOPE) =>
  ({ user: { sub: 'u1', tenant_id: 'tenant-1' }, organizationScope }) as never;

const SVC = [
  'findAll',
  'getStats',
  'checkExisting',
  'create',
  'update',
  'transfer',
  'complete',
  'delete',
  'bulkEnroll',
  'bulkEnrollStudents',
  'promote',
  'batchPromote',
  'batchWithdraw',
];

describe('enrollment controllers derive scope from the request', () => {
  let svc: Record<string, jest.Mock>;
  let reads: EnrollmentsController;
  let mutations: EnrollmentsMutationsController;
  let creates: EnrollmentCreateController;
  let bulk: EnrollmentsBulkController;
  let batchWithdraw: EnrollmentsBatchWithdrawController;
  let exit: EnrolmentExitController;
  let exits: { withdraw: jest.Mock; read: jest.Mock };

  beforeEach(async () => {
    svc = Object.fromEntries(SVC.map((name) => [name, jest.fn()]));
    exits = { withdraw: jest.fn(), read: jest.fn() };
    const module = await Test.createTestingModule({
      controllers: [
        EnrollmentsController,
        EnrollmentCreateController,
        EnrollmentsMutationsController,
        EnrollmentsBulkController,
        EnrollmentsBatchWithdrawController,
        EnrolmentExitController,
      ],
      providers: [
        // EnrolmentExitReadGuard (INV-AUTHZ-046, #688) injects PrismaService; the guard is not exercised here.
        { provide: PrismaService, useValue: {} },
        { provide: EnrollmentsService, useValue: svc },
        { provide: EnrolmentExitService, useValue: exits },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(StudentSchoolScopeGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(ParentChildGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(EnrollmentWriteScopeGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(SchoolCapabilityGuard)
      .useValue({ canActivate: () => true })
      .compile();
    reads = module.get(EnrollmentsController);
    mutations = module.get(EnrollmentsMutationsController);
    creates = module.get(EnrollmentCreateController);
    bulk = module.get(EnrollmentsBulkController);
    batchWithdraw = module.get(EnrollmentsBatchWithdrawController);
    exit = module.get(EnrolmentExitController);
  });

  it('findAll passes the request school scope', async () => {
    await reads.findAll(req(), {});
    expect(svc.findAll.mock.calls[0][1]).toEqual({
      userId: 'u1',
      organizationScope: SCOPE,
    });
  });

  it('getStats passes the request school scope', async () => {
    await reads.getStats(req(), {});
    expect(svc.getStats.mock.calls[0][1]).toEqual({
      userId: 'u1',
      organizationScope: SCOPE,
    });
  });

  it('checkExisting passes the request reader (school scope and role rows)', async () => {
    await reads.checkExisting(req(), { studentId: 's' } as never);
    expect(svc.checkExisting.mock.calls[0][1]).toEqual({
      userId: 'u1',
      organizationScope: SCOPE,
    });
  });

  it('fails closed to an empty scope when the request carries none', async () => {
    await reads.findAll(
      { user: { sub: 'u1', tenant_id: 'tenant-1' } } as never,
      {},
    );
    expect(svc.findAll.mock.calls[0][1]).toEqual({ userId: 'u1' });
  });

  describe.each([
    ['EnrollmentsMutationsController', EnrollmentsMutationsController],
    ['EnrollmentsBulkController', EnrollmentsBulkController],
  ])('%s', (_name, controller) => {
    it('applies EnrollmentWriteScopeGuard after RolesGuard', () => {
      const guards = Reflect.getMetadata('__guards__', controller);
      expect(guards).toEqual([
        SupabaseGuard,
        RolesGuard,
        EnrollmentWriteScopeGuard,
      ]);
    });
  });

  it('OWNER-GRANT-001 BP-PROGRESSION-WITHDRAW-001 withdraw applies EnrollmentWriteScopeGuard after SchoolCapabilityGuard', () => {
    expect(Reflect.getMetadata('__guards__', EnrolmentExitController)).toEqual([
      SupabaseGuard,
    ]);
    expect(
      Reflect.getMetadata(
        '__guards__',
        EnrolmentExitController.prototype.withdraw,
      ),
    ).toEqual([SchoolCapabilityGuard, EnrollmentWriteScopeGuard]);
  });

  it('OWNER-GRANT-001 BP-ENROLMENT-CREATE-001 create applies EnrollmentWriteScopeGuard after SchoolCapabilityGuard, never RolesGuard', () => {
    expect(
      Reflect.getMetadata('__guards__', EnrollmentCreateController),
    ).toEqual([SupabaseGuard, SchoolCapabilityGuard, EnrollmentWriteScopeGuard]);
    expect(
      Reflect.getMetadata(
        'schoolGrantCapability',
        EnrollmentCreateController.prototype.create,
      ) ??
        Reflect.getMetadata('schoolGrantCapability', EnrollmentCreateController),
    ).toEqual(['BP-ENROLMENT-CREATE-001']);
    expect(
      Reflect.getMetadata('roles', EnrollmentCreateController.prototype.create),
    ).toBeUndefined();
  });

  it('every write refuses a request with no tenant instead of passing an empty string', async () => {
    const noTenant = { user: { sub: 'u1' } } as never;
    const calls = [
      creates.create({} as never, noTenant),
      mutations.update(noTenant, 'e', {}),
      // Feature 14: withdraw moved to EnrolmentExitController.
      exit.withdraw(noTenant, 'e', { reason: 'r' } as never),
      mutations.transfer(noTenant, 'e', {} as never),
      mutations.complete(noTenant, 'e'),
      mutations.delete(noTenant, 'e'),
      bulk.bulkEnroll({ enrollments: [] } as never, noTenant),
      bulk.bulkEnrollStudents({ studentIds: [] } as never, noTenant),
      bulk.promote(noTenant, {} as never),
      bulk.batchPromote(noTenant, { enrollmentIds: [] } as never),
    ];
    for (const call of calls) {
      await expect(call).rejects.toBeInstanceOf(ForbiddenException);
    }
    // Feature 14: batch withdraw is disabled for every caller, tenant or not.
    await expect(
      batchWithdraw.batchWithdraw(noTenant, { enrollmentIds: [] } as never),
    ).rejects.toMatchObject({
      status: 404,
      code: 'RELEASE.OPERATION.DISABLED',
    });
    for (const name of SVC) expect(svc[name]).not.toHaveBeenCalled();
    expect(exits.withdraw).not.toHaveBeenCalled();
  });
});
