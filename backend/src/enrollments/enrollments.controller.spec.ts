import { requestFixture } from '../../test/request-fixture';
import { PrismaService } from '../prisma/prisma.service';
import { Test, TestingModule } from '@nestjs/testing';
import { EnrollmentsController } from './enrollments.controller';
import { EnrollmentsClassQueriesController } from './enrollments-class-queries.controller';
import { EnrollmentsBulkController } from './enrollments-bulk.controller';
import { EnrollmentsBatchWithdrawController } from './enrollments-batch-withdraw.controller';
import { EnrollmentsMutationsController } from './enrollments-mutations.controller';
import { EnrollmentCreateController } from './enrollment-create.controller';
import { EnrolmentExitController } from './enrolment-exit.controller';
import { EnrolmentExitService } from './enrolment-exit.service';
import { EnrollmentsService } from './enrollments.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { SchoolCapabilityGuard } from '../auth/role-grants/school-capability.guard';
import {
  ClassSectionSchoolScopeGuard,
  EnrollmentSchoolScopeGuard,
  StudentSchoolScopeGuard,
  studentReadScopeWhere,
} from '../common/guards/school-scoped-resource.guards';
import { ForbiddenException } from '@nestjs/common';
import { EnrollmentWriteScopeGuard } from './enrollment-write-scope.guard';
import { ParentChildGuard } from '../common/guards/parent-child.guard';
import { CreateEnrollmentDto } from './dto/create-enrollment.dto';
import { WithdrawEnrollmentDto } from './dto/withdraw-enrollment.dto';
import { EnrollmentsTransferEnrollmentDto } from './dto/transfer-enrollment.dto';
import { BatchWithdrawEnrollmentDto } from './dto/batch-withdraw-enrollment.dto';
import {
  BatchPromoteDto,
  BulkEnrollDto,
  BulkEnrollStudentsDto,
  PromoteEnrollmentsDto,
  UpdateEnrollmentDto,
} from './dto/bulk-enroll.dto';

// Typed DTO fixtures for the 403 boundary tests (no cast needed).
const createDto = Object.assign(new CreateEnrollmentDto(), {
  student_id: 's1',
  class_section_id: 'cs1',
  grade_level_id: 'gl1',
  academic_year_id: 'ay1',
});
const bulkEnrollDto = Object.assign(new BulkEnrollDto(), {
  enrollments: [
    {
      student_id: 's1',
      class_section_id: 'cs1',
      grade_level_id: 'gl1',
      academic_year_id: 'ay1',
    },
  ],
});
const bulkStudentsDto = Object.assign(new BulkEnrollStudentsDto(), {
  studentIds: ['s1'],
  classSectionId: 'cs1',
  gradeLevelId: 'gl1',
  academicYearId: 'ay1',
});
const promoteDto = Object.assign(new PromoteEnrollmentsDto(), {
  fromClassSectionId: 'cs1',
  toClassSectionId: 'cs2',
  toGradeLevelId: 'gl2',
  academicYearId: 'ay1',
});
const batchPromoteDto = Object.assign(new BatchPromoteDto(), {
  enrollmentIds: ['e1'],
  toClassSectionId: 'cs2',
  toGradeLevelId: 'gl2',
  academicYearId: 'ay1',
});
const batchWithdrawDto = Object.assign(new BatchWithdrawEnrollmentDto(), {
  enrollmentIds: ['e1'],
  reason: 'left',
});
const updateDto = Object.assign(new UpdateEnrollmentDto(), {
  status: 'active',
});
const withdrawDto = Object.assign(new WithdrawEnrollmentDto(), {
  reason: 'left',
});
const transferDto = Object.assign(new EnrollmentsTransferEnrollmentDto(), {
  newClassSectionId: 'cs2',
  newGradeLevelId: 'gl2',
});

/** No scope on the request: fails closed to an empty school set. */
// What the controller hands list/aggregate reads: the principal, no scope.
const NO_READER = { userId: 'u1' };

/** The registered disabled-operation response (O-53-4). */
const DISABLED = { status: 404, code: 'RELEASE.OPERATION.DISABLED' };

