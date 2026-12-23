// INV-VERIFY-024-TOPOLOGY: Verifies the acceptance manifest references real Jest case titles in sibling spec files, a repository artifact.
import { Test, TestingModule } from '@nestjs/testing';
import { DepartmentsService } from './departments.service';
import { NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { readFileSync } from 'fs';
import { join } from 'path';
import {
  ApplicabilityRow,
  DepartmentAdverseCategory,
  DepartmentAtomicRow,
  EvidenceItem,
  assertDepartmentAcceptance,
} from '../common/graph-department-acceptance-policy-helper';
import { DepartmentLeafScope } from './department-scope.helper';

// Feature 13 FR-002: every service call carries the tenant + leaf scope the
// department capability was granted at (DepartmentCapabilityGuard).
const SCOPE: DepartmentLeafScope = {
  tenantId: 'tenant-1',
  organizationIds: ['school-1'],
};
const SCOPE_TN1: DepartmentLeafScope = {
  tenantId: 'tn1',
  organizationIds: ['sch1', 's1'],
};
const IN_SCOPE = { in: ['school-1'] };

describe('DepartmentsService', () => {
  let service: DepartmentsService;

  const mockPrismaService = {
    departments: {
      create: jest.fn(),
      createMany: jest.fn(),
      createManyAndReturn: jest.fn(),
      findMany: jest.fn(),
      count: jest.fn(),
      findFirst: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
      deleteMany: jest.fn(),
    },
    staff: {
      count: jest.fn(),
      findFirst: jest.fn(),
      findMany: jest.fn(),
    },
    organizations: {
      findFirst: jest.fn(),
    },
    staff_departments: {
      count: jest.fn(),
    },
    hod_assignments: {
      count: jest.fn(),
      findMany: jest.fn(),
    },
    department_delegations: {
      count: jest.fn(),
      findMany: jest.fn(),
    },
    subjects: {
      count: jest.fn(),
    },
    assessments: {
      count: jest.fn(),
    },
    grades: {
      count: jest.fn(),
    },
    // Feature 13 BP-AUDIT-WRITE-001: department.* facts are written on the
    // same transaction client as the department write.
    audit_logs: {
      create: jest.fn(),
      createMany: jest.fn(),
    },
    schools: {
      findMany: jest.fn(),
    },
    // The delete now runs inside deleteParentWithLockedGuard: it locks the
    // department FOR UPDATE and runs the dependency count in the SAME
    // transaction, because all three children are ON DELETE CASCADE (the
    // comment that claimed RESTRICT was wrong). The tx client is this same mock
    // so the per-delegate assertions below still apply.
    $queryRaw: jest.fn().mockResolvedValue([{ id: 'dept-1' }]),
    $transaction: jest.fn(),
  };

  beforeEach(async () => {
    mockPrismaService.$queryRaw.mockResolvedValue([{ id: 'dept-1' }]);
    mockPrismaService.$transaction.mockImplementation((arg: unknown) =>
      typeof arg === 'function'
        ? (arg as (tx: unknown) => unknown)(mockPrismaService)
        : Promise.all(arg as Promise<unknown>[]),
    );
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        DepartmentsService,
        {
          provide: PrismaService,
          useValue: mockPrismaService,
        },
      ],
    }).compile();

    service = module.get<DepartmentsService>(DepartmentsService);

    // R15-02: by default, FK lookups resolve in-tenant so existing create/
    // update/bulk tests that carry head_of_department_id/school_id pass the
    // guard. Tests that exercise the cross-tenant rejection override these.
    mockPrismaService.staff.findFirst.mockResolvedValue({ id: 'staff-1' });
    mockPrismaService.organizations.findFirst.mockResolvedValue({
      id: 'org-1',
    });
    mockPrismaService.departments.findFirst.mockResolvedValue({ id: 'dept-1' });
    mockPrismaService.departments.count.mockResolvedValue(0);
    // A move to another school reads these; an empty department by default.
    mockPrismaService.hod_assignments.findMany.mockResolvedValue([]);
    mockPrismaService.department_delegations.findMany.mockResolvedValue([]);
    mockPrismaService.subjects.count.mockResolvedValue(0);
    mockPrismaService.assessments.count.mockResolvedValue(0);
    mockPrismaService.grades.count.mockResolvedValue(0);
    mockPrismaService.schools.findMany.mockResolvedValue([
      { id: 'school-row-1', organization_id: 'school-1' },
    ]);
    mockPrismaService.audit_logs.createMany.mockResolvedValue({ count: 1 });
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('create', () => {
    it('should create a department scoped to tenant', async () => {
      const createDto = {
        name: 'Mathematics',
        description: 'Math department',
        school_id: 'school-1',
      };
      const mockResult = { id: 'dept-1', tenant_id: 'tenant-1', ...createDto };
      mockPrismaService.departments.create.mockResolvedValue(mockResult);

      const result = await service.create(createDto, SCOPE);

      expect(result.id).toBe('dept-1');
      expect(mockPrismaService.departments.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            tenant_id: 'tenant-1',
            name: 'Mathematics',
          }),
        }),
      );
    });

    it('R15-02: rejects a cross-tenant head_of_department_id and does not write', async () => {
      // The supplied staff id belongs to no row in this tenant.
      mockPrismaService.staff.findFirst.mockResolvedValue(null);

      await expect(
        service.create(
          {
            name: 'Math',
            head_of_department_id: 'foreign-staff',
            school_id: 'school-1',
          } as any,
          SCOPE,
        ),
      ).rejects.toThrow('Head of department not found');
      expect(mockPrismaService.departments.create).not.toHaveBeenCalled();
    });

    it('R15-02: rejects a cross-tenant school_id and does not write', async () => {
      mockPrismaService.organizations.findFirst.mockResolvedValue(null);

      await expect(
        service.create(
          { name: 'Math', school_id: 'foreign-org' } as any,
          SCOPE,
        ),
      ).rejects.toThrow('School not found');
      expect(mockPrismaService.departments.create).not.toHaveBeenCalled();
    });
  });

  describe('createBulk', () => {
    it('creates many departments forcing the caller tenant, ignoring body tenant', async () => {
      mockPrismaService.departments.createManyAndReturn.mockResolvedValue([
        { id: 'd-sci', organization_id: 'school-1' },
        { id: 'd-art', organization_id: 'school-1' },
      ]);

      const result = await service.createBulk(
        [
          {
            name: 'Science',
            code: 'SCI',
            tenant_id: 'evil',
            school_id: 'school-1',
          },
          { name: 'Arts', code: 'ART', school_id: 'school-1' },
        ] as any,
        SCOPE,
      );

      const arg =
        mockPrismaService.departments.createManyAndReturn.mock.calls[0][0];
      expect(arg.data).toHaveLength(2);
      expect(arg.data[0]).toEqual(
        expect.objectContaining({
          tenant_id: 'tenant-1',
          name: 'Science',
          organization_id: 'school-1',
        }),
      );
      // INV-CONTRACT-008: departments.school_id was DROPPED by applied
      // 20260528000001; naming it in the INSERT column list is a 42703.
      expect(arg.data[0]).not.toHaveProperty('school_id');
      // body tenant_id must not leak through
      expect(arg.data[0].tenant_id).toBe('tenant-1');
      expect(result).toEqual({ success: true, created: 2 });
      // One department.created fact per inserted row, same transaction.
      const audit = mockPrismaService.audit_logs.createMany.mock.calls[0][0];
      expect(audit.data.map((f: any) => f.resource_id)).toEqual([
        'd-sci',
        'd-art',
      ]);
    });

    it('R15-02: whole-batch rejects when any item carries a cross-tenant FK', async () => {
      // The second item points head_of_department_id at foreign staff.
      mockPrismaService.staff.findFirst.mockImplementation(({ where }: any) =>
        where.id === 'foreign-staff' ? null : { id: where.id },
      );

      await expect(
        service.createBulk(
          [
            { name: 'Science', code: 'SCI', school_id: 'school-1' },
            {
              name: 'Arts',
              head_of_department_id: 'foreign-staff',
              school_id: 'school-1',
            },
          ] as any,
          SCOPE,
        ),
      ).rejects.toThrow('Head of department not found');
      // Whole-batch reject: nothing is written.
      expect(
        mockPrismaService.departments.createManyAndReturn,
      ).not.toHaveBeenCalled();
      expect(mockPrismaService.audit_logs.createMany).not.toHaveBeenCalled();
    });
  });

  describe('findAll', () => {
    it('should return all departments for a tenant', async () => {
      const mockDepartments = [
        { id: 'dept-1', name: 'Mathematics', tenant_id: 'tenant-1' },
        { id: 'dept-2', name: 'Sciences', tenant_id: 'tenant-1' },
      ];
      mockPrismaService.departments.count
        .mockResolvedValueOnce(2)
        .mockResolvedValueOnce(0);
      mockPrismaService.departments.findMany.mockResolvedValue(mockDepartments);

      const result = await service.findAll(SCOPE);

      expect(result.data).toHaveLength(2);
      expect(result.meta).toEqual({
        total: 2,
        page: 1,
        limit: 25,
        hasMore: false,
      });
      expect(mockPrismaService.departments.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { tenant_id: 'tenant-1', organization_id: IN_SCOPE },
        }),
      );
    });

    it('should return empty array when no departments exist', async () => {
      mockPrismaService.departments.findMany.mockResolvedValue([]);

      const result = await service.findAll(SCOPE);

      expect(result.data).toHaveLength(0);
    });

    it('should filter by school when schoolId is provided', async () => {
      mockPrismaService.departments.findMany.mockResolvedValue([]);

      await service.findAll(SCOPE, { schoolId: 'school-1' });

      // The wire parameter is still schoolId; the APPLIED column it filters is
      // organization_id (school_id no longer exists on this database).
      expect(mockPrismaService.departments.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { tenant_id: 'tenant-1', organization_id: IN_SCOPE },
        }),
      );
    });

    it('applies an exact name predicate before the 100-row cap', async () => {
      const target = {
        id: 'dept-target',
        name: 'Zoology',
        tenant_id: 'tenant-1',
        organization_id: 'school-1',
      };
      const departments = [
        ...Array.from({ length: 100 }, (_, index) => ({
          id: `dept-${index}`,
          name: `Department ${String(index).padStart(3, '0')}`,
          tenant_id: 'tenant-1',
          organization_id: 'school-1',
        })),
        target,
      ];
      mockPrismaService.departments.count
        .mockResolvedValueOnce(101)
        .mockResolvedValueOnce(0)
        .mockResolvedValueOnce(1)
        .mockResolvedValueOnce(0);
      mockPrismaService.departments.findMany.mockImplementation(
        ({ where, skip, take }: any) => {
          const name =
            typeof where.name === 'string' ? where.name : where.name?.equals;
          const rows = departments
            .filter(
              (department) =>
                department.tenant_id === where.tenant_id &&
                where.organization_id.in.includes(department.organization_id) &&
                (!name || department.name.toLowerCase() === name.toLowerCase()),
            )
            .sort((left, right) => left.name.localeCompare(right.name));
          return Promise.resolve(rows.slice(skip, skip + take));
        },
      );

      const unfiltered = await service.findAll(SCOPE, {
        schoolId: 'school-1',
      });
      const filtered = await service.findAll(SCOPE, {
        schoolId: 'school-1',
        name: 'zoology',
      });

      expect(unfiltered.data).toHaveLength(25);
      expect(unfiltered.data).not.toContainEqual(target);
      expect(filtered.data).toEqual([target]);
      expect(mockPrismaService.departments.findMany.mock.calls[1][0]).toEqual({
        where: {
          tenant_id: 'tenant-1',
          organization_id: IN_SCOPE,
          name: { equals: 'zoology', mode: 'insensitive' },
        },
        omit: { school_id: true },
        orderBy: [{ name: 'asc' }, { id: 'asc' }],
        skip: 0,
        take: 25,
      });
    });

    it('should order results by name ascending', async () => {
      mockPrismaService.departments.findMany.mockResolvedValue([]);

      await service.findAll(SCOPE);

      expect(mockPrismaService.departments.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ orderBy: [{ name: 'asc' }, { id: 'asc' }] }),
      );
    });

    it('keeps department 101 reachable on the next stable page', async () => {
      const row101 = { id: 'dept-101', name: 'Zoology' };
      mockPrismaService.departments.count
        .mockResolvedValueOnce(101)
        .mockResolvedValueOnce(50);
      mockPrismaService.departments.findMany.mockResolvedValue([row101]);

      const result = await service.findAll(SCOPE, { page: 5, limit: 25 });

      expect(result.data).toEqual([row101]);
      expect(result.meta).toEqual({
        total: 101,
        page: 5,
        limit: 25,
        hasMore: false,
      });
      expect(result.summary).toEqual({ total: 101, withHeads: 50, vacant: 51 });
      expect(mockPrismaService.departments.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ skip: 100, take: 25 }),
      );
    });
  });

  describe('findOne', () => {
    it('should return a department when found', async () => {
      const mockDept = {
        id: 'dept-1',
        name: 'Mathematics',
        tenant_id: 'tenant-1',
      };
      mockPrismaService.departments.findFirst.mockResolvedValue(mockDept);

      const result = await service.findOne('dept-1', SCOPE);

      expect(result.id).toBe('dept-1');
    });

    it('should throw NotFoundException when department not found', async () => {
      mockPrismaService.departments.findFirst.mockResolvedValue(null);

      await expect(service.findOne('nonexistent', SCOPE)).rejects.toThrow(
        'Department not found',
      );
    });

    it('PII clamp: staff projection is a narrow select with no financial/identity columns', async () => {
      mockPrismaService.departments.findFirst.mockResolvedValue({
        id: 'dept-1',
      });
      await service.findOne('dept-1', SCOPE);
      const arg = mockPrismaService.departments.findFirst.mock.calls[0][0];
      const staff = arg.include.staff_departments.include.staff;
      // Whole-row include leak is gone; a clamped select is used (HOD-exposed).
      expect(staff.include).toBeUndefined();
      expect(staff.select).toEqual({
        id: true,
        staff_number: true,
        designation: true,
        profiles: { select: { full_name: true } },
      });
      for (const banned of [
        'salary',
        'national_id',
        'bank_name',
        'bank_account_number',
        'tax_pin',
        'nssf_number',
        'nhif_number',
        'tsc_number',
        'date_of_birth',
        'address',
      ]) {
        expect(staff.select[banned]).toBeUndefined();
      }
    });
  });

  describe('update', () => {
    it('should update a department', async () => {
      const mockDept = {
        id: 'dept-1',
        name: 'Mathematics',
        tenant_id: 'tenant-1',
      };
      mockPrismaService.departments.findFirst.mockResolvedValue(mockDept);
      mockPrismaService.departments.update.mockResolvedValue({
        ...mockDept,
        name: 'Advanced Mathematics',
      });

      const result = await service.update(
        'dept-1',
        { name: 'Advanced Mathematics' },
        SCOPE,
      );

      expect(result.name).toBe('Advanced Mathematics');
    });

    it('R15-02: rejects an update that sets a cross-tenant head_of_department_id', async () => {
      mockPrismaService.departments.findFirst.mockResolvedValue({
        id: 'dept-1',
        tenant_id: 'tenant-1',
      });
      mockPrismaService.staff.findFirst.mockResolvedValue(null);

      await expect(
        service.update(
          'dept-1',
          { head_of_department_id: 'foreign-staff' },
          SCOPE,
        ),
      ).rejects.toThrow('Head of department not found');
      expect(mockPrismaService.departments.update).not.toHaveBeenCalled();
    });
  });

  describe('remove', () => {
    it('should delete a department when no dependents exist', async () => {
      const mockDept = {
        id: 'dept-1',
        name: 'Mathematics',
        tenant_id: 'tenant-1',
      };
      mockPrismaService.departments.findFirst.mockResolvedValue(mockDept);
      // R11-07: guard counts must be zero for the hard delete to proceed.
      mockPrismaService.staff_departments.count.mockResolvedValue(0);
      mockPrismaService.hod_assignments.count.mockResolvedValue(0);
      mockPrismaService.department_delegations.count.mockResolvedValue(0);
      mockPrismaService.departments.deleteMany.mockResolvedValue({ count: 1 });

      const result = await service.remove('dept-1', SCOPE);

      expect(result.count).toBe(1);
      expect(mockPrismaService.staff_departments.count).toHaveBeenCalledWith({
        where: {
          department_id: 'dept-1',
          tenant_id: 'tenant-1',
          left_at: null,
        },
      });
      expect(mockPrismaService.departments.deleteMany).toHaveBeenCalledWith({
        where: {
          id: 'dept-1',
          tenant_id: 'tenant-1',
          organization_id: IN_SCOPE,
        },
      });
    });

    it('REGRESSION: locks the department and counts dependents in ONE transaction', async () => {
      // All three children are ON DELETE CASCADE, so an HOD assignment or staff
      // posting committed between an unlocked count and the delete was erased
      // while both requests reported success. A `justified: child FK is
      // RESTRICT` comment used to sit on this guard asserting the opposite.
      mockPrismaService.departments.findFirst.mockResolvedValue({
        id: 'dept-1',
      });
      mockPrismaService.staff_departments.count.mockResolvedValue(0);
      mockPrismaService.hod_assignments.count.mockResolvedValue(0);
      mockPrismaService.department_delegations.count.mockResolvedValue(0);
      mockPrismaService.departments.deleteMany.mockResolvedValue({ count: 1 });

      await service.remove('dept-1', SCOPE);

      expect(mockPrismaService.$transaction).toHaveBeenCalled();
      expect(typeof mockPrismaService.$transaction.mock.calls[0][0]).toBe(
        'function',
      );
      const sql = JSON.stringify(mockPrismaService.$queryRaw.mock.calls[0][0]);
      expect(sql).toMatch(/FOR UPDATE/);
      expect(sql).toMatch(/public\.departments/);
    });

    it('404s when the department vanished before the lock was taken', async () => {
      mockPrismaService.departments.findFirst.mockResolvedValue({
        id: 'dept-1',
      });
      mockPrismaService.$queryRaw.mockResolvedValue([]);

      await expect(service.remove('dept-1', SCOPE)).rejects.toThrow(
        NotFoundException,
      );
      expect(mockPrismaService.departments.deleteMany).not.toHaveBeenCalled();
    });

    it('blocks the delete with 409 when an active staff membership exists (R11-07)', async () => {
      const { ConflictException } = require('@nestjs/common');
      mockPrismaService.departments.findFirst.mockResolvedValue({
        id: 'dept-1',
        tenant_id: 'tenant-1',
      });
      mockPrismaService.staff_departments.count.mockResolvedValue(2);
      mockPrismaService.hod_assignments.count.mockResolvedValue(0);
      mockPrismaService.department_delegations.count.mockResolvedValue(0);

      await expect(service.remove('dept-1', SCOPE)).rejects.toThrow(
        ConflictException,
      );
      expect(mockPrismaService.departments.deleteMany).not.toHaveBeenCalled();
    });

    it('blocks the delete with 409 when an HOD assignment exists (R11-07)', async () => {
      const { ConflictException } = require('@nestjs/common');
      mockPrismaService.departments.findFirst.mockResolvedValue({
        id: 'dept-1',
        tenant_id: 'tenant-1',
      });
      mockPrismaService.staff_departments.count.mockResolvedValue(0);
      mockPrismaService.hod_assignments.count.mockResolvedValue(1);
      mockPrismaService.department_delegations.count.mockResolvedValue(0);

      await expect(service.remove('dept-1', SCOPE)).rejects.toThrow(
        ConflictException,
      );
      expect(mockPrismaService.departments.deleteMany).not.toHaveBeenCalled();
    });

    it('blocks the delete with 409 when a delegation exists (R11-07)', async () => {
      const { ConflictException } = require('@nestjs/common');
      mockPrismaService.departments.findFirst.mockResolvedValue({
        id: 'dept-1',
        tenant_id: 'tenant-1',
      });
      mockPrismaService.staff_departments.count.mockResolvedValue(0);
      mockPrismaService.hod_assignments.count.mockResolvedValue(0);
      mockPrismaService.department_delegations.count.mockResolvedValue(3);

      await expect(service.remove('dept-1', SCOPE)).rejects.toThrow(
        ConflictException,
      );
      expect(mockPrismaService.departments.deleteMany).not.toHaveBeenCalled();
    });
  });

  describe('getStats', () => {
    it('returns authoritative department-linked course, assessment, grade, and pass metrics', async () => {
      mockPrismaService.staff_departments.count.mockResolvedValue(3);
      mockPrismaService.staff.count.mockResolvedValue(2);
      mockPrismaService.hod_assignments.count.mockResolvedValue(1);
      mockPrismaService.department_delegations.count.mockResolvedValue(0);
      mockPrismaService.subjects.count.mockResolvedValue(4);
      mockPrismaService.assessments.count.mockResolvedValue(3);
      mockPrismaService.grades.count
        .mockResolvedValueOnce(2)
        .mockResolvedValueOnce(8)
        .mockResolvedValueOnce(6);

      const result = await service.getStats('dept-1', SCOPE);

      expect(result.staffCount).toBe(5); // 3 from join table + 2 legacy
      expect(result.hodCount).toBe(1);
      expect(result.coursesCount).toBe(4);
      expect(result.activeAssessments).toBe(3);
      expect(result.pendingGrades).toBe(2);
      expect(result.passRate).toBe(75);

      expect(mockPrismaService.subjects.count).toHaveBeenCalledWith({
        where: {
          tenant_id: 'tenant-1',
          department_id: 'dept-1',
          is_active: true,
        },
      });
      expect(mockPrismaService.assessments.count).toHaveBeenCalledWith({
        where: {
          tenant_id: 'tenant-1',
          OR: [
            {
              organization_id: 'school-1',
              OR: [
                { class_section_id: null },
                { classes: { organization_id: 'school-1' } },
              ],
            },
            { organization_id: null, classes: { organization_id: IN_SCOPE } },
          ],
          is_published: true,
          subjects: {
            is: { tenant_id: 'tenant-1', department_id: 'dept-1' },
          },
        },
      });
      expect(mockPrismaService.grades.count).toHaveBeenNthCalledWith(1, {
        where: {
          tenant_id: 'tenant-1',
          OR: [
            { organization_id: IN_SCOPE },
            {
              organization_id: null,
              class_sections: {
                is: {
                  OR: [
                    { classes: { organization_id: IN_SCOPE } },
                    { programs: { organization_id: IN_SCOPE } },
                  ],
                },
              },
            },
          ],
          deleted_at: null,
          verified_at: null,
          subjects: {
            is: { tenant_id: 'tenant-1', department_id: 'dept-1' },
          },
        },
      });
      expect(mockPrismaService.grades.count).toHaveBeenNthCalledWith(
        3,
        expect.objectContaining({
          where: expect.objectContaining({ percentage: { gte: 50 } }),
        }),
      );
    });

    it('returns a measured zero pass rate when the department has no valid grades', async () => {
      mockPrismaService.staff_departments.count.mockResolvedValue(0);
      mockPrismaService.staff.count.mockResolvedValue(0);
      mockPrismaService.hod_assignments.count.mockResolvedValue(0);
      mockPrismaService.department_delegations.count.mockResolvedValue(0);
      mockPrismaService.grades.count.mockResolvedValue(0);

      const result = await service.getStats('dept-empty', SCOPE);

      expect(result.passRate).toBe(0);
    });

    it('should return zero staffCount when no staff in department', async () => {
      mockPrismaService.staff_departments.count.mockResolvedValue(0);
      mockPrismaService.staff.count.mockResolvedValue(0);
      mockPrismaService.hod_assignments.count.mockResolvedValue(0);
      mockPrismaService.department_delegations.count.mockResolvedValue(0);

      const result = await service.getStats('dept-empty', SCOPE);

      expect(result.staffCount).toBe(0);
    });

    it('counts only active (non-revoked, non-expired) delegations', async () => {
      mockPrismaService.staff_departments.count.mockResolvedValue(0);
      mockPrismaService.staff.count.mockResolvedValue(0);
      mockPrismaService.hod_assignments.count.mockResolvedValue(0);
      mockPrismaService.department_delegations.count.mockResolvedValue(2);

      const result = await service.getStats('dept-1', SCOPE);

      expect(result.delegationCount).toBe(2);
      expect(
        mockPrismaService.department_delegations.count,
      ).toHaveBeenCalledWith({
        where: expect.objectContaining({
          department_id: 'dept-1',
          tenant_id: 'tenant-1',
          is_active: true,
          OR: [{ end_date: null }, { end_date: { gt: expect.any(Date) } }],
        }),
      });
    });
  });

  // ===== BRANCH: update with no optional fields (all falsy && branches) =====
  describe('update — falsy spread fields', () => {
    it('update with no optional fields (all && left side falsy)', async () => {
      mockPrismaService.departments.findFirst.mockResolvedValue({
        id: 'd1',
        tenant_id: 'tn1',
      });
      mockPrismaService.departments.update.mockResolvedValue({ id: 'd1' });
      await service.update('d1', { name: 'Dept A' }, SCOPE_TN1);
      expect(mockPrismaService.departments.update).toHaveBeenCalled();
    });

    it('update with all optional fields set', async () => {
      mockPrismaService.departments.findFirst.mockResolvedValue({
        id: 'd1',
        tenant_id: 'tn1',
      });
      mockPrismaService.departments.update.mockResolvedValue({ id: 'd1' });
      await service.update(
        'd1',
        {
          name: 'Dept A',
          code: 'DA',
          description: 'Desc',
          head_of_department_id: 'h1',
          school_id: 'sch1',
          budget_allocated: 1000,
          is_active: false,
        },
        SCOPE_TN1,
      );
      expect(mockPrismaService.departments.update).toHaveBeenCalled();
    });
  });

  // ── Branch coverage: uncovered arms ──
  describe('branch coverage — fallback arms', () => {
    it('update with all optional fields (L65-L74 all && true arms)', async () => {
      mockPrismaService.departments.findFirst.mockResolvedValue({
        id: 'd1',
        tenant_id: 'tn1',
      });
      mockPrismaService.departments.update.mockResolvedValue({ id: 'd1' });
      await service.update(
        'd1',
        {
          name: 'Dept',
          code: 'D',
          description: 'Desc',
          head_of_department_id: 'h1',
          school_id: 's1',
          budget_allocated: 1000,
          is_active: true,
        } as any,
        SCOPE_TN1,
      );
      const updateArg = mockPrismaService.departments.update.mock.calls[0][0];
      expect(updateArg.data.code).toBe('D');
      expect(updateArg.data.is_active).toBe(true);
    });
  });

  describe('department policy server primitives', () => {
    it('BP-BLUEPRINT-0160-AC-001: An existing department screen/table or job title cannot enable', async () => {
      const SIBLING = '99999999-9999-4999-8999-999999999999';
      // Reads carry tenant AND leaf; a department outside the granted leaves is
      // a 404 with no existence signal, whatever label the caller holds.
      mockPrismaService.departments.findFirst.mockResolvedValue(null);
      await expect(service.findOne('dept-x', SCOPE)).rejects.toThrow(
        NotFoundException,
      );
      expect(mockPrismaService.departments.findFirst).toHaveBeenLastCalledWith(
        expect.objectContaining({
          where: {
            id: 'dept-x',
            tenant_id: 'tenant-1',
            organization_id: IN_SCOPE,
          },
        }),
      );
      await expect(service.getStats('dept-x', SCOPE)).rejects.toThrow(
        NotFoundException,
      );
      await expect(
        service.update('dept-x', { name: 'Health' }, SCOPE),
      ).rejects.toThrow(NotFoundException);
      await expect(service.remove('dept-x', SCOPE)).rejects.toThrow(
        NotFoundException,
      );
      expect(mockPrismaService.departments.update).not.toHaveBeenCalled();
      expect(mockPrismaService.departments.deleteMany).not.toHaveBeenCalled();

      // A sibling leaf filter or write target is outside scope: 404, no write.
      await expect(
        service.findAll(SCOPE, { schoolId: SIBLING }),
      ).rejects.toThrow(NotFoundException);
      await expect(
        service.create(
          { name: 'Counselling', school_id: SIBLING } as any,
          SCOPE,
        ),
      ).rejects.toThrow('School not found');
      // A NULL leaf is never a wildcard: a create must name its school.
      await expect(
        service.create({ name: 'Security' } as any, SCOPE),
      ).rejects.toThrow('school_id is required');
      await expect(
        service.createBulk(
          [{ name: 'Library', school_id: 'school-1' }, { name: 'ICT' }] as any,
          SCOPE,
        ),
      ).rejects.toThrow('school_id is required');
      expect(mockPrismaService.departments.create).not.toHaveBeenCalled();
      expect(
        mockPrismaService.departments.createManyAndReturn,
      ).not.toHaveBeenCalled();

      // A department named after a specialist family is only a department row:
      // the write touches departments alone and enables no family effect.
      mockPrismaService.departments.create.mockResolvedValue({ id: 'dept-h' });
      await service.create(
        { name: 'Health', school_id: 'school-1' } as any,
        SCOPE,
      );
      expect(mockPrismaService.departments.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            tenant_id: 'tenant-1',
            organization_id: 'school-1',
            name: 'Health',
          }),
        }),
      );
      // HOD assignments, memberships and delegations are never read as authority.
      expect(mockPrismaService.hod_assignments.count).not.toHaveBeenCalled();
      expect(
        mockPrismaService.department_delegations.count,
      ).not.toHaveBeenCalled();
    });

    it('US-13.1: a department named Health, Counselling or Security has no authority effect', async () => {
      // Opaque ids: the id must not echo the name, or the "ids only" check
      // below could not tell an id from a leaked department name.
      let seq = 0;
      mockPrismaService.departments.create.mockImplementation(
        async ({ data }: any) => ({ id: `dept-${++seq}`, ...data }),
      );
      for (const name of ['Health', 'Counselling', 'Security']) {
        await service.create({ name, school_id: 'school-1' } as any, SCOPE);
      }
      // Only the department rows and their department.created facts change.
      expect(mockPrismaService.departments.create).toHaveBeenCalledTimes(3);
      const facts = mockPrismaService.audit_logs.createMany.mock.calls.flatMap(
        ([arg]: any) => arg.data,
      );
      expect(facts.map((f: any) => f.action)).toEqual([
        'department.created',
        'department.created',
        'department.created',
      ]);
      // The fact names ids only, never the department name.
      expect(JSON.stringify(facts)).not.toMatch(/Health|Counselling|Security/);
      expect(mockPrismaService.hod_assignments.count).not.toHaveBeenCalled();
      expect(mockPrismaService.staff_departments.count).not.toHaveBeenCalled();
      expect(
        mockPrismaService.department_delegations.count,
      ).not.toHaveBeenCalled();
    });

    it('FR-004: HOD of department X grants nothing for department Y', async () => {
      // The caller's scope is a leaf grant; an hod_assignments row for X is not
      // an input at all, so a read of Y outside the leaf is a plain 404.
      mockPrismaService.departments.findFirst.mockResolvedValue(null);
      const hodOfX = { ...SCOPE, actorUserId: 'hod-of-x' };
      await expect(service.findOne('dept-y', hodOfX)).rejects.toThrow(
        NotFoundException,
      );
      await expect(
        service.update('dept-y', { name: 'Y' }, hodOfX),
      ).rejects.toThrow(NotFoundException);
      const where = mockPrismaService.departments.findFirst.mock.calls[0][0]
        .where as Record<string, unknown>;
      expect(Object.keys(where).sort()).toEqual([
        'id',
        'organization_id',
        'tenant_id',
      ]);
      expect(mockPrismaService.departments.update).not.toHaveBeenCalled();
      expect(mockPrismaService.audit_logs.createMany).not.toHaveBeenCalled();
    });

    it('BP-AUDIT-WRITE-001: department.created, updated and deleted are written on the write transaction', async () => {
      const tx = {
        departments: {
          create: jest.fn().mockResolvedValue({
            id: 'dept-1',
            organization_id: 'school-1',
          }),
          update: jest.fn().mockResolvedValue({
            id: 'dept-1',
            organization_id: 'school-1',
          }),
        },
        audit_logs: { createMany: jest.fn().mockResolvedValue({ count: 1 }) },
        schools: {
          findMany: jest
            .fn()
            .mockResolvedValue([
              { id: 'school-row-1', organization_id: 'school-1' },
            ]),
        },
      };
      mockPrismaService.$transaction.mockImplementation((fn: any) => fn(tx));
      await service.create({ name: 'Maths', school_id: 'school-1' } as any, {
        ...SCOPE,
        actorUserId: 'actor-1',
      });
      await service.update(
        'dept-1',
        { name: 'Pure Maths', budget_allocated: 10 },
        SCOPE,
      );
      // The writes ran on tx, never on the root client.
      expect(tx.departments.create).toHaveBeenCalled();
      expect(tx.departments.update).toHaveBeenCalled();
      expect(mockPrismaService.departments.create).not.toHaveBeenCalled();
      expect(mockPrismaService.departments.update).not.toHaveBeenCalled();
      const [created, updated] = tx.audit_logs.createMany.mock.calls.map(
        ([arg]: any) => arg.data[0],
      );
      expect(created).toMatchObject({
        tenant_id: 'tenant-1',
        user_id: 'actor-1',
        action: 'department.created',
        resource_type: 'department',
        resource_id: 'dept-1',
        school_id: 'school-row-1',
      });
      expect(updated).toMatchObject({
        action: 'department.updated',
        changes: {
          organization_id: 'school-1',
          changed_fields: ['budget_allocated', 'name'],
        },
      });
      // A failed audit write fails the write itself (one transaction).
      tx.audit_logs.createMany.mockRejectedValueOnce(new Error('audit down'));
      await expect(
        service.create({ name: 'Art', school_id: 'school-1' } as any, SCOPE),
      ).rejects.toThrow('audit down');
    });
  });
});

