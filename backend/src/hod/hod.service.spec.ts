import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException } from '@nestjs/common';
import { HodService } from './hod.service';
import { HodGradesService } from './hod-grades.service';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';

/**
 * Feature 13 FR-002: the verification capability (BP-GRADE-APPROVE-001 grant)
 * is proven in hod-grade-verify-capability.FR-002.spec.ts. This suite pins the
 * headship / delegation / school NARROWING that runs after it, so the grant
 * read is stubbed as held here and exercised for real in that spec.
 */
jest.mock('./hod-grade-verify-capability.helper', () => ({
  ...jest.requireActual<object>('./hod-grade-verify-capability.helper'),
  // The grant read answers "held"; these mocks do not apply the school
  // predicate, which the FR-002 spec's predicate-applying fake proves.
  requireGradeReviewSchools: jest.fn().mockResolvedValue(['held-school']),
}));

/**
 * PENDING-MIGRATION-COVERAGE: announcement_department_recipients @ 20260817021000_w008_hod_authority_and_scoping.sql
 * INV-CONTRACT-008 / INV-VERIFY-023: this Prisma fixture models the desired
 * W008 audience contract; it is not evidence the table is deployed.
 */
describe('HodService', () => {
  let service: HodService;
  const ADMIN_ROWS = [{ role: 'admin', organization_id: null }];
  const HOD_ROWS = [{ role: 'hod', organization_id: null }];

  const mockAuditService = { log: jest.fn() };

  const mockPrismaService = {
    departments: {
      findFirst: jest.fn(),
      findMany: jest.fn(),
    },
    staff: {
      findMany: jest.fn(),
      count: jest.fn(),
      findFirst: jest.fn(),
    },
    department_delegations: {
      findMany: jest.fn(),
      create: jest.fn(),
      findFirst: jest.fn(),
      update: jest.fn(),
      count: jest.fn(),
    },
    subjects: {
      findMany: jest.fn(),
    },
    grades: {
      findMany: jest.fn(),
      updateMany: jest.fn(),
      count: jest.fn(),
    },
    announcements: {
      findMany: jest.fn(),
      create: jest.fn(),
    },
    announcement_department_recipients: { createMany: jest.fn() },
    $queryRaw: jest.fn(),
    $transaction: jest.fn(async (work: (tx: any) => unknown) =>
      work(mockPrismaService),
    ),
    profiles: {
      findFirst: jest.fn(),
      findMany: jest.fn(),
    },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        HodService,
        HodGradesService,
        {
          provide: PrismaService,
          useValue: mockPrismaService,
        },
        {
          provide: AuditService,
          useValue: mockAuditService,
        },
      ],
    }).compile();

    service = module.get<HodService>(HodService);
    mockPrismaService.departments.findMany.mockResolvedValue([]);
    mockPrismaService.department_delegations.findMany.mockResolvedValue([]);
    mockPrismaService.$queryRaw.mockResolvedValue([]);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('findHodDepartment', () => {
    it('resolves the caller user_id → staff.id, then queries by head_of_department_id', async () => {
      const mockDept = {
        id: 'dept-1',
        name: 'Mathematics',
        head_of_department_id: 'staff-1',
      };
      // user 'user-1' resolves to staff 'staff-1'
      mockPrismaService.staff.findFirst.mockResolvedValue({ id: 'staff-1' });
      mockPrismaService.departments.findMany.mockResolvedValue([mockDept]);

      const result = await service.findHodDepartment(
        'user-1',
        'tenant-1',
        ['hod'],
        HOD_ROWS,
      );

      expect(result).toEqual(mockDept);
      // department is queried by the resolved staff.id, NOT the auth user id
      expect(mockPrismaService.departments.findMany).toHaveBeenCalledWith({
        where: {
          tenant_id: 'tenant-1',
          head_of_department_id: 'staff-1',
        },
        omit: { school_id: true },
        orderBy: { id: 'asc' },
        take: 2,
      });
    });

    it('returns null (no DB dept query) when the caller is not staff', async () => {
      mockPrismaService.staff.findFirst.mockResolvedValue(null);

      const result = await service.findHodDepartment(
        'user-x',
        'tenant-1',
        ['hod'],
        HOD_ROWS,
      );

      expect(result).toBeNull();
      expect(mockPrismaService.departments.findMany).not.toHaveBeenCalled();
    });

    it('returns null when the resolved staff heads no department', async () => {
      mockPrismaService.staff.findFirst.mockResolvedValue({ id: 'staff-2' });
      mockPrismaService.departments.findMany.mockResolvedValue([]);

      const result = await service.findHodDepartment(
        'user-2',
        'tenant-1',
        ['hod'],
        HOD_ROWS,
      );

      expect(result).toBeNull();
    });
  });

  describe('findDepartmentById', () => {
    it('should return department when found', async () => {
      const mockDept = {
        id: 'dept-1',
        name: 'Sciences',
        tenant_id: 'tenant-1',
      };
      mockPrismaService.departments.findFirst.mockResolvedValue(mockDept);

      const result = await service.findDepartmentById('dept-1', 'tenant-1');

      expect(result).toEqual(mockDept);
    });

    it('should throw NotFoundException when department not found', async () => {
      mockPrismaService.departments.findFirst.mockResolvedValue(null);

      await expect(
        service.findDepartmentById('nonexistent', 'tenant-1'),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('findDepartmentStaff', () => {
    it('should return staff members in the department', async () => {
      const mockDept = {
        id: 'dept-1',
        name: 'Mathematics',
        tenant_id: 'tenant-1',
      };
      mockPrismaService.departments.findFirst.mockResolvedValue(mockDept);
      mockPrismaService.staff.findMany.mockResolvedValue([
        {
          id: 'staff-1',
          profiles: { full_name: 'Mr. Smith', email: 'smith@school.edu' },
        },
        {
          id: 'staff-2',
          profiles: { full_name: 'Ms. Jones', email: 'jones@school.edu' },
        },
      ]);

      const result = await service.findDepartmentStaff('dept-1', 'tenant-1');

      expect(result).toHaveLength(2);
      expect(mockPrismaService.staff.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            tenant_id: 'tenant-1',
            deleted_at: null,
            // Was `department: 'Mathematics'` (name only) — that hid every staff
            // row created through POST /staff, which stores the department UUID.
            department: { in: ['dept-1', 'Mathematics'] },
          },
        }),
      );
    });

    it('matches staff stored by department UUID (POST /staff) as well as by name (legacy import)', async () => {
      // Regression: staff-core.service.ts writes `department: createStaffDto.departmentId`
      // (an @IsUUID()), so a name-only predicate returned an EMPTY roster for
      // every API-created staff member.
      mockPrismaService.departments.findFirst.mockResolvedValue({
        id: 'dept-1',
        name: 'Mathematics',
        tenant_id: 'tenant-1',
      });
      mockPrismaService.staff.findMany.mockResolvedValue([]);

      await service.findDepartmentStaff('dept-1', 'tenant-1');

      const where = mockPrismaService.staff.findMany.mock.calls[0][0].where;
      expect(where.department).toEqual({ in: ['dept-1', 'Mathematics'] });
      expect(where.tenant_id).toBe('tenant-1');
      expect(where.deleted_at).toBeNull();
    });

    it('PII clamp: projects identity-only fields via select (no bare include, no salary/bank/national_id/tax/DOB)', async () => {
      mockPrismaService.departments.findFirst.mockResolvedValue({
        id: 'dept-1',
        name: 'Mathematics',
        tenant_id: 'tenant-1',
      });
      mockPrismaService.staff.findMany.mockResolvedValue([]);

      await service.findDepartmentStaff('dept-1', 'tenant-1');

      const arg = mockPrismaService.staff.findMany.mock.calls[0][0];
      // Must use a narrow select, never a bare include that leaks every scalar.
      expect(arg.include).toBeUndefined();
      expect(arg.select).toEqual({
        id: true,
        user_id: true,
        staff_number: true,
        designation: true,
        department: true,
        employment_status: true,
        profiles: { select: { full_name: true, email: true } },
      });
      // Banned PII/financial columns must NOT be projected.
      for (const banned of [
        'salary',
        'bank_account_number',
        'bank_name',
        'bank_branch',
        'national_id',
        'tax_pin',
        'nssf_number',
        'nhif_number',
        'date_of_birth',
      ]) {
        expect(arg.select).not.toHaveProperty(banned);
      }
    });
  });

  describe('createDelegation', () => {
    it('should create a department delegation after validating department + delegate belong to the tenant', async () => {
      const delegationData = {
        department_id: 'dept-1',
        delegate_id: 'staff-2',
        delegator_id: 'staff-1',
        tenant_id: 'tenant-1',
        permission_scope: { permission: 'verify_grades' },
        permission_key: 'verify_grades',
        start_date: new Date(),
        is_active: true,
      };
      const mockDelegation = { id: 'deleg-1', ...delegationData };
      mockPrismaService.departments.findFirst.mockResolvedValue({
        id: 'dept-1',
        name: 'Mathematics',
        organization_id: 'org-1',
        head_of_department_id: null,
      });
      mockPrismaService.staff.findFirst.mockResolvedValue({ id: 'staff-2' });
      mockPrismaService.department_delegations.findFirst.mockResolvedValue(
        null,
      );
      mockPrismaService.department_delegations.create.mockResolvedValue(
        mockDelegation,
      );

      const result = await service.createDelegation(delegationData as any, {
        userId: 'admin-user',
        roles: ['admin'],
        roleRows: ADMIN_ROWS,
      });

      expect(result.id).toBe('deleg-1');
      expect(mockPrismaService.staff.findFirst).toHaveBeenCalledWith({
        where: expect.objectContaining({
          tenant_id: 'tenant-1',
          organization_id: 'org-1',
          user_id: 'staff-2',
        }),
        select: { id: true },
      });
      expect(
        mockPrismaService.department_delegations.create,
      ).toHaveBeenCalledWith({
        data: delegationData,
      });
    });

    it('should 404 (and not write) when the department belongs to another tenant', async () => {
      // Cross-tenant FK-on-create: a foreign departmentId must NOT create a row.
      mockPrismaService.departments.findFirst.mockResolvedValue(null);

      await expect(
        service.createDelegation(
          {
            department_id: 'foreign-dept',
            delegate_id: 'staff-2',
            delegator_id: 'staff-1',
            tenant_id: 'tenant-1',
            permission_scope: { permission: 'verify_grades' },
            permission_key: 'verify_grades',
          } as any,
          { userId: 'admin-user', roles: ['admin'], roleRows: ADMIN_ROWS },
        ),
      ).rejects.toThrow(NotFoundException);
      expect(
        mockPrismaService.department_delegations.create,
      ).not.toHaveBeenCalled();
    });

    it('should 404 (and not write) when the delegate belongs to another tenant', async () => {
      mockPrismaService.departments.findFirst.mockResolvedValue({
        id: 'dept-1',
        name: 'Mathematics',
        organization_id: 'org-1',
        head_of_department_id: null,
      });
      mockPrismaService.staff.findFirst.mockResolvedValue(null);

      await expect(
        service.createDelegation(
          {
            department_id: 'dept-1',
            delegate_id: 'foreign-delegate',
            delegator_id: 'staff-1',
            tenant_id: 'tenant-1',
            permission_scope: { permission: 'verify_grades' },
            permission_key: 'verify_grades',
          } as any,
          { userId: 'admin-user', roles: ['admin'], roleRows: ADMIN_ROWS },
        ),
      ).rejects.toThrow(
        'Delegate must be active staff in the target department and school',
      );
      expect(
        mockPrismaService.department_delegations.create,
      ).not.toHaveBeenCalled();
    });

    it('R92: rejects an inverted delegation window (end_date < start_date) without writing', async () => {
      mockPrismaService.departments.findFirst.mockResolvedValue({
        id: 'dept-1',
        name: 'Mathematics',
        organization_id: 'org-1',
        head_of_department_id: null,
      });
      mockPrismaService.staff.findFirst.mockResolvedValue({ id: 'staff-2' });

      await expect(
        service.createDelegation(
          {
            department_id: 'dept-1',
            delegate_id: 'staff-2',
            delegator_id: 'staff-1',
            tenant_id: 'tenant-1',
            permission_scope: { permission: 'verify_grades' },
            permission_key: 'verify_grades',
            start_date: new Date('2026-09-01'),
            end_date: new Date('2026-01-01'),
            is_active: true,
          } as any,
          { userId: 'admin-user', roles: ['admin'], roleRows: ADMIN_ROWS },
        ),
      ).rejects.toThrow('end date must not be before start date');
      expect(
        mockPrismaService.department_delegations.create,
      ).not.toHaveBeenCalled();
    });

    it('returns the prior active delegation on a duplicate without inserting (R85 idempotency)', async () => {
      mockPrismaService.departments.findFirst.mockResolvedValue({
        id: 'dept-1',
        name: 'Mathematics',
        organization_id: 'org-1',
        head_of_department_id: null,
      });
      mockPrismaService.staff.findFirst.mockResolvedValue({ id: 'staff-2' });
      mockPrismaService.department_delegations.findFirst.mockResolvedValue({
        id: 'existing-deleg',
      });

      const result = await service.createDelegation(
        {
          department_id: 'dept-1',
          delegate_id: 'staff-2',
          delegator_id: 'staff-1',
          tenant_id: 'tenant-1',
          permission_scope: { permission: 'verify_grades' },
          permission_key: 'verify_grades',
          is_active: true,
        } as any,
        { userId: 'admin-user', roles: ['admin'], roleRows: ADMIN_ROWS },
      );

      expect(result).toEqual({ id: 'existing-deleg' });
      expect(
        mockPrismaService.department_delegations.findFirst,
      ).toHaveBeenCalledWith({
        where: {
          tenant_id: 'tenant-1',
          department_id: 'dept-1',
          delegate_id: 'staff-2',
          permission_key: 'verify_grades',
          is_active: true,
        },
      });
      expect(
        mockPrismaService.department_delegations.create,
      ).not.toHaveBeenCalled();
    });
  });

  describe('revokeDelegation', () => {
    it('should set delegation inactive and set end date', async () => {
      mockPrismaService.department_delegations.findFirst.mockResolvedValue({
        id: 'deleg-1',
        tenant_id: 'tenant-1',
        is_active: true,
        delegator_id: 'admin-user',
        department_id: null,
      });
      mockPrismaService.department_delegations.update.mockResolvedValue({
        id: 'deleg-1',
        is_active: false,
      });

      const result = await service.revokeDelegation('deleg-1', 'tenant-1', {
        userId: 'admin-user',
        roles: ['admin'],
        roleRows: ADMIN_ROWS,
      });

      expect(result.is_active).toBe(false);
      expect(
        mockPrismaService.department_delegations.update,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'deleg-1', tenant_id: 'tenant-1' },
          data: expect.objectContaining({ is_active: false }),
          omit: { permission_key: true },
        }),
      );
    });

    it('should throw NotFoundException when delegation not found for tenant', async () => {
      mockPrismaService.department_delegations.findFirst.mockResolvedValue(
        null,
      );

      await expect(
        service.revokeDelegation('nonexistent', 'tenant-1', {
          userId: 'admin-user',
          roles: ['admin'],
          roleRows: ADMIN_ROWS,
        }),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('verifyGrades', () => {
    it('should mark grades as verified', async () => {
      mockPrismaService.departments.findFirst.mockResolvedValue({
        id: 'dept-1',
        name: 'Mathematics',
        organization_id: null,
        head_of_department_id: null,
      });
      mockPrismaService.grades.findMany.mockResolvedValue(
        ['grade-1', 'grade-2', 'grade-3'].map((id) => ({
          id,
          subjects: { department_id: 'dept-1' },
        })),
      );
      mockPrismaService.grades.updateMany.mockResolvedValue({ count: 3 });

      const result = await service.verifyGrades(
        ['grade-1', 'grade-2', 'grade-3'],
        'staff-1',
        'tenant-1',
        ['admin'],
        ADMIN_ROWS,
      );

      expect(result.count).toBe(3);
      expect(mockPrismaService.grades.updateMany).toHaveBeenCalledWith({
        where: {
          id: { in: ['grade-1', 'grade-2', 'grade-3'] },
          tenant_id: 'tenant-1',
          deleted_at: null,
          verified_at: null,
          subjects: { is: { department_id: { in: ['dept-1'] } } },
        },
        data: expect.objectContaining({ verified_by: 'staff-1' }),
      });
    });

    it('CAS-guards on verified_at:null so an already-verified grade is NOT re-stamped (provenance write-once)', async () => {
      // Provenance is write-once: verifying a batch must never overwrite the
      // original verifier of a grade that is already locked. The updateMany
      // WHERE must carry `verified_at: null` so already-verified rows fall out
      // of the match set — matching every sibling lock path. count reflects
      // only the still-unverified rows that were actually stamped.
      mockPrismaService.grades.updateMany.mockResolvedValue({ count: 1 });
      mockPrismaService.departments.findFirst.mockResolvedValue({
        id: 'dept-1',
        name: 'Mathematics',
        organization_id: null,
        head_of_department_id: null,
      });
      mockPrismaService.grades.findMany.mockResolvedValue(
        ['grade-unverified', 'grade-already-verified'].map((id) => ({
          id,
          subjects: { department_id: 'dept-1' },
        })),
      );

      const result = await service.verifyGrades(
        ['grade-unverified', 'grade-already-verified'],
        'staff-2',
        'tenant-1',
        ['admin'],
        ADMIN_ROWS,
      );

      expect(mockPrismaService.grades.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ verified_at: null }),
        }),
      );
      // Only the one unverified grade was stamped; the pre-verified sibling was
      // left untouched (its original verifier provenance preserved).
      expect(result.count).toBe(1);
    });

    it('emits an audit entry when grades are locked (verified)', async () => {
      // A HOD locking grades must leave a tamper-evident trail — mirror the
      // grade-publish convention so verify is not an unaudited lock path.
      mockPrismaService.grades.updateMany.mockResolvedValue({ count: 2 });
      mockPrismaService.departments.findFirst.mockResolvedValue({
        id: 'dept-1',
        name: 'Mathematics',
        organization_id: null,
        head_of_department_id: null,
      });
      mockPrismaService.grades.findMany.mockResolvedValue(
        ['grade-1', 'grade-2'].map((id) => ({
          id,
          subjects: { department_id: 'dept-1' },
        })),
      );

      await service.verifyGrades(
        ['grade-1', 'grade-2'],
        'staff-1',
        'tenant-1',
        ['admin'],
        ADMIN_ROWS,
      );

      expect(mockAuditService.log).toHaveBeenCalledWith(
        expect.objectContaining({
          tenantId: 'tenant-1',
          userId: 'staff-1',
          action: 'UPDATE',
          resourceType: 'Grade',
          resourceId: 'bulk',
          changes: { operation: 'verify', gradeIds: ['grade-1', 'grade-2'] },
        }),
      );
    });
  });

  describe('getStats', () => {
    it('should return comprehensive department statistics', async () => {
      const mockDept = {
        id: 'dept-1',
        name: 'Mathematics',
        tenant_id: 'tenant-1',
      };
      mockPrismaService.departments.findFirst.mockResolvedValue(mockDept);
      mockPrismaService.staff.count.mockResolvedValue(8);
      mockPrismaService.department_delegations.count.mockResolvedValue(1);
      mockPrismaService.grades.count.mockResolvedValue(15);

      const result = await service.getStats('dept-1', 'tenant-1');

      expect(result.departmentName).toBe('Mathematics');
      expect(result.staffCount).toBe(8);
      expect(result.activeDelegations).toBe(1);
      expect(result.pendingGrades).toBe(15);
    });

    it('should throw NotFoundException when department not found in tenant', async () => {
      mockPrismaService.departments.findFirst.mockResolvedValue(null);

      await expect(service.getStats('nonexistent', 'tenant-1')).rejects.toThrow(
        NotFoundException,
      );
    });

    it('should return zero counts when department has no activity', async () => {
      const mockDept = { id: 'dept-2', name: 'Arts', tenant_id: 'tenant-1' };
      mockPrismaService.departments.findFirst.mockResolvedValue(mockDept);
      mockPrismaService.staff.count.mockResolvedValue(0);
      mockPrismaService.department_delegations.count.mockResolvedValue(0);
      mockPrismaService.grades.count.mockResolvedValue(0);

      const result = await service.getStats('dept-2', 'tenant-1');

      expect(result.staffCount).toBe(0);
      expect(result.activeDelegations).toBe(0);
      expect(result.pendingGrades).toBe(0);
    });

    it('counts staff by department UUID as well as name (so /stats agrees with /departments/:id/stats)', async () => {
      // Regression: the HOD stats card counted `department: <name>` only while
      // GET /departments/:id/stats counts `department: <id>` — the two screens
      // reported different headcounts for the same department.
      mockPrismaService.departments.findFirst.mockResolvedValue({
        id: 'dept-1',
        name: 'Mathematics',
        tenant_id: 'tenant-1',
      });
      mockPrismaService.staff.count.mockResolvedValue(3);
      mockPrismaService.department_delegations.count.mockResolvedValue(0);
      mockPrismaService.grades.count.mockResolvedValue(0);

      await service.getStats('dept-1', 'tenant-1');

      expect(mockPrismaService.staff.count).toHaveBeenCalledWith({
        where: {
          tenant_id: 'tenant-1',
          deleted_at: null,
          department: { in: ['dept-1', 'Mathematics'] },
        },
      });
    });
  });

  describe('countDepartmentStaff', () => {
    it('should return count of staff in department', async () => {
      const mockDept = {
        id: 'dept-1',
        name: 'Mathematics',
        tenant_id: 'tenant-1',
      };
      mockPrismaService.departments.findFirst.mockResolvedValue(mockDept);
      mockPrismaService.staff.count.mockResolvedValue(5);

      const result = await service.countDepartmentStaff('dept-1', 'tenant-1');

      expect(result).toBe(5);
      expect(mockPrismaService.staff.count).toHaveBeenCalledWith({
        where: {
          tenant_id: 'tenant-1',
          deleted_at: null,
          // Was `department: 'Mathematics'` (name only) — counted 0 for every
          // staff row created through POST /staff (which stores the dept UUID).
          department: { in: ['dept-1', 'Mathematics'] },
        },
      });
    });

    it('should throw NotFoundException when department does not exist', async () => {
      mockPrismaService.departments.findFirst.mockResolvedValue(null);

      await expect(
        service.countDepartmentStaff('bad-id', 'tenant-1'),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('findDepartmentSubjects', () => {
    it('returns non-empty core subjects linked by the authoritative department id', async () => {
      const mockDept = {
        id: 'dept-1',
        name: 'Sciences',
        tenant_id: 'tenant-1',
      };
      mockPrismaService.departments.findFirst.mockResolvedValue(mockDept);
      const mockSubjects = [
        { id: 'sub-1', name: 'Physics', category: 'core' },
        { id: 'sub-2', name: 'Chemistry', category: 'core' },
      ];
      mockPrismaService.subjects.findMany.mockResolvedValue(mockSubjects);

      const result = await service.findDepartmentSubjects('dept-1', 'tenant-1');

      expect(result).toHaveLength(2);
      expect(mockPrismaService.subjects.findMany).toHaveBeenCalledWith({
        where: { tenant_id: 'tenant-1', department_id: 'dept-1' },
        orderBy: { name: 'asc' },
        take: 100,
      });
    });

    it('should return empty array when no subjects exist for department', async () => {
      const mockDept = {
        id: 'dept-1',
        name: 'New Dept',
        tenant_id: 'tenant-1',
      };
      mockPrismaService.departments.findFirst.mockResolvedValue(mockDept);
      mockPrismaService.subjects.findMany.mockResolvedValue([]);

      const result = await service.findDepartmentSubjects('dept-1', 'tenant-1');

      expect(result).toEqual([]);
    });

    it('should throw NotFoundException when department not found', async () => {
      mockPrismaService.departments.findFirst.mockResolvedValue(null);

      await expect(
        service.findDepartmentSubjects('bad-id', 'tenant-1'),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('findPendingGrades', () => {
    it('should return unverified grades for the tenant', async () => {
      const mockDept = {
        id: 'dept-1',
        name: 'Mathematics',
        tenant_id: 'tenant-1',
      };
      mockPrismaService.departments.findFirst.mockResolvedValue(mockDept);
      const mockGrades = [
        {
          id: 'g-1',
          verified_at: null,
          students: {
            admission_number: 'STU-001',
            profiles: { full_name: 'John' },
          },
          subjects: { name: 'Math', code: 'MAT' },
        },
      ];
      mockPrismaService.grades.findMany.mockResolvedValue(mockGrades);

      const result = await service.findPendingGrades('dept-1', 'tenant-1');

      expect(result).toHaveLength(1);
      expect(mockPrismaService.grades.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            deleted_at: null,
            tenant_id: 'tenant-1',
            verified_at: null,
            subjects: { is: { department_id: 'dept-1' } },
          },
        }),
      );
    });

    it('should return empty when no pending grades exist', async () => {
      const mockDept = {
        id: 'dept-1',
        name: 'Mathematics',
        tenant_id: 'tenant-1',
      };
      mockPrismaService.departments.findFirst.mockResolvedValue(mockDept);
      mockPrismaService.grades.findMany.mockResolvedValue([]);

      const result = await service.findPendingGrades('dept-1', 'tenant-1');

      expect(result).toEqual([]);
    });

    it('should throw NotFoundException when department is missing', async () => {
      mockPrismaService.departments.findFirst.mockResolvedValue(null);
      await expect(
        service.findPendingGrades('missing-dept', 'tenant-1'),
      ).rejects.toThrow(NotFoundException);
      expect(mockPrismaService.grades.findMany).not.toHaveBeenCalled();
    });

    it('forbids a plain HOD reading pending grades of a foreign department', async () => {
      const HOD = { userId: 'hod-user', roles: ['hod'], roleRows: HOD_ROWS };
      mockPrismaService.staff.findFirst.mockResolvedValue({ id: 'staff-9' });
      mockPrismaService.departments.findFirst.mockResolvedValue({
        id: 'dept-foreign',
        name: 'Foreign',
        organization_id: null,
        head_of_department_id: 'someone-else',
      });
      mockPrismaService.departments.findMany.mockResolvedValue([]);

      await expect(
        service.findPendingGrades('dept-foreign', 'tenant-1', HOD),
      ).rejects.toThrow('Missing delegated verify_grades permission');
      expect(mockPrismaService.grades.findMany).not.toHaveBeenCalled();
    });

    it('scopes a heading HODs pending grades to their headed departments', async () => {
      const HOD = { userId: 'hod-user', roles: ['hod'], roleRows: HOD_ROWS };
      mockPrismaService.staff.findFirst.mockResolvedValue({ id: 'staff-9' });
      mockPrismaService.departments.findFirst.mockResolvedValue({
        id: 'dept-1',
        name: 'Mathematics',
        organization_id: null,
        head_of_department_id: 'staff-9',
      });
      mockPrismaService.departments.findMany.mockResolvedValue([
        { id: 'dept-1', organization_id: null },
      ]);
      mockPrismaService.grades.findMany.mockResolvedValue([]);

      await service.findPendingGrades('dept-1', 'tenant-1', HOD);

      expect(mockPrismaService.grades.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            deleted_at: null,
            tenant_id: 'tenant-1',
            verified_at: null,
            subjects: { is: { department_id: 'dept-1' } },
            // FR-014: grades the caller entered are not offered for review.
            entered_by: { not: 'hod-user' },
            AND: [
              {
                OR: [
                  { organization_id: { in: ['held-school'] } },
                  {
                    organization_id: null,
                    class_sections: {
                      is: {
                        OR: [
                          {
                            classes: {
                              organization_id: { in: ['held-school'] },
                            },
                          },
                          {
                            programs: {
                              organization_id: { in: ['held-school'] },
                            },
                          },
                        ],
                      },
                    },
                  },
                ],
              },
            ],
          },
        }),
      );
    });

    // F0870: the verification queue must drain OLDEST-first on both branches.
    // Newest-first + a hard cap starved the overdue head of the queue forever.
    it('reads the pending queue oldest-first on the school-wide branch', async () => {
      mockPrismaService.departments.findFirst.mockResolvedValue({
        id: 'dept-1',
        name: 'Mathematics',
        tenant_id: 'tenant-1',
      });
      mockPrismaService.grades.findMany.mockResolvedValue([]);

      await service.findPendingGrades('dept-1', 'tenant-1');

      const args = mockPrismaService.grades.findMany.mock.calls[0][0];
      expect(args.orderBy).toEqual([{ created_at: 'asc' }, { id: 'asc' }]);
      expect(args.take).toBe(100);
    });

    it('reads the pending queue oldest-first on the department branch', async () => {
      const HOD = { userId: 'hod-user', roles: ['hod'], roleRows: HOD_ROWS };
      mockPrismaService.staff.findFirst.mockResolvedValue({ id: 'staff-9' });
      mockPrismaService.departments.findFirst.mockResolvedValue({
        id: 'dept-1',
        name: 'Mathematics',
        organization_id: null,
        head_of_department_id: 'staff-9',
      });
      mockPrismaService.departments.findMany.mockResolvedValue([
        { id: 'dept-1', organization_id: null },
      ]);
      mockPrismaService.grades.findMany.mockResolvedValue([]);

      await service.findPendingGrades('dept-1', 'tenant-1', HOD);

      const args = mockPrismaService.grades.findMany.mock.calls[0][0];
      expect(args.orderBy).toEqual([{ created_at: 'asc' }, { id: 'asc' }]);
    });

    it('forbids a HOD who heads no department from reading pending grades', async () => {
      const HOD = { userId: 'hod-user', roles: ['hod'], roleRows: HOD_ROWS };
      mockPrismaService.staff.findFirst.mockResolvedValue({ id: 'staff-9' });
      mockPrismaService.departments.findFirst.mockResolvedValue({
        id: 'dept-1',
        name: 'Mathematics',
        organization_id: null,
        head_of_department_id: null,
      });
      mockPrismaService.departments.findMany.mockResolvedValue([]);

      await expect(
        service.findPendingGrades('dept-1', 'tenant-1', HOD),
      ).rejects.toThrow('Missing delegated verify_grades permission');
      expect(mockPrismaService.grades.findMany).not.toHaveBeenCalled();
    });

    it('lets a privileged caller read school-wide pending grades', async () => {
      const ADMIN = {
        userId: 'admin-user',
        roles: ['admin'],
        roleRows: ADMIN_ROWS,
      };
      mockPrismaService.departments.findFirst.mockResolvedValue({
        id: 'dept-1',
        name: 'Mathematics',
        tenant_id: 'tenant-1',
        organization_id: null,
        head_of_department_id: null,
      });
      mockPrismaService.grades.findMany.mockResolvedValue([]);

      await service.findPendingGrades('dept-1', 'tenant-1', ADMIN);

      expect(mockPrismaService.grades.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            deleted_at: null,
            tenant_id: 'tenant-1',
            verified_at: null,
            subjects: { is: { department_id: 'dept-1' } },
            entered_by: { not: 'admin-user' },
            AND: [
              {
                OR: [
                  { organization_id: { in: ['held-school'] } },
                  {
                    organization_id: null,
                    class_sections: {
                      is: {
                        OR: [
                          {
                            classes: {
                              organization_id: { in: ['held-school'] },
                            },
                          },
                          {
                            programs: {
                              organization_id: { in: ['held-school'] },
                            },
                          },
                        ],
                      },
                    },
                  },
                ],
              },
            ],
          },
        }),
      );
      expect(mockPrismaService.staff.findFirst).not.toHaveBeenCalled();
    });
  });

  describe('findDelegations', () => {
    it('should return all delegations for a department', async () => {
      const mockDelegations = [
        { id: 'del-1', department_id: 'dept-1', is_active: true },
        { id: 'del-2', department_id: 'dept-1', is_active: false },
      ];
      mockPrismaService.department_delegations.findMany.mockResolvedValue(
        mockDelegations,
      );

      const result = await service.findDelegations('dept-1', 'tenant-1');

      expect(result).toHaveLength(2);
      expect(
        mockPrismaService.department_delegations.findMany,
      ).toHaveBeenCalledWith({
        where: { department_id: 'dept-1', tenant_id: 'tenant-1' },
        orderBy: { created_at: 'desc' },
        take: 100,
      });
    });
  });

  describe('findActiveDelegations', () => {
    it('returns active delegations enriched with the delegate identity', async () => {
      const rows = [
        { id: 'del-1', delegate_id: 'user-2', is_active: true },
        { id: 'del-2', delegate_id: 'user-3', is_active: true },
      ];
      mockPrismaService.department_delegations.findMany.mockResolvedValue(rows);
      mockPrismaService.profiles.findMany.mockResolvedValue([
        { id: 'user-2', full_name: 'Ms. Kone', email: 'kone@school.edu' },
        { id: 'user-3', full_name: 'Mr. Diallo', email: 'diallo@school.edu' },
      ]);

      const result = await service.findActiveDelegations('dept-1', 'tenant-1');

      expect(
        mockPrismaService.department_delegations.findMany,
      ).toHaveBeenCalledWith({
        where: {
          department_id: 'dept-1',
          tenant_id: 'tenant-1',
          is_active: true,
        },
        orderBy: { start_date: 'desc' },
        take: 100,
      });
      // delegate identity batch-fetched by id, scoped to the tenant
      expect(mockPrismaService.profiles.findMany).toHaveBeenCalledWith({
        where: { id: { in: ['user-2', 'user-3'] }, tenant_id: 'tenant-1' },
        select: { id: true, full_name: true, email: true },
      });
      expect(result[0].profiles).toEqual({
        id: 'user-2',
        full_name: 'Ms. Kone',
        email: 'kone@school.edu',
      });
      expect(result[1].profiles).toEqual({
        id: 'user-3',
        full_name: 'Mr. Diallo',
        email: 'diallo@school.edu',
      });
    });

    it('attaches profiles: null when a delegate has no profile row', async () => {
      mockPrismaService.department_delegations.findMany.mockResolvedValue([
        { id: 'del-1', delegate_id: 'ghost', is_active: true },
      ]);
      mockPrismaService.profiles.findMany.mockResolvedValue([]);

      const result = await service.findActiveDelegations('dept-1', 'tenant-1');

      expect(result[0].profiles).toBeNull();
    });

    it('skips the profile lookup when there are no active delegations', async () => {
      mockPrismaService.department_delegations.findMany.mockResolvedValue([]);

      const result = await service.findActiveDelegations('dept-1', 'tenant-1');

      expect(result).toEqual([]);
      expect(mockPrismaService.profiles.findMany).not.toHaveBeenCalled();
    });
  });

  describe('findDepartmentAnnouncements', () => {
    it('should return announcements authored by the given staff member', async () => {
      const mockAnnouncements = [
        { id: 'ann-1', author_id: 'staff-1', title: 'Meeting Tomorrow' },
        { id: 'ann-2', author_id: 'staff-1', title: 'Exam Schedule' },
      ];
      mockPrismaService.announcements.findMany.mockResolvedValue(
        mockAnnouncements,
      );
      mockPrismaService.departments.findFirst.mockResolvedValue({
        id: 'dept-1',
        name: 'Mathematics',
        organization_id: null,
        head_of_department_id: null,
      });

      const result = await service.findDepartmentAnnouncements(
        'dept-1',
        'staff-1',
        'tenant-1',
        { userId: 'admin-1', roles: ['admin'], roleRows: ADMIN_ROWS },
      );

      expect(result).toHaveLength(2);
      expect(mockPrismaService.announcements.findMany).toHaveBeenCalledWith({
        where: {
          tenant_id: 'tenant-1',
          department_id: 'dept-1',
          author_id: 'staff-1',
        },
        orderBy: { created_at: 'desc' },
        take: 20,
      });
    });

    it('should return empty array when no announcements exist', async () => {
      mockPrismaService.announcements.findMany.mockResolvedValue([]);
      mockPrismaService.departments.findFirst.mockResolvedValue({
        id: 'dept-1',
        name: 'Mathematics',
        organization_id: null,
        head_of_department_id: null,
      });

      const result = await service.findDepartmentAnnouncements(
        'dept-1',
        'staff-1',
        'tenant-1',
        { userId: 'admin-1', roles: ['admin'], roleRows: ADMIN_ROWS },
      );

      expect(result).toEqual([]);
    });
  });

  describe('object-level headship authorization', () => {
    const HOD = { userId: 'hod-user', roles: ['hod'], roleRows: HOD_ROWS };

    it('lets a heading HOD create a delegation on their department', async () => {
      // staff resolve → caller heads the target dept
      mockPrismaService.staff.findFirst.mockResolvedValue({ id: 'staff-9' });
      mockPrismaService.departments.findFirst
        .mockResolvedValueOnce({
          id: 'dept-1',
          name: 'Mathematics',
          organization_id: 'org-1',
          head_of_department_id: 'staff-9',
        })
        .mockResolvedValueOnce({
          id: 'dept-1',
          name: 'Mathematics',
          organization_id: 'org-1',
          head_of_department_id: 'staff-9',
        });
      mockPrismaService.department_delegations.create.mockResolvedValue({
        id: 'deleg-9',
      });

      const result = await service.createDelegation(
        {
          department_id: 'dept-1',
          delegate_id: 'staff-2',
          delegator_id: 'hod-user',
          tenant_id: 'tenant-1',
          permission_scope: { permission: 'verify_grades' },
          permission_key: 'verify_grades',
        } as any,
        HOD,
      );

      expect(result.id).toBe('deleg-9');
    });

    it('forbids a non-heading HOD from creating a delegation (no write)', async () => {
      mockPrismaService.staff.findFirst.mockResolvedValue({ id: 'staff-9' });
      mockPrismaService.departments.findFirst.mockResolvedValue({
        id: 'dept-1',
        name: 'Mathematics',
        organization_id: 'org-1',
        head_of_department_id: 'someone-else',
      });

      await expect(
        service.createDelegation(
          {
            department_id: 'dept-1',
            delegate_id: 'staff-2',
            delegator_id: 'hod-user',
            tenant_id: 'tenant-1',
            permission_scope: { permission: 'verify_grades' },
            permission_key: 'verify_grades',
          } as any,
          HOD,
        ),
      ).rejects.toThrow('You do not head this department');
      expect(
        mockPrismaService.department_delegations.create,
      ).not.toHaveBeenCalled();
    });

    it('forbids an HOD with no staff row from creating a delegation', async () => {
      mockPrismaService.staff.findFirst.mockResolvedValue(null);
      mockPrismaService.departments.findFirst.mockResolvedValue({
        id: 'dept-1',
        name: 'Mathematics',
        organization_id: 'org-1',
        head_of_department_id: 'staff-9',
      });

      await expect(
        service.createDelegation(
          {
            department_id: 'dept-1',
            delegate_id: 'staff-2',
            delegator_id: 'hod-user',
            tenant_id: 'tenant-1',
            permission_scope: { permission: 'verify_grades' },
            permission_key: 'verify_grades',
          } as any,
          HOD,
        ),
      ).rejects.toThrow('You do not head this department');
      expect(
        mockPrismaService.department_delegations.create,
      ).not.toHaveBeenCalled();
    });

    it('lets an HOD revoke their own delegation', async () => {
      mockPrismaService.department_delegations.findFirst.mockResolvedValue({
        id: 'deleg-1',
        delegator_id: 'hod-user',
        department_id: 'dept-1',
      });
      mockPrismaService.department_delegations.update.mockResolvedValue({
        id: 'deleg-1',
        is_active: false,
      });
      mockPrismaService.departments.findFirst.mockResolvedValue({
        id: 'dept-1',
        name: 'Mathematics',
        organization_id: null,
        head_of_department_id: 'staff-9',
      });

      const result = await service.revokeDelegation('deleg-1', 'tenant-1', HOD);

      expect(result.is_active).toBe(false);
      // own delegation → no headship lookup needed
      expect(mockPrismaService.staff.findFirst).not.toHaveBeenCalled();
    });

    it('lets an HOD revoke a delegation on a department they head', async () => {
      mockPrismaService.department_delegations.findFirst.mockResolvedValue({
        id: 'deleg-2',
        delegator_id: 'other-user',
        department_id: 'dept-1',
      });
      mockPrismaService.staff.findFirst.mockResolvedValue({ id: 'staff-9' });
      mockPrismaService.departments.findFirst.mockResolvedValue({
        id: 'dept-1',
        name: 'Mathematics',
        organization_id: null,
        head_of_department_id: 'staff-9',
      });
      mockPrismaService.department_delegations.update.mockResolvedValue({
        id: 'deleg-2',
        is_active: false,
      });

      const result = await service.revokeDelegation('deleg-2', 'tenant-1', HOD);

      expect(result.is_active).toBe(false);
    });

    it("forbids an HOD revoking another's delegation outside their headship (no write)", async () => {
      mockPrismaService.department_delegations.findFirst.mockResolvedValue({
        id: 'deleg-3',
        delegator_id: 'other-user',
        department_id: 'dept-2',
      });
      mockPrismaService.staff.findFirst.mockResolvedValue({ id: 'staff-9' });
      mockPrismaService.departments.findFirst.mockResolvedValue({
        id: 'dept-2',
        name: 'Foreign',
        organization_id: null,
        head_of_department_id: 'someone-else',
      });

      await expect(
        service.revokeDelegation('deleg-3', 'tenant-1', HOD),
      ).rejects.toThrow('You do not head this department');
      expect(
        mockPrismaService.department_delegations.update,
      ).not.toHaveBeenCalled();
    });

    it('scopes HOD grade verification to grades in their department', async () => {
      // Heads an explicit department; all requested grades belong to it.
      mockPrismaService.staff.findFirst.mockResolvedValue({ id: 'staff-9' });
      mockPrismaService.departments.findFirst.mockResolvedValue({
        id: 'dept-sciences',
        name: 'Sciences',
        organization_id: null,
        head_of_department_id: 'staff-9',
      });
      mockPrismaService.departments.findMany.mockResolvedValue([
        { id: 'dept-sciences', organization_id: null },
      ]);
      mockPrismaService.grades.findMany.mockResolvedValue([
        { id: 'g-1', subjects: { department_id: 'dept-sciences' } },
        { id: 'g-2', subjects: { department_id: 'dept-sciences' } },
      ]);
      mockPrismaService.grades.updateMany.mockResolvedValue({ count: 2 });

      const result = await service.verifyGrades(
        ['g-1', 'g-2'],
        'hod-user',
        'tenant-1',
        ['hod'],
        HOD_ROWS,
      );

      expect(result.count).toBe(2);
      expect(mockPrismaService.grades.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            subjects: {
              is: { department_id: { in: ['dept-sciences'] } },
            },
          }),
        }),
      );
    });

    it('forbids an HOD verifying grades outside their department (no write)', async () => {
      mockPrismaService.staff.findFirst.mockResolvedValue({ id: 'staff-9' });
      mockPrismaService.departments.findMany.mockResolvedValue([
        { id: 'dept-sciences', organization_id: null },
      ]);
      mockPrismaService.departments.findFirst.mockImplementation(({ where }) =>
        Promise.resolve({
          id: where.id,
          name: where.id,
          organization_id: null,
          head_of_department_id: null,
        }),
      );
      mockPrismaService.grades.findMany.mockResolvedValue([
        { id: 'g-1', subjects: { department_id: 'dept-sciences' } },
        { id: 'g-foreign', subjects: { department_id: 'dept-foreign' } },
      ]);

      await expect(
        service.verifyGrades(
          ['g-1', 'g-foreign'],
          'hod-user',
          'tenant-1',
          ['hod'],
          HOD_ROWS,
        ),
      ).rejects.toThrow('Missing delegated verify_grades permission');
      expect(mockPrismaService.grades.updateMany).not.toHaveBeenCalled();
    });

    it('forbids an HOD heading no department from verifying grades', async () => {
      mockPrismaService.staff.findFirst.mockResolvedValue({ id: 'staff-9' });
      mockPrismaService.departments.findFirst.mockResolvedValue({
        id: 'dept-sciences',
        name: 'Sciences',
        organization_id: null,
        head_of_department_id: null,
      });
      mockPrismaService.departments.findMany.mockResolvedValue([]);
      mockPrismaService.grades.findMany.mockResolvedValue([
        { id: 'g-1', subjects: { department_id: 'dept-sciences' } },
      ]);

      await expect(
        service.verifyGrades(
          ['g-1'],
          'hod-user',
          'tenant-1',
          ['hod'],
          HOD_ROWS,
        ),
      ).rejects.toThrow('Missing delegated verify_grades permission');
      expect(mockPrismaService.grades.updateMany).not.toHaveBeenCalled();
    });
  });

  describe('object-level headship authorization — READS', () => {
    const HOD = { userId: 'hod-user', roles: ['hod'], roleRows: HOD_ROWS };
    const ADMIN = {
      userId: 'admin-user',
      roles: ['admin'],
      roleRows: ADMIN_ROWS,
    };

    it('lets a privileged caller (admin) read any department by id', async () => {
      mockPrismaService.departments.findFirst.mockResolvedValue({
        id: 'dept-9',
        name: 'Sciences',
      });

      const result = await service.findDepartmentById(
        'dept-9',
        'tenant-1',
        ADMIN,
      );

      expect(result.id).toBe('dept-9');
      // privileged → no staff/headship lookup
      expect(mockPrismaService.staff.findFirst).not.toHaveBeenCalled();
    });

    it('lets a heading HOD read the department they head', async () => {
      mockPrismaService.staff.findFirst.mockResolvedValue({ id: 'staff-9' });
      mockPrismaService.departments.findFirst
        .mockResolvedValueOnce({ head_of_department_id: 'staff-9' }) // headship
        .mockResolvedValueOnce({ id: 'dept-1', name: 'Maths' }); // row

      const result = await service.findDepartmentById(
        'dept-1',
        'tenant-1',
        HOD,
      );

      expect(result.id).toBe('dept-1');
    });

    it('forbids a plain HOD reading a foreign department (staff list)', async () => {
      mockPrismaService.staff.findFirst.mockResolvedValue({ id: 'staff-9' });
      mockPrismaService.departments.findFirst.mockResolvedValue({
        head_of_department_id: 'someone-else',
      });

      await expect(
        service.findDepartmentStaff('dept-foreign', 'tenant-1', HOD),
      ).rejects.toThrow('You do not head this department');
      expect(mockPrismaService.staff.findMany).not.toHaveBeenCalled();
    });

    it('forbids a plain HOD counting staff of a foreign department', async () => {
      mockPrismaService.staff.findFirst.mockResolvedValue({ id: 'staff-9' });
      mockPrismaService.departments.findFirst.mockResolvedValue({
        head_of_department_id: 'someone-else',
      });

      await expect(
        service.countDepartmentStaff('dept-foreign', 'tenant-1', HOD),
      ).rejects.toThrow('You do not head this department');
      expect(mockPrismaService.staff.count).not.toHaveBeenCalled();
    });

    it('forbids a plain HOD reading subjects of a foreign department', async () => {
      mockPrismaService.staff.findFirst.mockResolvedValue({ id: 'staff-9' });
      mockPrismaService.departments.findFirst.mockResolvedValue({
        head_of_department_id: 'someone-else',
      });

      await expect(
        service.findDepartmentSubjects('dept-foreign', 'tenant-1', HOD),
      ).rejects.toThrow('You do not head this department');
      expect(mockPrismaService.subjects.findMany).not.toHaveBeenCalled();
    });

    it('forbids a plain HOD reading stats of a foreign department (no delegation to grades)', async () => {
      mockPrismaService.staff.findFirst.mockResolvedValue({ id: 'staff-9' });
      mockPrismaService.departments.findFirst.mockResolvedValue({
        head_of_department_id: 'someone-else',
      });

      await expect(
        service.getStats('dept-foreign', 'tenant-1', HOD),
      ).rejects.toThrow('You do not head this department');
      // headship blocked before the stats aggregation runs
      expect(mockPrismaService.staff.count).not.toHaveBeenCalled();
    });

    it('lets a privileged caller read stats for any department', async () => {
      mockPrismaService.departments.findFirst.mockResolvedValue({
        id: 'dept-1',
        name: 'Mathematics',
      });
      mockPrismaService.staff.count.mockResolvedValue(3);
      mockPrismaService.department_delegations.count.mockResolvedValue(0);
      mockPrismaService.grades.count.mockResolvedValue(0);

      const result = await service.getStats('dept-1', 'tenant-1', ADMIN);

      expect(result.departmentName).toBe('Mathematics');
      expect(mockPrismaService.staff.findFirst).not.toHaveBeenCalled();
    });
  });

  describe('createAnnouncement', () => {
    it('creates a published announcement with an explicit department [PENDING MIGRATION — NOT DEPLOYED: announcement_department_recipients]', async () => {
      const inputData = {
        title: 'New Policy',
        content: 'Details here',
        tenantId: 'tenant-1',
        departmentId: 'dept-1',
        authorId: 'staff-1',
        targetAudience: 'staff',
      };
      const mockCreated = { id: 'ann-1', ...inputData, is_published: true };
      mockPrismaService.departments.findFirst.mockResolvedValue({
        id: 'dept-1',
        name: 'Sciences',
        organization_id: 'org-1',
        head_of_department_id: null,
      });
      mockPrismaService.announcements.create.mockResolvedValue(mockCreated);
      mockPrismaService.$queryRaw.mockResolvedValue([
        { user_id: 'staff-recipient-1' },
      ]);

      const result = await service.createAnnouncement(inputData, {
        userId: 'admin-1',
        roles: ['admin'],
        roleRows: ADMIN_ROWS,
      });

      expect(result.id).toBe('ann-1');
      expect(mockPrismaService.announcements.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          title: 'New Policy',
          department_id: 'dept-1',
          organization_id: 'org-1',
          is_published: true,
          publish_at: expect.any(Date),
        }),
      });
      expect(
        mockPrismaService.announcement_department_recipients.createMany,
      ).toHaveBeenCalledWith({
        data: [
          {
            tenant_id: 'tenant-1',
            announcement_id: 'ann-1',
            user_id: 'staff-recipient-1',
          },
        ],
        skipDuplicates: true,
      });
    });
  });
});
