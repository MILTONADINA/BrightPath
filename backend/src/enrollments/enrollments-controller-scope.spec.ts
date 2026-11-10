import { Test } from '@nestjs/testing';
import { ForbiddenException } from '@nestjs/common';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { ParentChildGuard } from '../common/guards/parent-child.guard';
import { StudentSchoolScopeGuard } from '../common/guards/school-scoped-resource.guards';
import { EnrollmentsController } from './enrollments.controller';
import { EnrollmentsBulkController } from './enrollments-bulk.controller';
import { EnrollmentsBatchWithdrawController } from './enrollments-batch-withdraw.controller';
import { EnrollmentsMutationsController } from './enrollments-mutations.controller';
import { EnrollmentsWithdrawController } from './enrollments-withdraw.controller';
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
  'withdraw',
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
  let withdrawCtrl: EnrollmentsWithdrawController;
  let bulk: EnrollmentsBulkController;
  let batchWithdraw: EnrollmentsBatchWithdrawController;

  beforeEach(async () => {
    svc = Object.fromEntries(SVC.map((name) => [name, jest.fn()]));
    const module = await Test.createTestingModule({
      controllers: [
        EnrollmentsController,
        EnrollmentsMutationsController,
        EnrollmentsWithdrawController,
        EnrollmentsBulkController,
        EnrollmentsBatchWithdrawController,
      ],
      providers: [{ provide: EnrollmentsService, useValue: svc }],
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
      .compile();
    reads = module.get(EnrollmentsController);
    mutations = module.get(EnrollmentsMutationsController);
    withdrawCtrl = module.get(EnrollmentsWithdrawController);
    bulk = module.get(EnrollmentsBulkController);
    batchWithdraw = module.get(EnrollmentsBatchWithdrawController);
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
    ['EnrollmentsWithdrawController', EnrollmentsWithdrawController],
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

  it('every write refuses a request with no tenant instead of passing an empty string', async () => {
    const noTenant = { user: { sub: 'u1' } } as never;
    const calls = [
      mutations.create({} as never, noTenant),
      mutations.update(noTenant, 'e', {}),
      withdrawCtrl.withdraw(noTenant, 'e', { reason: 'r' } as never),
      mutations.transfer(noTenant, 'e', {} as never),
      mutations.complete(noTenant, 'e'),
      mutations.delete(noTenant, 'e'),
      bulk.bulkEnroll({ enrollments: [] } as never, noTenant),
      bulk.bulkEnrollStudents({ studentIds: [] } as never, noTenant),
      bulk.promote(noTenant, {} as never),
      bulk.batchPromote(noTenant, { enrollmentIds: [] } as never),
      batchWithdraw.batchWithdraw(noTenant, { enrollmentIds: [] } as never),
    ];
    for (const call of calls) {
      await expect(call).rejects.toBeInstanceOf(ForbiddenException);
    }
    for (const name of SVC) expect(svc[name]).not.toHaveBeenCalled();
  });
});