// ---------------------------------------------------------------------------
// BPA-DEPARTMENT-ACCEPTANCE exemplar manifest (features/feature-12-department-
// acceptance.md). The departments module is one exemplar DepartmentAtomicRow;
// the manifest maps existing test titles in this directory to acceptance
// categories. The identities are FIXTURE identities standing in for the
// commit/receipt identities FR-005 requires (the CI wrapper, open item C5,
// will supply real ones). A title that no longer exists in its spec file has
// a null current digest, so a deleted or renamed test is stale evidence.

const DEPARTMENT_EXEMPLAR_OPERATION = 'backend:POST /api/v1/departments';
const DEPARTMENT_EXEMPLAR_REQUIREMENT = 'BP-BLUEPRINT-0171-001';
const DEPARTMENT_EXEMPLAR_AC = 'BP-BLUEPRINT-0171-AC-001';
const FIXTURE_IMPLEMENTER = 'fixture-identity:departments-implementer';
const FIXTURE_REVIEWER = 'fixture-identity:independent-reviewer';

const DEPARTMENT_EXEMPLAR_ROW: DepartmentAtomicRow = {
  requirement_id: DEPARTMENT_EXEMPLAR_REQUIREMENT,
  catalogue_operation_id: DEPARTMENT_EXEMPLAR_OPERATION,
  acceptance_ids: [DEPARTMENT_EXEMPLAR_AC],
  implementation_authors: [FIXTURE_IMPLEMENTER],
  target_profile: null,
};