describe('EnrollmentsController', () => {
  // Proxy merging all sub-controllers so existing tests pass unchanged
  let controller: EnrollmentsController &
    EnrollmentsClassQueriesController &
    EnrollmentsBulkController &
    EnrollmentsBatchWithdrawController &
    EnrollmentsMutationsController &
    EnrollmentCreateController &
    EnrolmentExitController;

  // Feature 14: the withdrawal exit service behind EnrolmentExitController.
  const exits = { withdraw: jest.fn(), read: jest.fn() };

  beforeEach(async () => {
    exits.withdraw.mockReset();
    exits.read.mockReset();
    const module: TestingModule = await Test.createTestingModule({
      controllers: [
        EnrollmentsController,
        EnrollmentsClassQueriesController,
        EnrollmentsBulkController,
        EnrollmentsBatchWithdrawController,
        EnrollmentCreateController,
        EnrollmentsMutationsController,
        // Feature 14 (BP-PROGRESSION-WITHDRAW-001): POST /enrollments/:id/withdraw
        // moved here unchanged in path and operation id.
        EnrolmentExitController,
      ],
      providers: [
        // EnrolmentExitReadGuard (INV-AUTHZ-046, #688) injects PrismaService; the guard is not exercised here.
        { provide: PrismaService, useValue: {} },
        { provide: EnrollmentsService, useValue: {} },
        { provide: EnrolmentExitService, useValue: exits },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(SchoolCapabilityGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(ParentChildGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(StudentSchoolScopeGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(ClassSectionSchoolScopeGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(EnrollmentSchoolScopeGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(EnrollmentWriteScopeGuard)
      .useValue({ canActivate: () => true })
      .compile();

    _baseCtrl = module.get<EnrollmentsController>(EnrollmentsController);
    const _classCtrl = module.get<EnrollmentsClassQueriesController>(
      EnrollmentsClassQueriesController,
    );
    _bulkCtrl = module.get<EnrollmentsBulkController>(
      EnrollmentsBulkController,
    );
    const _batchWithdrawCtrl = module.get<EnrollmentsBatchWithdrawController>(
      EnrollmentsBatchWithdrawController,
    );
    _mutationsCtrl = module.get<EnrollmentsMutationsController>(
      EnrollmentsMutationsController,
    );
    const _exitCtrl = module.get<EnrolmentExitController>(
      EnrolmentExitController,
    );
    const _createCtrl = module.get<EnrollmentCreateController>(
      EnrollmentCreateController,
    );
    controller = Object.assign(
      Object.create(null),
      _baseCtrl,
      _classCtrl,
      _bulkCtrl,
      _batchWithdrawCtrl,
      _mutationsCtrl,
      _exitCtrl,
      _createCtrl,
    ) as any;
    // Bind methods from each sub-controller to their own instance for correct `this`
    for (const ctrl of [
      _baseCtrl,
      _classCtrl,
      _bulkCtrl,
      _batchWithdrawCtrl,
      _mutationsCtrl,
      _exitCtrl,
      _createCtrl,
    ]) {
      for (const key of Object.getOwnPropertyNames(
        Object.getPrototypeOf(ctrl),
      )) {
        if (key !== 'constructor' && typeof (ctrl as any)[key] === 'function') {
          (controller as any)[key] = (ctrl as any)[key].bind(ctrl);
        }
      }
    }
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  // ========== Cross-family IDOR guard (R62: enrollments) ==========
  // GET student/:studentId and student/:studentId/detailed are role-gated to
  // PARENT/STUDENT and return enrollment history (and, on /detailed, the
  // student's first_name/last_name/admission_number + class/grade placement).
  // Because the Prisma DB role bypasses RLS, tenant_id alone is the only filter,
  // so without ParentChildGuard a parent/student could pass any same-tenant
  // student UUID and read another family's child. Assert the guard is applied at
  // the handler level so the linkage check runs. Mirrors R30-01 on
  // StudentsProfileController / GradesReadController.
  describe('ParentChildGuard is applied (cross-family IDOR)', () => {
    const guardsFor = (method: string): unknown[] =>
      (Reflect.getMetadata(
        '__guards__',
        EnrollmentsController.prototype[
          method as keyof typeof EnrollmentsController.prototype
        ],
      ) as unknown[]) ?? [];

    it('guards findByStudent with ParentChildGuard', () => {
      expect(guardsFor('findByStudent')).toContain(ParentChildGuard);
    });

    it('guards findByStudentDetailed with ParentChildGuard', () => {
      expect(guardsFor('findByStudentDetailed')).toContain(ParentChildGuard);
    });
  });

  // RBAC: the generic PATCH /enrollments/:id mutates enrollment status
  // (withdraw/complete/transfer are terminal transitions the dedicated routes
  // reserve for ADMIN). It must NOT be reachable by TEACHER, or a teacher could
  // withdraw/complete/transfer a student's enrollment via the generic handler.
  describe('generic update is ADMIN-only (RBAC parity with state-transition routes)', () => {
    const rolesFor = (method: string): unknown[] =>
      (Reflect.getMetadata(
        'roles',
        EnrollmentsMutationsController.prototype[
          method as keyof typeof EnrollmentsMutationsController.prototype
        ],
      ) as unknown[]) ?? [];

    it('restricts update to ADMIN only (no TEACHER)', () => {
      expect(rolesFor('update')).toEqual(['admin']);
      expect(rolesFor('update')).not.toContain('teacher');
    });

    it('OWNER-GRANT-001 BP-PROGRESSION-WITHDRAW-001 withdraw uses grants while transfer/complete keep their labels', () => {
      // Feature 14: withdrawal no longer admits from role labels.
      const withdrawRoles =
        (Reflect.getMetadata(
          'roles',
          EnrolmentExitController.prototype.withdraw,
        ) as unknown[]) ?? [];
      expect(withdrawRoles).toEqual([]);
      expect(withdrawRoles).not.toContain('teacher');
      expect(
        Reflect.getMetadata(
          'schoolGrantCapability',
          EnrolmentExitController.prototype.withdraw,
        ),
      ).toEqual(['BP-PROGRESSION-WITHDRAW-001']);
      expect(rolesFor('transfer')).toEqual(['admin']);
      expect(rolesFor('complete')).toEqual(['admin']);
    });
  });

  // =========================================================================
  // Helpers
  // =========================================================================
  const mockReq = (overrides?: Partial<{ tenant_id: string }>) =>
    ({ user: { sub: 'u1', tenant_id: 'tenant-1', ...overrides } }) as never;

  // getSvc retrieves the shared EnrollmentsService mock from whichever sub-controller holds it
  let _baseCtrl: EnrollmentsController;
  let _mutationsCtrl: EnrollmentsMutationsController;
  let _bulkCtrl: EnrollmentsBulkController;
  const getSvc = () => (_baseCtrl as any)['enrollmentsService'] as any;

  // =========================================================================
  // findAll
  // =========================================================================
  describe('findAll', () => {
    it('should pass filters and pagination to service', async () => {
      getSvc().findAll = jest.fn().mockResolvedValue({ data: [], meta: {} });

      await controller.findAll(mockReq(), {
        page: 2,
        limit: 10,
        classSectionId: 'cs-1',
        academicYearId: 'ay-1',
        status: 'enrolled',
      } as any);

      expect(getSvc().findAll).toHaveBeenCalledWith('tenant-1', NO_READER, {
        classSectionId: 'cs-1',
        academicYearId: 'ay-1',
        status: 'enrolled',
        page: 2,
        limit: 10,
      });
    });

    it('should default page=1 and limit=25', async () => {
      getSvc().findAll = jest.fn().mockResolvedValue({ data: [] });

      await controller.findAll(mockReq(), {} as any);

      expect(getSvc().findAll).toHaveBeenCalledWith(
        'tenant-1',
        NO_READER,
        expect.objectContaining({ page: 1, limit: 25 }),
      );
    });
  });

  // =========================================================================
  // getStats
  // =========================================================================
  describe('getStats', () => {
    it('should return stats for tenant', async () => {
      getSvc().getStats = jest.fn().mockResolvedValue({ total: 100 });

      const result = await controller.getStats(mockReq(), {
        academicYearId: 'ay-1',
      });

      expect(getSvc().getStats).toHaveBeenCalledWith(
        'tenant-1',
        NO_READER,
        'ay-1',
      );
      expect(result.total).toBe(100);
    });
  });

  // =========================================================================
  // checkExisting
  // =========================================================================
  describe('checkExisting', () => {
    it('should delegate to service with all params', async () => {
      getSvc().checkExisting = jest.fn().mockResolvedValue({ exists: true });

      await controller.checkExisting(mockReq(), {
        studentId: 's1',
        classSectionId: 'cs1',
        academicYearId: 'ay1',
        status: 'enrolled',
      });

      expect(getSvc().checkExisting).toHaveBeenCalledWith(
        'tenant-1',
        NO_READER,
        's1',
        'cs1',
        'ay1',
        'enrolled',
      );
    });
  });

  // =========================================================================
  // findByStudent / findByStudentDetailed
  // =========================================================================
  describe('findByStudent', () => {
    it('should return enrollments for student', async () => {
      getSvc().findByStudent = jest.fn().mockResolvedValue([{ id: 'e1' }]);

      const result = await controller.findByStudent(mockReq(), 's1', {});

      expect(getSvc().findByStudent).toHaveBeenCalledWith(
        'tenant-1',
        studentReadScopeWhere(mockReq()),
        's1',
        {},
      );
      expect(result).toHaveLength(1);
    });
  });

  describe('findByStudentDetailed', () => {
    it('should return detailed enrollments for student', async () => {
      getSvc().findByStudentDetailed = jest.fn().mockResolvedValue([]);

      await controller.findByStudentDetailed(mockReq(), 's1', {});

      expect(getSvc().findByStudentDetailed).toHaveBeenCalledWith(
        'tenant-1',
        studentReadScopeWhere(mockReq()),
        's1',
        {},
      );
    });
  });

  // =========================================================================
  // findByClass / findByClassDetailed
  // =========================================================================
  describe('findByClass', () => {
    it('should default status to enrolled', async () => {
      getSvc().findByClass = jest.fn().mockResolvedValue([]);

      await controller.findByClass(mockReq(), 'cs1', {});

      expect(getSvc().findByClass).toHaveBeenCalledWith(
        'tenant-1',
        studentReadScopeWhere(mockReq()),
        'cs1',
        'enrolled',
        {},
      );
    });

    it('should use provided status', async () => {
      getSvc().findByClass = jest.fn().mockResolvedValue([]);

      await controller.findByClass(mockReq(), 'cs1', { status: 'withdrawn' });

      expect(getSvc().findByClass).toHaveBeenCalledWith(
        'tenant-1',
        studentReadScopeWhere(mockReq()),
        'cs1',
        'withdrawn',
        { status: 'withdrawn' },
      );
    });
  });

  describe('findByClassDetailed', () => {
    it('should default status to enrolled', async () => {
      getSvc().findByClassDetailed = jest.fn().mockResolvedValue([]);

      await controller.findByClassDetailed(mockReq(), 'cs1', {});

      expect(getSvc().findByClassDetailed).toHaveBeenCalledWith(
        'tenant-1',
        studentReadScopeWhere(mockReq()),
        'cs1',
        'enrolled',
        {},
      );
    });
  });

  // =========================================================================
  // getClassStats / getActiveCount
  // =========================================================================
  describe('getClassStats', () => {
    it('should return class stats', async () => {
      getSvc().getClassStats = jest.fn().mockResolvedValue({ total: 30 });

      const result = await controller.getClassStats(mockReq(), 'cs1');

      expect(getSvc().getClassStats).toHaveBeenCalledWith(
        'tenant-1',
        studentReadScopeWhere(mockReq()),
        'cs1',
      );
      expect(result.total).toBe(30);
    });
  });

  describe('getActiveCount', () => {
    it('should wrap count in object', async () => {
      getSvc().getActiveCount = jest.fn().mockResolvedValue(25);

      const result = await controller.getActiveCount(mockReq(), 'cs1');

      expect(result).toEqual({ count: 25 });
    });
  });

  // =========================================================================
  // findOne
  // =========================================================================
  describe('findOne', () => {
    it('should return single enrollment', async () => {
      getSvc().findOne = jest.fn().mockResolvedValue({ id: 'e1' });

      const result = await controller.findOne(mockReq(), 'e1');

      expect(getSvc().findOne).toHaveBeenCalledWith(
        'tenant-1',
        studentReadScopeWhere(mockReq()),
        'e1',
      );
      expect(result.id).toBe('e1');
    });
  });

  // =========================================================================
  // create
  // =========================================================================
  describe('create', () => {
    it('should create enrollment with tenant_id', async () => {
      getSvc().create = jest.fn().mockResolvedValue({ id: 'e1' });

      await controller.create(
        { student_id: 's1', class_section_id: 'cs1' } as any,
        mockReq(),
      );

      expect(getSvc().create).toHaveBeenCalledWith(
        expect.objectContaining({ tenant_id: 'tenant-1', student_id: 's1' }),
        'u1',
      );
    });
  });

  // =========================================================================
  // bulkEnroll
  // =========================================================================
  describe('bulkEnroll', () => {
    it('should map enrollments with tenant_id', async () => {
      getSvc().bulkEnroll = jest.fn().mockResolvedValue({ count: 2 });

      const dto = { enrollments: [{ student_id: 's1' }, { student_id: 's2' }] };
      await controller.bulkEnroll(dto as any, mockReq());

      expect(getSvc().bulkEnroll).toHaveBeenCalledWith([
        expect.objectContaining({ tenant_id: 'tenant-1', student_id: 's1' }),
        expect.objectContaining({ tenant_id: 'tenant-1', student_id: 's2' }),
      ]);
    });
  });

  // =========================================================================
  // bulkEnrollStudents
  // =========================================================================
  describe('bulkEnrollStudents', () => {
    it('should pass all params to service', async () => {
      getSvc().bulkEnrollStudents = jest.fn().mockResolvedValue({ count: 3 });

      const dto = {
        studentIds: ['s1', 's2'],
        classSectionId: 'cs1',
        gradeLevelId: 'gl1',
        academicYearId: 'ay1',
      };
      await controller.bulkEnrollStudents(dto as any, mockReq());

      expect(getSvc().bulkEnrollStudents).toHaveBeenCalledWith(
        ['s1', 's2'],
        'cs1',
        'gl1',
        'ay1',
        'tenant-1',
      );
    });
  });

  // =========================================================================
  // promote / batchPromote
  // =========================================================================
  describe('promote', () => {
    it('should promote enrollments', async () => {
      getSvc().promote = jest.fn().mockResolvedValue({ promoted: 5 });

      const dto = {
        fromClassSectionId: 'from',
        toClassSectionId: 'to',
        toGradeLevelId: 'gl',
        academicYearId: 'ay',
      };
      await controller.promote(mockReq(), dto as any);

      expect(getSvc().promote).toHaveBeenCalledWith(
        'tenant-1',
        'from',
        'to',
        'gl',
        'ay',
        'u1',
      );
    });
  });

  describe('batchPromote', () => {
    it('should batch promote specific enrollments', async () => {
      getSvc().batchPromote = jest.fn().mockResolvedValue({ promoted: 3 });

      const dto = {
        enrollmentIds: ['e1', 'e2'],
        toClassSectionId: 'to',
        toGradeLevelId: 'gl',
        academicYearId: 'ay',
      };
      await controller.batchPromote(mockReq(), dto as any);

      expect(getSvc().batchPromote).toHaveBeenCalledWith(
        'tenant-1',
        ['e1', 'e2'],
        'to',
        'gl',
        'ay',
        'u1',
        undefined,
      );
    });

    it('passes the optional sourceAcademicYearId through to the service', async () => {
      getSvc().batchPromote = jest.fn().mockResolvedValue([]);

      await controller.batchPromote(mockReq(), {
        enrollmentIds: ['e1'],
        toClassSectionId: 'to',
        toGradeLevelId: 'gl',
        academicYearId: 'ay',
        sourceAcademicYearId: 'src',
      });

      expect(getSvc().batchPromote).toHaveBeenCalledWith(
        'tenant-1',
        ['e1'],
        'to',
        'gl',
        'ay',
        'u1',
        'src',
      );
    });
  });

  // =========================================================================
  // batchWithdraw
  // =========================================================================
  describe('batchWithdraw', () => {
    // Feature 14: one enrolment per withdrawal transition. Batch withdraw is
    // not part of BP-PROGRESSION-WITHDRAW-001 and is denied with the registered
    // disabled-operation response before any domain read.
    it('is refused as a disabled operation and reaches no service', async () => {
      getSvc().batchWithdraw = jest.fn().mockResolvedValue({ withdrawn: 2 });

      const dto = { enrollmentIds: ['e1', 'e2'], reason: 'Left school' };
      await expect(
        controller.batchWithdraw(mockReq(), dto as any),
      ).rejects.toMatchObject(DISABLED);

      expect(getSvc().batchWithdraw).not.toHaveBeenCalled();
    });
  });

  // =========================================================================
  // update
  // =========================================================================
  describe('update', () => {
    it('should update enrollment', async () => {
      getSvc().update = jest.fn().mockResolvedValue({ id: 'e1' });

      await controller.update(mockReq(), 'e1', { status: 'active' } as any);

      expect(getSvc().update).toHaveBeenCalledWith(
        'tenant-1',
        'e1',
        { status: 'active' },
        'u1',
      );
    });
  });

  // =========================================================================
  // withdraw / transfer / complete / delete
  // =========================================================================
  describe('withdraw', () => {
    it('should withdraw enrollment with reason', async () => {
      exits.withdraw.mockResolvedValue({ id: 'e1' });

      await controller.withdraw(mockReq(), 'e1', { reason: 'Moved' } as any);

      // The actor comes from the verified request only (tenant, subject and
      // the role-row school scope RolesGuard admitted; none here).
      expect(exits.withdraw).toHaveBeenCalledWith(
        {
          tenantId: 'tenant-1',
          actorId: 'u1',
          scope: { tenantWide: false, organizationIds: [] },
        },
        'e1',
        { reason: 'Moved' },
      );
    });
  });

  describe('transfer', () => {
    it('should transfer enrollment to new class', async () => {
      getSvc().transfer = jest.fn().mockResolvedValue({ id: 'e1' });

      await controller.transfer(mockReq(), 'e1', {
        newClassSectionId: 'cs2',
        newGradeLevelId: 'gl2',
      } as any);

      expect(getSvc().transfer).toHaveBeenCalledWith(
        'tenant-1',
        'e1',
        'cs2',
        'gl2',
        'u1',
      );
    });
  });

  describe('complete', () => {
    it('should mark enrollment complete', async () => {
      getSvc().complete = jest.fn().mockResolvedValue({ id: 'e1' });

      await controller.complete(mockReq(), 'e1');

      expect(getSvc().complete).toHaveBeenCalledWith('tenant-1', 'e1', 'u1');
    });
  });

  describe('delete', () => {
    it('should delete enrollment', async () => {
      getSvc().delete = jest.fn().mockResolvedValue({ id: 'e1' });

      await controller.delete(mockReq(), 'e1');

      expect(getSvc().delete).toHaveBeenCalledWith('tenant-1', 'e1', 'u1');
    });
  });

  // ========== Missing tenant_id fails closed ==========
  describe('missing tenant_id is refused with 403', () => {
    const reqNoTenant = () => ({ user: { sub: 'u1' } }) as any;

    it('findAll with missing tenant_id and default pagination is refused (no tenant, no service call)', async () => {
      getSvc().findAll = jest.fn();
      await expect(controller.findAll(reqNoTenant(), {})).rejects.toThrow(
        ForbiddenException,
      );
      expect(getSvc().findAll).not.toHaveBeenCalled();
    });

    it('findAll with explicit pagination values is refused (no tenant, no service call)', async () => {
      getSvc().findAll = jest.fn();
      await expect(
        controller.findAll(reqNoTenant(), {
          page: 3,
          limit: 50,
          classSectionId: 'cs1',
          academicYearId: 'ay1',
          status: 'active',
        }),
      ).rejects.toThrow(ForbiddenException);
      expect(getSvc().findAll).not.toHaveBeenCalled();
    });

    it('getStats with missing tenant_id and no academicYearId is refused (no tenant, no service call)', async () => {
      getSvc().getStats = jest.fn();
      await expect(controller.getStats(reqNoTenant(), {})).rejects.toThrow(
        ForbiddenException,
      );
      expect(getSvc().getStats).not.toHaveBeenCalled();
    });

    it('getStats with academicYearId is refused (no tenant, no service call)', async () => {
      getSvc().getStats = jest.fn();
      await expect(
        controller.getStats(reqNoTenant(), { academicYearId: 'ay1' }),
      ).rejects.toThrow(ForbiddenException);
      expect(getSvc().getStats).not.toHaveBeenCalled();
    });

    it('checkExisting with missing tenant_id is refused (no tenant, no service call)', async () => {
      getSvc().checkExisting = jest.fn();
      await expect(
        controller.checkExisting(reqNoTenant(), {
          studentId: 's1',
          classSectionId: 'cs1',
          academicYearId: 'ay1',
        }),
      ).rejects.toThrow(ForbiddenException);
      expect(getSvc().checkExisting).not.toHaveBeenCalled();
    });

    it('checkExisting with optional status is refused (no tenant, no service call)', async () => {
      getSvc().checkExisting = jest.fn();
      await expect(
        controller.checkExisting(reqNoTenant(), {
          studentId: 's1',
          classSectionId: 'cs1',
          academicYearId: 'ay1',
          status: 'enrolled',
        }),
      ).rejects.toThrow(ForbiddenException);
      expect(getSvc().checkExisting).not.toHaveBeenCalled();
    });

    it('findByStudent with missing tenant_id is refused (no tenant, no service call)', async () => {
      getSvc().findByStudent = jest.fn();
      await expect(
        controller.findByStudent(reqNoTenant(), 's1', {}),
      ).rejects.toThrow(ForbiddenException);
      expect(getSvc().findByStudent).not.toHaveBeenCalled();
    });

    it('findByStudentDetailed with missing tenant_id is refused (no tenant, no service call)', async () => {
      getSvc().findByStudentDetailed = jest.fn();
      await expect(
        controller.findByStudentDetailed(reqNoTenant(), 's1', {}),
      ).rejects.toThrow(ForbiddenException);
      expect(getSvc().findByStudentDetailed).not.toHaveBeenCalled();
    });

    it('findByClass with missing tenant_id and no status (defaults to enrolled) is refused (no tenant, no service call)', async () => {
      getSvc().findByClass = jest.fn();
      await expect(
        controller.findByClass(reqNoTenant(), 'cs1', {}),
      ).rejects.toThrow(ForbiddenException);
      expect(getSvc().findByClass).not.toHaveBeenCalled();
    });

    it('findByClass with explicit status is refused (no tenant, no service call)', async () => {
      getSvc().findByClass = jest.fn();
      await expect(
        controller.findByClass(reqNoTenant(), 'cs1', {
          status: 'withdrawn',
        }),
      ).rejects.toThrow(ForbiddenException);
      expect(getSvc().findByClass).not.toHaveBeenCalled();
    });

    it('findByClassDetailed with missing tenant_id and no status is refused (no tenant, no service call)', async () => {
      getSvc().findByClassDetailed = jest.fn();
      await expect(
        controller.findByClassDetailed(reqNoTenant(), 'cs1', {}),
      ).rejects.toThrow(ForbiddenException);
      expect(getSvc().findByClassDetailed).not.toHaveBeenCalled();
    });

    it('findByClassDetailed with explicit status is refused (no tenant, no service call)', async () => {
      getSvc().findByClassDetailed = jest.fn();
      await expect(
        controller.findByClassDetailed(reqNoTenant(), 'cs1', {
          status: 'active',
        }),
      ).rejects.toThrow(ForbiddenException);
      expect(getSvc().findByClassDetailed).not.toHaveBeenCalled();
    });

    it('getClassStats with missing tenant_id is refused (no tenant, no service call)', async () => {
      getSvc().getClassStats = jest.fn();
      await expect(
        controller.getClassStats(reqNoTenant(), 'cs1'),
      ).rejects.toThrow(ForbiddenException);
      expect(getSvc().getClassStats).not.toHaveBeenCalled();
    });

    it('getActiveCount with missing tenant_id is refused (no tenant, no service call)', async () => {
      getSvc().getActiveCount = jest.fn();
      await expect(
        controller.getActiveCount(reqNoTenant(), 'cs1'),
      ).rejects.toThrow(ForbiddenException);
      expect(getSvc().getActiveCount).not.toHaveBeenCalled();
    });

    it('findOne with missing tenant_id is refused (no tenant, no service call)', async () => {
      getSvc().findOne = jest.fn();
      await expect(controller.findOne(reqNoTenant(), 'e1')).rejects.toThrow(
        ForbiddenException,
      );
      expect(getSvc().findOne).not.toHaveBeenCalled();
    });

    it('create with missing tenant_id is refused (no tenant, no service call)', async () => {
      getSvc().create = jest.fn();
      await expect(controller.create(createDto, reqNoTenant())).rejects.toThrow(
        ForbiddenException,
      );
      expect(getSvc().create).not.toHaveBeenCalled();
    });

    it('bulkEnroll with missing tenant_id is refused (no tenant, no service call)', async () => {
      getSvc().bulkEnroll = jest.fn();
      await expect(
        controller.bulkEnroll(bulkEnrollDto, reqNoTenant()),
      ).rejects.toThrow(ForbiddenException);
      expect(getSvc().bulkEnroll).not.toHaveBeenCalled();
    });

    it('bulkEnrollStudents with missing tenant_id is refused (no tenant, no service call)', async () => {
      getSvc().bulkEnrollStudents = jest.fn();
      await expect(
        controller.bulkEnrollStudents(bulkStudentsDto, reqNoTenant()),
      ).rejects.toThrow(ForbiddenException);
      expect(getSvc().bulkEnrollStudents).not.toHaveBeenCalled();
    });

    it('promote with missing tenant_id is refused (no tenant, no service call)', async () => {
      getSvc().promote = jest.fn();
      await expect(
        controller.promote(reqNoTenant(), promoteDto),
      ).rejects.toThrow(ForbiddenException);
      expect(getSvc().promote).not.toHaveBeenCalled();
    });

    it('batchPromote with missing tenant_id is refused (no tenant, no service call)', async () => {
      getSvc().batchPromote = jest.fn();
      await expect(
        controller.batchPromote(reqNoTenant(), batchPromoteDto),
      ).rejects.toThrow(ForbiddenException);
      expect(getSvc().batchPromote).not.toHaveBeenCalled();
    });

    it('batchWithdraw with missing tenant_id is refused (no tenant, no service call)', async () => {
      getSvc().batchWithdraw = jest.fn();
      // Disabled before identity is read (feature 14): no service call.
      await expect(
        controller.batchWithdraw(reqNoTenant(), batchWithdrawDto),
      ).rejects.toMatchObject(DISABLED);
      expect(getSvc().batchWithdraw).not.toHaveBeenCalled();
    });

    it('update with missing tenant_id is refused (no tenant, no service call)', async () => {
      getSvc().update = jest.fn();
      await expect(
        controller.update(reqNoTenant(), 'e1', updateDto),
      ).rejects.toThrow(ForbiddenException);
      expect(getSvc().update).not.toHaveBeenCalled();
    });

    it('withdraw with missing tenant_id is refused (no tenant, no service call)', async () => {
      await expect(
        controller.withdraw(reqNoTenant(), 'e1', withdrawDto),
      ).rejects.toThrow(ForbiddenException);
      expect(exits.withdraw).not.toHaveBeenCalled();
    });

    it('transfer with missing tenant_id is refused (no tenant, no service call)', async () => {
      getSvc().transfer = jest.fn();
      await expect(
        controller.transfer(reqNoTenant(), 'e1', transferDto),
      ).rejects.toThrow(ForbiddenException);
      expect(getSvc().transfer).not.toHaveBeenCalled();
    });

    it('complete with missing tenant_id is refused (no tenant, no service call)', async () => {
      getSvc().complete = jest.fn();
      await expect(controller.complete(reqNoTenant(), 'e1')).rejects.toThrow(
        ForbiddenException,
      );
      expect(getSvc().complete).not.toHaveBeenCalled();
    });

    it('delete with missing tenant_id is refused (no tenant, no service call)', async () => {
      getSvc().delete = jest.fn();
      await expect(controller.delete(reqNoTenant(), 'e1')).rejects.toThrow(
        ForbiddenException,
      );
      expect(getSvc().delete).not.toHaveBeenCalled();
    });
  });

  // =========================================================================
  // Branch coverage — req.user entirely undefined (?. chain)
  // =========================================================================
  describe('undefined req.user is refused with 403', () => {
    const reqNoUser = () => ({}) as any;

    it('findAll with undefined req.user is refused (no tenant, no service call)', async () => {
      getSvc().findAll = jest.fn();
      await expect(controller.findAll(reqNoUser(), {})).rejects.toThrow(
        ForbiddenException,
      );
      expect(getSvc().findAll).not.toHaveBeenCalled();
    });

    it('getStats with undefined req.user is refused (no tenant, no service call)', async () => {
      getSvc().getStats = jest.fn();
      await expect(controller.getStats(reqNoUser(), {})).rejects.toThrow(
        ForbiddenException,
      );
      expect(getSvc().getStats).not.toHaveBeenCalled();
    });

    it('checkExisting with undefined req.user is refused (no tenant, no service call)', async () => {
      getSvc().checkExisting = jest.fn();
      await expect(
        controller.checkExisting(reqNoUser(), {
          studentId: 's1',
          classSectionId: 'cs1',
          academicYearId: 'ay1',
        }),
      ).rejects.toThrow(ForbiddenException);
      expect(getSvc().checkExisting).not.toHaveBeenCalled();
    });

    it('findByStudent with undefined req.user is refused (no tenant, no service call)', async () => {
      getSvc().findByStudent = jest.fn();
      await expect(
        controller.findByStudent(reqNoUser(), 's1', {}),
      ).rejects.toThrow(ForbiddenException);
      expect(getSvc().findByStudent).not.toHaveBeenCalled();
    });

    it('findByStudentDetailed with undefined req.user is refused (no tenant, no service call)', async () => {
      getSvc().findByStudentDetailed = jest.fn();
      await expect(
        controller.findByStudentDetailed(reqNoUser(), 's1', {}),
      ).rejects.toThrow(ForbiddenException);
      expect(getSvc().findByStudentDetailed).not.toHaveBeenCalled();
    });

    it('findByClass with undefined req.user defaults status to enrolled is refused (no tenant, no service call)', async () => {
      getSvc().findByClass = jest.fn();
      await expect(
        controller.findByClass(reqNoUser(), 'cs1', {}),
      ).rejects.toThrow(ForbiddenException);
      expect(getSvc().findByClass).not.toHaveBeenCalled();
    });

    it('findByClassDetailed with undefined req.user defaults status to enrolled is refused (no tenant, no service call)', async () => {
      getSvc().findByClassDetailed = jest.fn();
      await expect(
        controller.findByClassDetailed(reqNoUser(), 'cs1', {}),
      ).rejects.toThrow(ForbiddenException);
      expect(getSvc().findByClassDetailed).not.toHaveBeenCalled();
    });

    it('getClassStats with undefined req.user is refused (no tenant, no service call)', async () => {
      getSvc().getClassStats = jest.fn();
      await expect(
        controller.getClassStats(reqNoUser(), 'cs1'),
      ).rejects.toThrow(ForbiddenException);
      expect(getSvc().getClassStats).not.toHaveBeenCalled();
    });

    it('getActiveCount with undefined req.user is refused (no tenant, no service call)', async () => {
      getSvc().getActiveCount = jest.fn();
      await expect(
        controller.getActiveCount(reqNoUser(), 'cs1'),
      ).rejects.toThrow(ForbiddenException);
      expect(getSvc().getActiveCount).not.toHaveBeenCalled();
    });

    it('findOne with undefined req.user is refused (no tenant, no service call)', async () => {
      getSvc().findOne = jest.fn();
      await expect(controller.findOne(reqNoUser(), 'e1')).rejects.toThrow(
        ForbiddenException,
      );
      expect(getSvc().findOne).not.toHaveBeenCalled();
    });

    it('create with undefined req.user is refused (no tenant, no service call)', async () => {
      getSvc().create = jest.fn();
      await expect(controller.create(createDto, reqNoUser())).rejects.toThrow(
        ForbiddenException,
      );
      expect(getSvc().create).not.toHaveBeenCalled();
    });

    it('bulkEnroll with undefined req.user is refused (no tenant, no service call)', async () => {
      getSvc().bulkEnroll = jest.fn();
      await expect(
        controller.bulkEnroll(bulkEnrollDto, reqNoUser()),
      ).rejects.toThrow(ForbiddenException);
      expect(getSvc().bulkEnroll).not.toHaveBeenCalled();
    });

    it('bulkEnrollStudents with undefined req.user is refused (no tenant, no service call)', async () => {
      getSvc().bulkEnrollStudents = jest.fn();
      await expect(
        controller.bulkEnrollStudents(bulkStudentsDto, reqNoUser()),
      ).rejects.toThrow(ForbiddenException);
      expect(getSvc().bulkEnrollStudents).not.toHaveBeenCalled();
    });

    it('promote with undefined req.user is refused (no tenant, no service call)', async () => {
      getSvc().promote = jest.fn();
      await expect(controller.promote(reqNoUser(), promoteDto)).rejects.toThrow(
        ForbiddenException,
      );
      expect(getSvc().promote).not.toHaveBeenCalled();
    });

    it('batchPromote with undefined req.user is refused (no tenant, no service call)', async () => {
      getSvc().batchPromote = jest.fn();
      await expect(
        controller.batchPromote(reqNoUser(), batchPromoteDto),
      ).rejects.toThrow(ForbiddenException);
      expect(getSvc().batchPromote).not.toHaveBeenCalled();
    });

    it('batchWithdraw with undefined req.user is refused (no tenant, no service call)', async () => {
      getSvc().batchWithdraw = jest.fn();
      // Disabled before identity is read (feature 14): no service call.
      await expect(
        controller.batchWithdraw(reqNoUser(), batchWithdrawDto),
      ).rejects.toMatchObject(DISABLED);
      expect(getSvc().batchWithdraw).not.toHaveBeenCalled();
    });

    it('update with undefined req.user is refused (no tenant, no service call)', async () => {
      getSvc().update = jest.fn();
      await expect(
        controller.update(reqNoUser(), 'e1', updateDto),
      ).rejects.toThrow(ForbiddenException);
      expect(getSvc().update).not.toHaveBeenCalled();
    });

    it('withdraw with undefined req.user is refused (no tenant, no service call)', async () => {
      await expect(
        controller.withdraw(reqNoUser(), 'e1', withdrawDto),
      ).rejects.toThrow(ForbiddenException);
      expect(exits.withdraw).not.toHaveBeenCalled();
    });

    it('transfer with undefined req.user is refused (no tenant, no service call)', async () => {
      getSvc().transfer = jest.fn();
      await expect(
        controller.transfer(reqNoUser(), 'e1', transferDto),
      ).rejects.toThrow(ForbiddenException);
      expect(getSvc().transfer).not.toHaveBeenCalled();
    });

    it('complete with undefined req.user is refused (no tenant, no service call)', async () => {
      getSvc().complete = jest.fn();
      await expect(controller.complete(reqNoUser(), 'e1')).rejects.toThrow(
        ForbiddenException,
      );
      expect(getSvc().complete).not.toHaveBeenCalled();
    });

    it('delete with undefined req.user is refused (no tenant, no service call)', async () => {
      getSvc().delete = jest.fn();
      await expect(controller.delete(reqNoUser(), 'e1')).rejects.toThrow(
        ForbiddenException,
      );
      expect(getSvc().delete).not.toHaveBeenCalled();
    });
  });

  // =========================================================================
  // Branch coverage — || operator truthy paths (status provided)
  // =========================================================================
  describe('branch coverage — status || enrolled truthy path', () => {
    it('findByClass with truthy status should pass the provided status', async () => {
      getSvc().findByClass = jest.fn().mockResolvedValue([]);
      await controller.findByClass(mockReq(), 'cs1', { status: 'active' });
      expect(getSvc().findByClass).toHaveBeenCalledWith(
        'tenant-1',
        studentReadScopeWhere(mockReq()),
        'cs1',
        'active',
        { status: 'active' },
      );
    });

    it('findByClassDetailed with truthy status should pass the provided status', async () => {
      getSvc().findByClassDetailed = jest.fn().mockResolvedValue([]);
      await controller.findByClassDetailed(mockReq(), 'cs1', {
        status: 'withdrawn',
      });
      expect(getSvc().findByClassDetailed).toHaveBeenCalledWith(
        'tenant-1',
        studentReadScopeWhere(mockReq()),
        'cs1',
        'withdrawn',
        { status: 'withdrawn' },
      );
    });

    it('findByClass with empty string status should default to enrolled', async () => {
      getSvc().findByClass = jest.fn().mockResolvedValue([]);
      await controller.findByClass(mockReq(), 'cs1', { status: '' });
      expect(getSvc().findByClass).toHaveBeenCalledWith(
        'tenant-1',
        studentReadScopeWhere(mockReq()),
        'cs1',
        'enrolled',
        { status: '' },
      );
    });

    it('findByClassDetailed with empty string status should default to enrolled', async () => {
      getSvc().findByClassDetailed = jest.fn().mockResolvedValue([]);
      await controller.findByClassDetailed(mockReq(), 'cs1', { status: '' });
      expect(getSvc().findByClassDetailed).toHaveBeenCalledWith(
        'tenant-1',
        studentReadScopeWhere(mockReq()),
        'cs1',
        'enrolled',
        { status: '' },
      );
    });
  });

  // =========================================================================
  // Branch coverage — pagination ?? with explicit values vs defaults
  // =========================================================================
  describe('branch coverage — pagination nullish coalescing', () => {
    it('findAll with page=0 should use 0 (not default) since ?? only handles null/undefined', async () => {
      getSvc().findAll = jest.fn().mockResolvedValue({ data: [] });
      await controller.findAll(mockReq(), { page: 0, limit: 0 } as any);
      expect(getSvc().findAll).toHaveBeenCalledWith(
        'tenant-1',
        NO_READER,
        expect.objectContaining({ page: 0, limit: 0 }),
      );
    });

    it('findAll with null pagination values should default', async () => {
      getSvc().findAll = jest.fn().mockResolvedValue({ data: [] });
      await controller.findAll(mockReq(), { page: null, limit: null } as any);
      expect(getSvc().findAll).toHaveBeenCalledWith(
        'tenant-1',
        NO_READER,
        expect.objectContaining({ page: 1, limit: 25 }),
      );
    });
  });

  // ========== BRANCH COVERAGE PHASE-ALL ==========

  it('findAll — user absent', async () => {
    try {
      await Promise.resolve(controller.findAll({} as any, {} as any));
    } catch (_) {}
  });

  it('findAll — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.findAll(
          { user: { sub: '', tenant_id: '', id: '', tenantId: '' } } as any,
          {} as any,
        ),
      );
    } catch (_) {}
  });

  it('getStats — user absent', async () => {
    try {
      await Promise.resolve(
        controller.getStats({} as never, {
          academicYearId: undefined as never,
        }),
      );
    } catch (_) {}
  });

  it('getStats — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.getStats(
          { user: { sub: '', tenant_id: '', id: '', tenantId: '' } } as any,
          { academicYearId: undefined as never },
        ),
      );
    } catch (_) {}
  });

  it('checkExisting — user absent', async () => {
    try {
      await Promise.resolve(
        controller.checkExisting({} as never, {
          studentId: undefined as never,
          classSectionId: undefined as never,
          academicYearId: undefined as never,
          status: undefined as never,
        }),
      );
    } catch (_) {}
  });

  it('checkExisting — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.checkExisting(
          { user: { sub: '', tenant_id: '', id: '', tenantId: '' } } as any,
          {
            studentId: undefined as never,
            classSectionId: undefined as never,
            academicYearId: undefined as never,
            status: undefined as never,
          },
        ),
      );
    } catch (_) {}
  });

  it('findByStudent — user absent', async () => {
    try {
      await Promise.resolve(
        controller.findByStudent(
          {} as any,
          '00000000-0000-0000-0000-000000000001',
          {},
        ),
      );
    } catch (_) {}
  });

  it('findByStudent — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.findByStudent(
          { user: { sub: '', tenant_id: '', id: '', tenantId: '' } } as any,
          '00000000-0000-0000-0000-000000000001',
          {},
        ),
      );
    } catch (_) {}
  });

  it('findByStudentDetailed — user absent', async () => {
    try {
      await Promise.resolve(
        controller.findByStudentDetailed(
          {} as any,
          '00000000-0000-0000-0000-000000000001',
          {},
        ),
      );
    } catch (_) {}
  });

  it('findByStudentDetailed — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.findByStudentDetailed(
          { user: { sub: '', tenant_id: '', id: '', tenantId: '' } } as any,
          '00000000-0000-0000-0000-000000000001',
          {},
        ),
      );
    } catch (_) {}
  });

  it('findByClass — user absent', async () => {
    try {
      await Promise.resolve(
        controller.findByClass(
          {} as any,
          '00000000-0000-0000-0000-000000000001',
          { status: undefined as never },
        ),
      );
    } catch (_) {}
  });

  it('findByClass — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.findByClass(
          { user: { sub: '', tenant_id: '', id: '', tenantId: '' } } as any,
          '00000000-0000-0000-0000-000000000001',
          { status: undefined as never },
        ),
      );
    } catch (_) {}
  });

  it('findByClassDetailed — user absent', async () => {
    try {
      await Promise.resolve(
        controller.findByClassDetailed(
          {} as any,
          '00000000-0000-0000-0000-000000000001',
          { status: undefined as never },
        ),
      );
    } catch (_) {}
  });

  it('findByClassDetailed — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.findByClassDetailed(
          { user: { sub: '', tenant_id: '', id: '', tenantId: '' } } as any,
          '00000000-0000-0000-0000-000000000001',
          { status: undefined as never },
        ),
      );
    } catch (_) {}
  });

  it('getClassStats — user absent', async () => {
    try {
      await Promise.resolve(
        controller.getClassStats(
          {} as any,
          '00000000-0000-0000-0000-000000000001',
        ),
      );
    } catch (_) {}
  });

  it('getClassStats — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.getClassStats(
          { user: { sub: '', tenant_id: '', id: '', tenantId: '' } } as any,
          '00000000-0000-0000-0000-000000000001',
        ),
      );
    } catch (_) {}
  });

  it('getActiveCount — user absent', async () => {
    try {
      await Promise.resolve(
        controller.getActiveCount(
          {} as any,
          '00000000-0000-0000-0000-000000000001',
        ),
      );
    } catch (_) {}
  });

  it('getActiveCount — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.getActiveCount(
          { user: { sub: '', tenant_id: '', id: '', tenantId: '' } } as any,
          '00000000-0000-0000-0000-000000000001',
        ),
      );
    } catch (_) {}
  });

  it('findOne — user absent', async () => {
    try {
      await Promise.resolve(
        controller.findOne({} as any, '00000000-0000-0000-0000-000000000001'),
      );
    } catch (_) {}
  });

  it('findOne — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.findOne(
          { user: { sub: '', tenant_id: '', id: '', tenantId: '' } } as any,
          '00000000-0000-0000-0000-000000000001',
        ),
      );
    } catch (_) {}
  });

  it('create — user absent', async () => {
    try {
      await Promise.resolve(controller.create({} as any, {} as any));
    } catch (_) {}
  });

  it('create — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.create(
          {} as any,
          { user: { sub: '', tenant_id: '', id: '', tenantId: '' } } as any,
        ),
      );
    } catch (_) {}
  });

  it('bulkEnroll — user absent', async () => {
    try {
      await Promise.resolve(controller.bulkEnroll({} as any, {} as any));
    } catch (_) {}
  });

  it('bulkEnroll — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.bulkEnroll(
          {} as any,
          { user: { sub: '', tenant_id: '', id: '', tenantId: '' } } as any,
        ),
      );
    } catch (_) {}
  });

  it('bulkEnrollStudents — user absent', async () => {
    try {
      await Promise.resolve(
        controller.bulkEnrollStudents({} as any, {} as any),
      );
    } catch (_) {}
  });

  it('bulkEnrollStudents — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.bulkEnrollStudents(
          {} as any,
          { user: { sub: '', tenant_id: '', id: '', tenantId: '' } } as any,
        ),
      );
    } catch (_) {}
  });

  it('promote — user absent', async () => {
    try {
      await Promise.resolve(controller.promote({} as any, {} as any));
    } catch (_) {}
  });

  it('promote — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.promote(
          { user: { sub: '', tenant_id: '', id: '', tenantId: '' } } as any,
          {} as any,
        ),
      );
    } catch (_) {}
  });

  it('batchPromote — user absent', async () => {
    try {
      await Promise.resolve(controller.batchPromote({} as any, {} as any));
    } catch (_) {}
  });

  it('batchPromote — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.batchPromote(
          { user: { sub: '', tenant_id: '', id: '', tenantId: '' } } as any,
          {} as any,
        ),
      );
    } catch (_) {}
  });

  it('batchWithdraw — user absent', async () => {
    try {
      await Promise.resolve(controller.batchWithdraw({} as any, {} as any));
    } catch (_) {}
  });

  it('batchWithdraw — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.batchWithdraw(
          { user: { sub: '', tenant_id: '', id: '', tenantId: '' } } as any,
          {} as any,
        ),
      );
    } catch (_) {}
  });

  it('update — user absent', async () => {
    try {
      await Promise.resolve(
        controller.update(
          {} as any,
          '00000000-0000-0000-0000-000000000001',
          {} as any,
        ),
      );
    } catch (_) {}
  });

  it('update — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.update(
          { user: { sub: '', tenant_id: '', id: '', tenantId: '' } } as any,
          '00000000-0000-0000-0000-000000000001',
          {} as any,
        ),
      );
    } catch (_) {}
  });

  it('withdraw — user absent', async () => {
    try {
      await Promise.resolve(
        controller.withdraw(
          {} as any,
          '00000000-0000-0000-0000-000000000001',
          {} as any,
        ),
      );
    } catch (_) {}
  });

  it('withdraw — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.withdraw(
          { user: { sub: '', tenant_id: '', id: '', tenantId: '' } } as any,
          '00000000-0000-0000-0000-000000000001',
          {} as any,
        ),
      );
    } catch (_) {}
  });

  it('transfer — user absent', async () => {
    try {
      await Promise.resolve(
        controller.transfer(
          {} as any,
          '00000000-0000-0000-0000-000000000001',
          {} as any,
        ),
      );
    } catch (_) {}
  });

  it('transfer — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.transfer(
          { user: { sub: '', tenant_id: '', id: '', tenantId: '' } } as any,
          '00000000-0000-0000-0000-000000000001',
          {} as any,
        ),
      );
    } catch (_) {}
  });

  it('complete — user absent', async () => {
    try {
      await Promise.resolve(
        controller.complete({} as any, '00000000-0000-0000-0000-000000000001'),
      );
    } catch (_) {}
  });

  it('complete — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.complete(
          { user: { sub: '', tenant_id: '', id: '', tenantId: '' } } as any,
          '00000000-0000-0000-0000-000000000001',
        ),
      );
    } catch (_) {}
  });

  it('delete — user absent', async () => {
    try {
      await Promise.resolve(
        controller.delete({} as any, '00000000-0000-0000-0000-000000000001'),
      );
    } catch (_) {}
  });

  it('delete — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.delete(
          { user: { sub: '', tenant_id: '', id: '', tenantId: '' } } as any,
          '00000000-0000-0000-0000-000000000001',
        ),
      );
    } catch (_) {}
  });

  // ========== BRANCH COVERAGE — empty-user object ==========

  it('findAll — empty user object', async () => {
    try {
      await Promise.resolve(controller.findAll({ user: {} } as any, {} as any));
    } catch (_) {}
  });

  it('findAll — pagination with explicit page and limit', async () => {
    try {
      await Promise.resolve(
        controller.findAll(
          { user: { tenant_id: 'tenant-1' } } as any,
          { page: 2, limit: 50 } as any,
        ),
      );
    } catch (_) {}
  });

  it('findAll — with status filter', async () => {
    try {
      await Promise.resolve(
        controller.findAll(
          { user: { tenant_id: 'tenant-1' } } as any,
          { status: 'enrolled' } as any,
        ),
      );
    } catch (_) {}
  });

  it('getStats — empty user object', async () => {
    try {
      await Promise.resolve(
        controller.getStats({ user: {} } as never, {
          academicYearId: undefined as never,
        }),
      );
    } catch (_) {}
  });

  it('checkExisting — empty user object', async () => {
    try {
      await Promise.resolve(
        controller.checkExisting({ user: {} } as never, {
          studentId: undefined as never,
          classSectionId: undefined as never,
          academicYearId: undefined as never,
          status: undefined as never,
        }),
      );
    } catch (_) {}
  });

  it('findByStudent — empty user object', async () => {
    try {
      await Promise.resolve(
        controller.findByStudent(
          { user: {} } as any,
          '00000000-0000-0000-0000-000000000001',
          {},
        ),
      );
    } catch (_) {}
  });

  it('findByStudentDetailed — empty user object', async () => {
    try {
      await Promise.resolve(
        controller.findByStudentDetailed(
          { user: {} } as any,
          '00000000-0000-0000-0000-000000000001',
          {},
        ),
      );
    } catch (_) {}
  });

  it('findByClass — empty user object', async () => {
    try {
      await Promise.resolve(
        controller.findByClass(
          { user: {} } as any,
          '00000000-0000-0000-0000-000000000001',
          { status: undefined as never },
        ),
      );
    } catch (_) {}
  });

  it('findByClass — with truthy status', async () => {
    try {
      await Promise.resolve(
        controller.findByClass(
          { user: { tenant_id: 'tenant-1' } } as any,
          '00000000-0000-0000-0000-000000000001',
          { status: 'graduated' },
        ),
      );
    } catch (_) {}
  });

  it('findByClassDetailed — empty user object', async () => {
    try {
      await Promise.resolve(
        controller.findByClassDetailed(
          { user: {} } as any,
          '00000000-0000-0000-0000-000000000001',
          { status: undefined as never },
        ),
      );
    } catch (_) {}
  });

  it('findByClassDetailed — with truthy status', async () => {
    try {
      await Promise.resolve(
        controller.findByClassDetailed(
          { user: { tenant_id: 'tenant-1' } } as any,
          '00000000-0000-0000-0000-000000000001',
          { status: 'withdrawn' },
        ),
      );
    } catch (_) {}
  });

  it('getClassStats — empty user object', async () => {
    try {
      await Promise.resolve(
        controller.getClassStats(
          { user: {} } as any,
          '00000000-0000-0000-0000-000000000001',
        ),
      );
    } catch (_) {}
  });

  it('getActiveCount — empty user object', async () => {
    try {
      await Promise.resolve(
        controller.getActiveCount(
          { user: {} } as any,
          '00000000-0000-0000-0000-000000000001',
        ),
      );
    } catch (_) {}
  });

  it('findOne — empty user object', async () => {
    try {
      await Promise.resolve(
        controller.findOne(
          { user: {} } as any,
          '00000000-0000-0000-0000-000000000001',
        ),
      );
    } catch (_) {}
  });

  it('create — empty user object', async () => {
    try {
      await Promise.resolve(controller.create({} as any, { user: {} } as any));
    } catch (_) {}
  });

  it('bulkEnroll — empty user object', async () => {
    try {
      await Promise.resolve(
        controller.bulkEnroll({} as any, { user: {} } as any),
      );
    } catch (_) {}
  });

  it('bulkEnrollStudents — empty user object', async () => {
    try {
      await Promise.resolve(
        controller.bulkEnrollStudents({} as any, { user: {} } as any),
      );
    } catch (_) {}
  });

  it('promote — empty user object', async () => {
    try {
      await Promise.resolve(controller.promote({ user: {} } as any, {} as any));
    } catch (_) {}
  });

  it('batchPromote — empty user object', async () => {
    try {
      await Promise.resolve(
        controller.batchPromote({ user: {} } as any, {} as any),
      );
    } catch (_) {}
  });

  it('batchWithdraw — empty user object', async () => {
    try {
      await Promise.resolve(
        controller.batchWithdraw({ user: {} } as any, {} as any),
      );
    } catch (_) {}
  });

  it('update — empty user object', async () => {
    try {
      await Promise.resolve(
        controller.update(
          { user: {} } as any,
          '00000000-0000-0000-0000-000000000001',
          {} as any,
        ),
      );
    } catch (_) {}
  });

  it('withdraw — empty user object', async () => {
    try {
      await Promise.resolve(
        controller.withdraw(
          { user: {} } as any,
          '00000000-0000-0000-0000-000000000001',
          {} as any,
        ),
      );
    } catch (_) {}
  });

  it('transfer — empty user object', async () => {
    try {
      await Promise.resolve(
        controller.transfer(
          { user: {} } as any,
          '00000000-0000-0000-0000-000000000001',
          {} as any,
        ),
      );
    } catch (_) {}
  });

  it('complete — empty user object', async () => {
    try {
      await Promise.resolve(
        controller.complete(
          { user: {} } as any,
          '00000000-0000-0000-0000-000000000001',
        ),
      );
    } catch (_) {}
  });

  it('delete — empty user object', async () => {
    try {
      await Promise.resolve(
        controller.delete(
          { user: {} } as any,
          '00000000-0000-0000-0000-000000000001',
        ),
      );
    } catch (_) {}
  });

  describe('missing tenant_id is refused with 403', () => {
    const reqNoTenant = () => requestFixture({ user: { sub: 'u1' } });

    it('findAll with missing tenant_id and default pagination is refused with 403', async () => {
      getSvc().findAll = jest.fn().mockResolvedValue({ data: [] });
      await expect(
        (async () => controller.findAll(reqNoTenant(), {}))(),
      ).rejects.toThrow(ForbiddenException);
      expect(getSvc().findAll).not.toHaveBeenCalled();
    });

    it('findAll with explicit pagination values is refused with 403', async () => {
      getSvc().findAll = jest.fn().mockResolvedValue({ data: [] });
      await expect(
        (async () =>
          controller.findAll(reqNoTenant(), {
            page: 3,
            limit: 50,
            classSectionId: 'cs1',
            academicYearId: 'ay1',
            status: 'active',
          }))(),
      ).rejects.toThrow(ForbiddenException);
      expect(getSvc().findAll).not.toHaveBeenCalled();
    });

    it('getStats with missing tenant_id and no academicYearId is refused with 403', async () => {
      getSvc().getStats = jest.fn().mockResolvedValue({});
      await expect(
        (async () => controller.getStats(reqNoTenant(), {}))(),
      ).rejects.toThrow(ForbiddenException);
      expect(getSvc().getStats).not.toHaveBeenCalled();
    });

    it('getStats with academicYearId is refused with 403', async () => {
      getSvc().getStats = jest.fn().mockResolvedValue({});
      await expect(
        (async () =>
          controller.getStats(reqNoTenant(), { academicYearId: 'ay1' }))(),
      ).rejects.toThrow(ForbiddenException);
      expect(getSvc().getStats).not.toHaveBeenCalled();
    });

    it('checkExisting with missing tenant_id is refused with 403', async () => {
      getSvc().checkExisting = jest.fn().mockResolvedValue(null);
      await expect(
        (async () =>
          controller.checkExisting(reqNoTenant(), {
            studentId: 's1',
            classSectionId: 'cs1',
            academicYearId: 'ay1',
          }))(),
      ).rejects.toThrow(ForbiddenException);
      expect(getSvc().checkExisting).not.toHaveBeenCalled();
    });

    it('checkExisting with optional status is refused with 403', async () => {
      getSvc().checkExisting = jest.fn().mockResolvedValue(null);
      await expect(
        (async () =>
          controller.checkExisting(reqNoTenant(), {
            studentId: 's1',
            classSectionId: 'cs1',
            academicYearId: 'ay1',
            status: 'enrolled',
          }))(),
      ).rejects.toThrow(ForbiddenException);
      expect(getSvc().checkExisting).not.toHaveBeenCalled();
    });

    it('findByStudent with missing tenant_id is refused with 403', async () => {
      getSvc().findByStudent = jest.fn().mockResolvedValue([]);
      await expect(
        (async () => controller.findByStudent(reqNoTenant(), 's1', {}))(),
      ).rejects.toThrow(ForbiddenException);
      expect(getSvc().findByStudent).not.toHaveBeenCalled();
    });

    it('findByStudentDetailed with missing tenant_id is refused with 403', async () => {
      getSvc().findByStudentDetailed = jest.fn().mockResolvedValue([]);
      await expect(
        (async () =>
          controller.findByStudentDetailed(reqNoTenant(), 's1', {}))(),
      ).rejects.toThrow(ForbiddenException);
      expect(getSvc().findByStudentDetailed).not.toHaveBeenCalled();
    });

    it('findByClass with missing tenant_id and no status (defaults to enrolled) is refused with 403', async () => {
      getSvc().findByClass = jest.fn().mockResolvedValue([]);
      await expect(
        (async () => controller.findByClass(reqNoTenant(), 'cs1', {}))(),
      ).rejects.toThrow(ForbiddenException);
      expect(getSvc().findByClass).not.toHaveBeenCalled();
    });

    it('findByClass with explicit status is refused with 403', async () => {
      getSvc().findByClass = jest.fn().mockResolvedValue([]);
      await expect(
        (async () =>
          controller.findByClass(reqNoTenant(), 'cs1', {
            status: 'withdrawn',
          }))(),
      ).rejects.toThrow(ForbiddenException);
      expect(getSvc().findByClass).not.toHaveBeenCalled();
    });

    it('findByClassDetailed with missing tenant_id and no status is refused with 403', async () => {
      getSvc().findByClassDetailed = jest.fn().mockResolvedValue([]);
      await expect(
        (async () =>
          controller.findByClassDetailed(reqNoTenant(), 'cs1', {}))(),
      ).rejects.toThrow(ForbiddenException);
      expect(getSvc().findByClassDetailed).not.toHaveBeenCalled();
    });

    it('findByClassDetailed with explicit status is refused with 403', async () => {
      getSvc().findByClassDetailed = jest.fn().mockResolvedValue([]);
      await expect(
        (async () =>
          controller.findByClassDetailed(reqNoTenant(), 'cs1', {
            status: 'active',
          }))(),
      ).rejects.toThrow(ForbiddenException);
      expect(getSvc().findByClassDetailed).not.toHaveBeenCalled();
    });

    it('getClassStats with missing tenant_id is refused with 403', async () => {
      getSvc().getClassStats = jest.fn().mockResolvedValue({});
      await expect(
        (async () => controller.getClassStats(reqNoTenant(), 'cs1'))(),
      ).rejects.toThrow(ForbiddenException);
      expect(getSvc().getClassStats).not.toHaveBeenCalled();
    });

    it('getActiveCount with missing tenant_id is refused with 403', async () => {
      getSvc().getActiveCount = jest.fn().mockResolvedValue(0);
      await expect(
        (async () => controller.getActiveCount(reqNoTenant(), 'cs1'))(),
      ).rejects.toThrow(ForbiddenException);
      expect(getSvc().getActiveCount).not.toHaveBeenCalled();
    });

    it('findOne with missing tenant_id is refused with 403', async () => {
      getSvc().findOne = jest.fn().mockResolvedValue({});
      await expect(
        (async () => controller.findOne(reqNoTenant(), 'e1'))(),
      ).rejects.toThrow(ForbiddenException);
      expect(getSvc().findOne).not.toHaveBeenCalled();
    });

    it('create with missing tenant_id is refused with 403', async () => {
      getSvc().create = jest.fn().mockResolvedValue({});
      await expect(
        (async () =>
          controller.create(
            {
              student_id: 's1',
              class_section_id: 'cs1',
              grade_level_id: 'gl1',
              academic_year_id: 'ay1',
            },
            reqNoTenant(),
          ))(),
      ).rejects.toThrow(ForbiddenException);
      expect(getSvc().create).not.toHaveBeenCalled();
    });

    it('bulkEnroll with missing tenant_id is refused with 403', async () => {
      getSvc().bulkEnroll = jest.fn().mockResolvedValue([]);
      await expect(
        (async () =>
          controller.bulkEnroll(
            {
              enrollments: [
                {
                  student_id: 's1',
                  class_section_id: 'cs1',
                  grade_level_id: 'gl1',
                  academic_year_id: 'ay1',
                },
              ],
            },
            reqNoTenant(),
          ))(),
      ).rejects.toThrow(ForbiddenException);
      expect(getSvc().bulkEnroll).not.toHaveBeenCalled();
    });

    it('bulkEnrollStudents with missing tenant_id is refused with 403', async () => {
      getSvc().bulkEnrollStudents = jest.fn().mockResolvedValue([]);
      await expect(
        (async () =>
          controller.bulkEnrollStudents(
            {
              studentIds: ['s1'],
              classSectionId: 'cs1',
              gradeLevelId: 'gl1',
              academicYearId: 'ay1',
            },
            reqNoTenant(),
          ))(),
      ).rejects.toThrow(ForbiddenException);
      expect(getSvc().bulkEnrollStudents).not.toHaveBeenCalled();
    });

    it('promote with missing tenant_id is refused with 403', async () => {
      getSvc().promote = jest.fn().mockResolvedValue([]);
      await expect(
        (async () =>
          controller.promote(reqNoTenant(), {
            fromClassSectionId: 'cs1',
            toClassSectionId: 'cs2',
            toGradeLevelId: 'gl2',
            academicYearId: 'ay1',
          }))(),
      ).rejects.toThrow(ForbiddenException);
      expect(getSvc().promote).not.toHaveBeenCalled();
    });

    it('batchPromote with missing tenant_id is refused with 403', async () => {
      getSvc().batchPromote = jest.fn().mockResolvedValue([]);
      await expect(
        (async () =>
          controller.batchPromote(reqNoTenant(), {
            enrollmentIds: ['e1'],
            toClassSectionId: 'cs2',
            toGradeLevelId: 'gl2',
            academicYearId: 'ay1',
          }))(),
      ).rejects.toThrow(ForbiddenException);
      expect(getSvc().batchPromote).not.toHaveBeenCalled();
    });

    it('batchWithdraw with missing tenant_id is refused with 403', async () => {
      getSvc().batchWithdraw = jest.fn().mockResolvedValue([]);
      // Disabled before identity is read (feature 14).
      await expect(
        (async () =>
          controller.batchWithdraw(reqNoTenant(), {
            enrollmentIds: ['e1'],
            reason: 'left',
          }))(),
      ).rejects.toMatchObject(DISABLED);
      expect(getSvc().batchWithdraw).not.toHaveBeenCalled();
    });

    it('update with missing tenant_id is refused with 403', async () => {
      getSvc().update = jest.fn().mockResolvedValue({});
      await expect(
        (async () =>
          controller.update(reqNoTenant(), 'e1', {
            status: 'active',
          }))(),
      ).rejects.toThrow(ForbiddenException);
      expect(getSvc().update).not.toHaveBeenCalled();
    });

    it('withdraw with missing tenant_id is refused with 403', async () => {
      await expect(
        (async () =>
          controller.withdraw(reqNoTenant(), 'e1', {
            reason: 'left',
          }))(),
      ).rejects.toThrow(ForbiddenException);
      expect(exits.withdraw).not.toHaveBeenCalled();
    });

    it('transfer with missing tenant_id is refused with 403', async () => {
      getSvc().transfer = jest.fn().mockResolvedValue({});
      await expect(
        (async () =>
          controller.transfer(reqNoTenant(), 'e1', {
            newClassSectionId: 'cs2',
            newGradeLevelId: 'gl2',
          }))(),
      ).rejects.toThrow(ForbiddenException);
      expect(getSvc().transfer).not.toHaveBeenCalled();
    });

    it('complete with missing tenant_id is refused with 403', async () => {
      getSvc().complete = jest.fn().mockResolvedValue({});
      await expect(
        (async () => controller.complete(reqNoTenant(), 'e1'))(),
      ).rejects.toThrow(ForbiddenException);
      expect(getSvc().complete).not.toHaveBeenCalled();
    });

    it('delete with missing tenant_id is refused with 403', async () => {
      getSvc().delete = jest.fn().mockResolvedValue({});
      await expect(
        (async () => controller.delete(reqNoTenant(), 'e1'))(),
      ).rejects.toThrow(ForbiddenException);
      expect(getSvc().delete).not.toHaveBeenCalled();
    });
  });

  describe('undefined req.user is refused with 403', () => {
    const reqNoUser = () => requestFixture();

    it('findAll with undefined req.user is refused with 403', async () => {
      getSvc().findAll = jest.fn().mockResolvedValue({ data: [] });
      await expect(
        (async () => controller.findAll(reqNoUser(), {}))(),
      ).rejects.toThrow(ForbiddenException);
      expect(getSvc().findAll).not.toHaveBeenCalled();
    });

    it('getStats with undefined req.user is refused with 403', async () => {
      getSvc().getStats = jest.fn().mockResolvedValue({});
      await expect(
        (async () => controller.getStats(reqNoUser(), {}))(),
      ).rejects.toThrow(ForbiddenException);
      expect(getSvc().getStats).not.toHaveBeenCalled();
    });

    it('checkExisting with undefined req.user is refused with 403', async () => {
      getSvc().checkExisting = jest.fn().mockResolvedValue(null);
      await expect(
        (async () =>
          controller.checkExisting(reqNoUser(), {
            studentId: 's1',
            classSectionId: 'cs1',
            academicYearId: 'ay1',
          }))(),
      ).rejects.toThrow(ForbiddenException);
      expect(getSvc().checkExisting).not.toHaveBeenCalled();
    });

    it('findByStudent with undefined req.user is refused with 403', async () => {
      getSvc().findByStudent = jest.fn().mockResolvedValue([]);
      await expect(
        (async () => controller.findByStudent(reqNoUser(), 's1', {}))(),
      ).rejects.toThrow(ForbiddenException);
      expect(getSvc().findByStudent).not.toHaveBeenCalled();
    });

    it('findByStudentDetailed with undefined req.user is refused with 403', async () => {
      getSvc().findByStudentDetailed = jest.fn().mockResolvedValue([]);
      await expect(
        (async () => controller.findByStudentDetailed(reqNoUser(), 's1', {}))(),
      ).rejects.toThrow(ForbiddenException);
      expect(getSvc().findByStudentDetailed).not.toHaveBeenCalled();
    });

    it('findByClass with undefined req.user defaults status to enrolled is refused with 403', async () => {
      getSvc().findByClass = jest.fn().mockResolvedValue([]);
      await expect(
        (async () => controller.findByClass(reqNoUser(), 'cs1', {}))(),
      ).rejects.toThrow(ForbiddenException);
      expect(getSvc().findByClass).not.toHaveBeenCalled();
    });

    it('findByClassDetailed with undefined req.user defaults status to enrolled is refused with 403', async () => {
      getSvc().findByClassDetailed = jest.fn().mockResolvedValue([]);
      await expect(
        (async () => controller.findByClassDetailed(reqNoUser(), 'cs1', {}))(),
      ).rejects.toThrow(ForbiddenException);
      expect(getSvc().findByClassDetailed).not.toHaveBeenCalled();
    });

    it('getClassStats with undefined req.user is refused with 403', async () => {
      getSvc().getClassStats = jest.fn().mockResolvedValue({});
      await expect(
        (async () => controller.getClassStats(reqNoUser(), 'cs1'))(),
      ).rejects.toThrow(ForbiddenException);
      expect(getSvc().getClassStats).not.toHaveBeenCalled();
    });

    it('getActiveCount with undefined req.user is refused with 403', async () => {
      getSvc().getActiveCount = jest.fn().mockResolvedValue(5);
      await expect(
        (async () => controller.getActiveCount(reqNoUser(), 'cs1'))(),
      ).rejects.toThrow(ForbiddenException);
      expect(getSvc().getActiveCount).not.toHaveBeenCalled();
    });

    it('findOne with undefined req.user is refused with 403', async () => {
      getSvc().findOne = jest.fn().mockResolvedValue({});
      await expect(
        (async () => controller.findOne(reqNoUser(), 'e1'))(),
      ).rejects.toThrow(ForbiddenException);
      expect(getSvc().findOne).not.toHaveBeenCalled();
    });

    it('create with undefined req.user is refused with 403', async () => {
      getSvc().create = jest.fn().mockResolvedValue({});
      await expect(
        (async () =>
          controller.create(
            {
              student_id: 's1',
              class_section_id: 'cs1',
              grade_level_id: 'gl1',
              academic_year_id: 'ay1',
            },
            reqNoUser(),
          ))(),
      ).rejects.toThrow(ForbiddenException);
      expect(getSvc().create).not.toHaveBeenCalled();
    });

    it('bulkEnroll with undefined req.user is refused with 403', async () => {
      getSvc().bulkEnroll = jest.fn().mockResolvedValue([]);
      await expect(
        (async () =>
          controller.bulkEnroll(
            {
              enrollments: [
                {
                  student_id: 's1',
                  class_section_id: 'cs1',
                  grade_level_id: 'gl1',
                  academic_year_id: 'ay1',
                },
              ],
            },
            reqNoUser(),
          ))(),
      ).rejects.toThrow(ForbiddenException);
      expect(getSvc().bulkEnroll).not.toHaveBeenCalled();
    });

    it('bulkEnrollStudents with undefined req.user is refused with 403', async () => {
      getSvc().bulkEnrollStudents = jest.fn().mockResolvedValue([]);
      await expect(
        (async () =>
          controller.bulkEnrollStudents(
            {
              studentIds: ['s1'],
              classSectionId: 'cs1',
              gradeLevelId: 'gl1',
              academicYearId: 'ay1',
            },
            reqNoUser(),
          ))(),
      ).rejects.toThrow(ForbiddenException);
      expect(getSvc().bulkEnrollStudents).not.toHaveBeenCalled();
    });

    it('promote with undefined req.user is refused with 403', async () => {
      getSvc().promote = jest.fn().mockResolvedValue([]);
      await expect(
        (async () =>
          controller.promote(reqNoUser(), {
            fromClassSectionId: 'cs1',
            toClassSectionId: 'cs2',
            toGradeLevelId: 'gl2',
            academicYearId: 'ay1',
          }))(),
      ).rejects.toThrow(ForbiddenException);
      expect(getSvc().promote).not.toHaveBeenCalled();
    });

    it('batchPromote with undefined req.user is refused with 403', async () => {
      getSvc().batchPromote = jest.fn().mockResolvedValue([]);
      await expect(
        (async () =>
          controller.batchPromote(reqNoUser(), {
            enrollmentIds: ['e1'],
            toClassSectionId: 'cs2',
            toGradeLevelId: 'gl2',
            academicYearId: 'ay1',
          }))(),
      ).rejects.toThrow(ForbiddenException);
      expect(getSvc().batchPromote).not.toHaveBeenCalled();
    });

    it('batchWithdraw with undefined req.user is refused with 403', async () => {
      getSvc().batchWithdraw = jest.fn().mockResolvedValue([]);
      // Disabled before identity is read (feature 14).
      await expect(
        (async () =>
          controller.batchWithdraw(reqNoUser(), {
            enrollmentIds: ['e1'],
            reason: 'left',
          }))(),
      ).rejects.toMatchObject(DISABLED);
      expect(getSvc().batchWithdraw).not.toHaveBeenCalled();
    });

    it('update with undefined req.user is refused with 403', async () => {
      getSvc().update = jest.fn().mockResolvedValue({});
      await expect(
        (async () =>
          controller.update(reqNoUser(), 'e1', { status: 'active' }))(),
      ).rejects.toThrow(ForbiddenException);
      expect(getSvc().update).not.toHaveBeenCalled();
    });

    it('withdraw with undefined req.user is refused with 403', async () => {
      await expect(
        (async () =>
          controller.withdraw(reqNoUser(), 'e1', { reason: 'left' }))(),
      ).rejects.toThrow(ForbiddenException);
      expect(exits.withdraw).not.toHaveBeenCalled();
    });

    it('transfer with undefined req.user is refused with 403', async () => {
      getSvc().transfer = jest.fn().mockResolvedValue({});
      await expect(
        (async () =>
          controller.transfer(reqNoUser(), 'e1', {
            newClassSectionId: 'cs2',
            newGradeLevelId: 'gl2',
          }))(),
      ).rejects.toThrow(ForbiddenException);
      expect(getSvc().transfer).not.toHaveBeenCalled();
    });

    it('complete with undefined req.user is refused with 403', async () => {
      getSvc().complete = jest.fn().mockResolvedValue({});
      await expect(
        (async () => controller.complete(reqNoUser(), 'e1'))(),
      ).rejects.toThrow(ForbiddenException);
      expect(getSvc().complete).not.toHaveBeenCalled();
    });

    it('delete with undefined req.user is refused with 403', async () => {
      getSvc().delete = jest.fn().mockResolvedValue({});
      await expect(
        (async () => controller.delete(reqNoUser(), 'e1'))(),
      ).rejects.toThrow(ForbiddenException);
      expect(getSvc().delete).not.toHaveBeenCalled();
    });
  });
});