/**
 * The register cells of BP-BLUEPRINT-0171-001 as committed in
 * docs/product/PRODUCT_REQUIREMENT_REGISTER.csv: 013 APPLIES, 001..012 PENDING.
 */
const DEPARTMENT_EXEMPLAR_REGISTER: readonly ApplicabilityRow[] = Array.from(
  { length: 13 },
  (_, i) => {
    const criterion = `BP_GLOBAL_AC_${String(i + 1).padStart(3, '0')}`;
    return {
      requirement_id: DEPARTMENT_EXEMPLAR_REQUIREMENT,
      criterion,
      decision: criterion === 'BP_GLOBAL_AC_013' ? 'APPLIES' : 'PENDING',
      receipt_ref: null,
    } as const;
  },
);

/** Same row with every global cell decided, to isolate evidence verdicts. */
const DEPARTMENT_DECIDED_REGISTER: readonly ApplicabilityRow[] =
  DEPARTMENT_EXEMPLAR_REGISTER.map((c) => ({
    ...c,
    decision: 'APPLIES' as const,
  }));

interface DepartmentManifestEntry {
  readonly file:
    'departments.service.spec.ts' | 'departments.controller.spec.ts';
  readonly title: string;
  readonly category: DepartmentAdverseCategory | 'success_path';
  readonly asserted_outcome: 'ALLOWED' | 'DENIED';
}

/** Legacy service-level tests that are adverse seeds (spec Assumptions). */
const DEPARTMENT_SERVICE_LEGACY_MANIFEST: readonly DepartmentManifestEntry[] = [
  {
    file: 'departments.service.spec.ts',
    title: 'should create a department scoped to tenant',
    category: 'success_path',
    asserted_outcome: 'ALLOWED',
  },
  {
    file: 'departments.service.spec.ts',
    title: 'R15-02: rejects a cross-tenant school_id and does not write',
    category: 'wrong_tenant',
    asserted_outcome: 'DENIED',
  },
  {
    file: 'departments.service.spec.ts',
    title:
      'R15-02: rejects a cross-tenant head_of_department_id and does not write',
    category: 'wrong_resource_or_relationship',
    asserted_outcome: 'DENIED',
  },
  {
    file: 'departments.service.spec.ts',
    title:
      'PII clamp: staff projection is a narrow select with no financial/identity columns',
    category: 'sensitive_field_disclosure',
    asserted_outcome: 'ALLOWED',
  },
  {
    file: 'departments.service.spec.ts',
    title:
      'blocks the delete with 409 when an active staff membership exists (R11-07)',
    category: 'retention_or_deletion',
    asserted_outcome: 'DENIED',
  },
];

const sourceCache = new Map<string, string>();
function specSource(file: string): string {
  if (!sourceCache.has(file)) {
    sourceCache.set(file, readFileSync(join(__dirname, file), 'utf8'));
  }
  return sourceCache.get(file)!;
}

/** Turn manifest entries into validator evidence for the exemplar row. */
function manifestEvidence(
  entries: readonly DepartmentManifestEntry[],
  author: string = FIXTURE_REVIEWER,
): EvidenceItem[] {
  return entries.map((entry) => {
    const digest = `title:${entry.file}::${entry.title}`;
    return {
      category: entry.category,
      success_or_adverse:
        entry.category === 'success_path' ? 'SUCCESS_PATH' : 'ADVERSE',
      asserted_outcome: entry.asserted_outcome,
      test_anchor: `JEST-CASE backend/src/departments/${entry.file}::${entry.title}`,
      reviewed_digest: digest,
      current_digest: specSource(entry.file).includes(entry.title)
        ? digest
        : null,
      author,
      author_authority: 'ACTIVE',
      catalogue_operation_ids: [DEPARTMENT_EXEMPLAR_OPERATION],
      acceptance_ids: [DEPARTMENT_EXEMPLAR_AC],
    };
  });
}

// BPA-DEPARTMENT-ACCEPTANCE D3: the departments module as one exemplar
// DepartmentAtomicRow, judged by the acceptance validator (INV-VERIFY-091).
describe('department acceptance server primitives', () => {
  it('BP-BLUEPRINT-0171-AC-001: For each future department atomic row require explicit', () => {
    const evidence = manifestEvidence(DEPARTMENT_SERVICE_LEGACY_MANIFEST);
    // Every legacy title still exists in this file (otherwise it is stale).
    expect(evidence.every((e) => e.current_digest === e.reviewed_digest)).toBe(
      true,
    );

    // Against the committed register cells (001..012 PENDING) the row is
    // pending for each undecided global criterion.
    const [registered] = assertDepartmentAcceptance(
      [DEPARTMENT_EXEMPLAR_ROW],
      evidence,
      DEPARTMENT_EXEMPLAR_REGISTER,
    );
    expect(registered.verdict).toBe('APPLICABILITY_PENDING');
    expect(
      registered.reasons.filter((r) => r.code === 'MISSING_APPLICABILITY'),
    ).toHaveLength(12);

    // With the legacy tests only, the verdict names the missing service-level
    // adverse categories; a valid success path is proven, so it is not a
    // denial-only rejection.
    const [legacy] = assertDepartmentAcceptance(
      [DEPARTMENT_EXEMPLAR_ROW],
      evidence,
      DEPARTMENT_DECIDED_REGISTER,
    );
    expect(legacy.verdict).toBe('APPLICABILITY_PENDING');
    const missing = legacy.reasons
      .filter((r) => r.code === 'MISSING_ADVERSE_CATEGORY')
      .map((r) => r.subject);
    expect(missing).toEqual(
      expect.arrayContaining([
        'sibling school',
        'stale or revoked authority',
        'duplicate or concurrent transition',
      ]),
    );
    expect(missing).not.toContain('wrong tenant');
    expect(missing).not.toContain('retention or deletion');
    expect(legacy.reasons.map((r) => r.code)).not.toContain(
      'DENIAL_ONLY_EVIDENCE',
    );
    expect(legacy.reasons.map((r) => r.code)).not.toContain(
      'MISSING_SUCCESS_PATH',
    );
  });

  it('removing one mapped legacy test from the manifest re-opens exactly its category', () => {
    const baseline = assertDepartmentAcceptance(
      [DEPARTMENT_EXEMPLAR_ROW],
      manifestEvidence(DEPARTMENT_SERVICE_LEGACY_MANIFEST),
      DEPARTMENT_DECIDED_REGISTER,
    )[0].reasons;
    const [reopened] = assertDepartmentAcceptance(
      [DEPARTMENT_EXEMPLAR_ROW],
      manifestEvidence(
        DEPARTMENT_SERVICE_LEGACY_MANIFEST.filter(
          (e) => e.category !== 'retention_or_deletion',
        ),
      ),
      DEPARTMENT_DECIDED_REGISTER,
    );
    const added = reopened.reasons.filter(
      (r) =>
        !baseline.some((b) => b.code === r.code && b.subject === r.subject),
    );
    expect(added).toEqual([
      { code: 'MISSING_ADVERSE_CATEGORY', subject: 'retention or deletion' },
    ]);
  });

  it('a renamed legacy test is stale evidence, not proof', () => {
    const renamed = DEPARTMENT_SERVICE_LEGACY_MANIFEST.map((e) =>
      e.category === 'wrong_tenant'
        ? { ...e, title: `${e.title} (renamed away)` }
        : e,
    );
    const [verdict] = assertDepartmentAcceptance(
      [DEPARTMENT_EXEMPLAR_ROW],
      manifestEvidence(renamed),
      DEPARTMENT_DECIDED_REGISTER,
    );
    expect(verdict.reasons).toContainEqual({
      code: 'MISSING_ADVERSE_CATEGORY',
      subject: 'wrong tenant',
    });
    expect(verdict.reasons.map((r) => r.code)).toContain('STALE_EVIDENCE');
  });

  it('legacy tests authored by the implementation author are not independent', () => {
    const [verdict] = assertDepartmentAcceptance(
      [DEPARTMENT_EXEMPLAR_ROW],
      manifestEvidence(
        DEPARTMENT_SERVICE_LEGACY_MANIFEST,
        DEPARTMENT_EXEMPLAR_ROW.implementation_authors[0],
      ),
      DEPARTMENT_DECIDED_REGISTER,
    );
    expect(verdict.reasons.map((r) => r.code)).toEqual(
      expect.arrayContaining(['MISSING_SUCCESS_PATH', 'NOT_INDEPENDENT']),
    );
  });
});
