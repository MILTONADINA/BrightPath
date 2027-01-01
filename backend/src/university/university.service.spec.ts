// Feature 62 anchor imports (FR-015 BP-BLUEPRINT-0502-001; D3).
import { NotFoundException as NotFound62 } from '@nestjs/common';
import type { PrismaService as Prisma62 } from '../prisma/prisma.service';
import * as t62 from './university-tertiary.spec-fixture';
import { requireTertiaryLeaf } from './university-tertiary-scope.helper';
import { UniversityFacultyService as FacultyService62 } from './university-faculty.service';
import { UniversityFacultyVersionsService as FacultyVersions62 } from './university-faculty-versions.service';
import { Test, TestingModule } from '@nestjs/testing';
import { UniversityService } from './university.service';
import { UniversityFacultyService } from './university-faculty.service';
import { UniversityFacultyCreateService } from './university-faculty-create.service';
import { UniversityDepartmentsService } from './university-departments.service';
import { UniversityDepartmentsMutationsService } from './university-departments-mutations.service';
import { UniversityDashboardService } from './university-dashboard.service';
import { UniversityRegistrarDashboardService } from './university-registrar-dashboard.service';
import { PrismaService } from '../prisma/prisma.service';
import {
  NotFoundException,
  ConflictException,
  ForbiddenException,
} from '@nestjs/common';
import { universityTestContext } from './university-test-context.spec-helper';
import { randomUUID } from 'crypto';
import { TranscriptDisclosureService } from '../grades/transcript-disclosure.service';
import { TranscriptDeliveryService } from '../grades/transcript-delivery.service';
import { buildTranscriptDeliveryRecord } from '../grades/transcript-delivery-record.helper';
import { makeTable } from '../grades/transcript-issuer-key-fake.spec-helper';
import type { Row } from '../grades/transcript-issuer-key-fake.spec-helper';

// The live duty behind the structure lock: held at org-1 (its refusals are
// proven over the real grants in the FR-025 chain test).
jest.mock('../auth/role-grants/school-capability-schools.helper', () => ({
  schoolsHolding: jest.fn(() => Promise.resolve(['org-1'])),
}));

describe('UniversityService', () => {
  let service: UniversityService;

  const mockPrismaService = {
    students: { count: jest.fn(), findMany: jest.fn() },
    staff: { count: jest.fn(), findMany: jest.fn(), findFirst: jest.fn() },
    faculties: {
      count: jest.fn(),
      findMany: jest.fn(),
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      deleteMany: jest.fn(),
    },
    departments: { count: jest.fn(), findMany: jest.fn() },
    programs: { count: jest.fn() },
    courses: { count: jest.fn(), findMany: jest.fn() },
    // Feature 62 FR-015: university reads/writes resolve the caller's
    // operational leaves (organizations.findMany) before any tertiary row.
    organizations: { findFirst: jest.fn(), findMany: jest.fn() },
    announcements: { findMany: jest.fn() },
    course_sections: { findMany: jest.fn(), count: jest.fn() },
    academic_years: { findFirst: jest.fn() },
    tertiary_semester_links: { findMany: jest.fn() },
    semesters: { findFirst: jest.fn() },
    course_enrollments: { count: jest.fn() },
    timetable_entries: { count: jest.fn() },
    student_enrollments: { count: jest.fn() },
    transcript_requests: { count: jest.fn(), findMany: jest.fn() },
    research_projects: { count: jest.fn(), findMany: jest.fn() },
    thesis_submissions: { count: jest.fn(), findMany: jest.fn() },
    academic_departments: {
      count: jest.fn(),
      findMany: jest.fn(),
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      deleteMany: jest.fn(),
    },
    academic_programs: { count: jest.fn() },
    university_course_versions: { count: jest.fn() },
    academic_programme_drafts: { count: jest.fn().mockResolvedValue(0) },
    university_courses: { count: jest.fn(), findMany: jest.fn() },
    profiles: { findUnique: jest.fn() },
    // R14-02: chair_id is validated against the global users table scoped by
    // tenant before a department create/update writes it.
    public_users: { findFirst: jest.fn() },
    // deleteFaculty now runs the department guard and the delete inside ONE
    // transaction that holds SELECT ... FOR UPDATE on the faculty row —
    // academic_departments.faculty_id is ON DELETE CASCADE, so an unlocked
    // guard cascade-erases a department created in between.
    $queryRaw: jest.fn(),
    $executeRaw: jest.fn(),
    $transaction: jest.fn(),
  };

  const TENANT = 'tenant-1';
  const CONTEXT = universityTestContext(TENANT);
  const MANAGER = universityTestContext(TENANT, 'user-1', 'none', 'org-1');
  const ID = 'uuid-1';

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UniversityService,
        UniversityFacultyService,
        UniversityFacultyCreateService,
        UniversityDepartmentsService,
        UniversityDepartmentsMutationsService,
        UniversityDashboardService,
        UniversityRegistrarDashboardService,
        { provide: PrismaService, useValue: mockPrismaService },
      ],
    }).compile();

    service = module.get<UniversityService>(UniversityService);
    // R14-02 default: a supplied chair_id resolves to an in-tenant user.
    // Cross-tenant reject tests override this to return null.
    mockPrismaService.public_users.findFirst.mockResolvedValue({ id: 'c1' });
    // R14-02 (sibling) default: a supplied dean_id resolves to an in-tenant
    // staff member. Cross-tenant reject tests override this to return null.
    mockPrismaService.staff.findFirst.mockResolvedValue({ id: 'dean-1' });
    // Default: the FOR UPDATE lock finds the row and the callback runs against
    // the same client, so the delegate-level assertions below are unchanged.
    // Default: the tenant-wide admin context resolves one operational leaf.
    mockPrismaService.organizations.findMany.mockResolvedValue([
      { id: 'org-1' },
    ]);
    mockPrismaService.$queryRaw.mockResolvedValue([
      { id: ID, faculty_id: 'f1', organization_id: 'org-1' },
    ]);
    mockPrismaService.$transaction.mockImplementation(
      async (fn: (tx: unknown) => Promise<unknown>) => fn(mockPrismaService),
    );
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it.each([
    ['createFaculty', () => Reflect.apply(service.createFaculty, service, [])],
    [
      'getPotentialDeans',
      () => Reflect.apply(service.getPotentialDeans, service, []),
    ],
    [
      'deleteDepartment',
      () => Reflect.apply(service.deleteDepartment, service, []),
    ],
  ] as const)(
    '%s — branch edge cases without arguments',
    async (_name, call) => {
      await expect(call()).rejects.toThrow(TypeError);
      expect(mockPrismaService.organizations.findMany).not.toHaveBeenCalled();
      expect(mockPrismaService.faculties.create).not.toHaveBeenCalled();
      expect(mockPrismaService.staff.findMany).not.toHaveBeenCalled();
      expect(
        mockPrismaService.academic_departments.findFirst,
      ).not.toHaveBeenCalled();
      expect(mockPrismaService.$transaction).not.toHaveBeenCalled();
    },
  );

  // =========================================================================
  // getFaculties
  // =========================================================================
  describe('getFaculties', () => {
    it('should return mapped faculties with dean info', async () => {
      const raw = [
        {
          id: '1',
          faculty_name: 'Engineering',
          faculty_code: 'ENG',
          is_active: true,
          dean_id: 'd1',
          description: 'desc',
          established_year: 2000,
          created_at: new Date(),
          updated_at: new Date(),
          staff: { users: { first_name: 'John', last_name: 'Doe' } },
        },
      ];
      mockPrismaService.faculties.findMany.mockResolvedValue(raw);

      const result = await service.getFaculties(CONTEXT);

      expect(result).toHaveLength(1);
      expect(result[0].name).toBe('Engineering');
      expect(result[0].code).toBe('ENG');
      expect(result[0].dean).toEqual({ first_name: 'John', last_name: 'Doe' });
    });

    it('should return null dean when staff.users is absent', async () => {
      const raw = [
        {
          id: '1',
          faculty_name: 'Arts',
          faculty_code: 'ART',
          is_active: true,
          dean_id: null,
          description: null,
          established_year: null,
          created_at: new Date(),
          updated_at: new Date(),
          staff: null,
        },
      ];
      mockPrismaService.faculties.findMany.mockResolvedValue(raw);

      const result = await service.getFaculties(CONTEXT);

      expect(result[0].dean).toBeNull();
    });
  });

  // =========================================================================
  // createFaculty
  // =========================================================================
  describe('createFaculty', () => {
    const dto = {
      faculty_name: ' Engineering ',
      faculty_code: 'ENG',
      organization_id: 'org-1',
      dean_id: 'dean-1',
      description: ' Some desc ',
      established_year: 2005,
    };

    it('should create a faculty successfully', async () => {
      mockPrismaService.organizations.findMany.mockResolvedValue([
        { id: 'org-1' },
      ]);
      mockPrismaService.faculties.findFirst.mockResolvedValue(null); // no dup
      const created = {
        id: 'new-1',
        faculty_name: 'Engineering',
        faculty_code: 'ENG',
        is_active: true,
        dean_id: 'dean-1',
        description: 'Some desc',
        established_year: 2005,
        created_at: new Date(),
        updated_at: new Date(),
      };
      mockPrismaService.faculties.create.mockResolvedValue(created);

      const result = await service.createFaculty(MANAGER, dto);

      expect(result.name).toBe('Engineering');
      expect(result.dean).toBeNull();
      expect(mockPrismaService.faculties.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            tenant_id: TENANT,
            organization_id: 'org-1',
            faculty_code: 'ENG',
          }),
        }),
      );
    });

    it('should throw NotFoundException when no organization found', async () => {
      mockPrismaService.organizations.findMany.mockResolvedValue([]);

      await expect(service.createFaculty(MANAGER, dto)).rejects.toThrow(
        NotFoundException,
      );
    });

    it('should throw ConflictException for duplicate code', async () => {
      mockPrismaService.organizations.findMany.mockResolvedValue([
        { id: 'org-1' },
      ]);
      mockPrismaService.faculties.findFirst.mockResolvedValue({ id: 'dup' });

      await expect(service.createFaculty(MANAGER, dto)).rejects.toThrow(
        ConflictException,
      );
    });

    it('should handle optional fields being absent', async () => {
      const minDto = {
        faculty_name: 'Law',
        faculty_code: 'LAW',
        organization_id: 'org-1',
      };
      mockPrismaService.organizations.findMany.mockResolvedValue([
        { id: 'org-1' },
      ]);
      mockPrismaService.faculties.findFirst.mockResolvedValue(null);
      mockPrismaService.faculties.create.mockResolvedValue({
        id: 'new-2',
        faculty_name: 'Law',
        faculty_code: 'LAW',
        is_active: true,
        dean_id: null,
        description: null,
        established_year: null,
        created_at: new Date(),
        updated_at: new Date(),
      });

      const result = await service.createFaculty(MANAGER, minDto as any);

      expect(result.dean_id).toBeNull();
      expect(result.description).toBeNull();
    });

    // R14-02 (sibling): a cross-tenant dean_id must be rejected before the write
    // so a re-pointed dean can never leak a foreign tenant's staff/user PII via
    // the eager staff.users read-join.
    it('rejects a cross-tenant dean_id (404, no write)', async () => {
      mockPrismaService.organizations.findMany.mockResolvedValue([
        { id: 'org-1' },
      ]);
      // dean_id resolves to no in-tenant staff row -> foreign / unknown id
      mockPrismaService.staff.findFirst.mockResolvedValue(null);

      await expect(service.createFaculty(MANAGER, dto)).rejects.toThrow(
        NotFoundException,
      );
      expect(mockPrismaService.staff.findFirst).toHaveBeenCalledWith({
        where: {
          id: 'dean-1',
          tenant_id: TENANT,
          organization_id: 'org-1',
          deleted_at: null,
          employment_status: { in: ['active', 'probation', 'on_leave'] },
        },
        select: { id: true },
      });
      expect(mockPrismaService.faculties.create).not.toHaveBeenCalled();
    });

    it('skips the dean lookup when no dean_id is supplied', async () => {
      const minDto = {
        faculty_name: 'Law',
        faculty_code: 'LAW',
        organization_id: 'org-1',
      };
      mockPrismaService.organizations.findMany.mockResolvedValue([
        { id: 'org-1' },
      ]);
      mockPrismaService.faculties.findFirst.mockResolvedValue(null);
      mockPrismaService.faculties.create.mockResolvedValue({
        id: 'new-3',
        faculty_name: 'Law',
        faculty_code: 'LAW',
        is_active: true,
        dean_id: null,
        description: null,
        established_year: null,
        created_at: new Date(),
        updated_at: new Date(),
      });

      await service.createFaculty(MANAGER, minDto as any);

      expect(mockPrismaService.staff.findFirst).not.toHaveBeenCalled();
    });
  });

  // =========================================================================
  // updateFaculty
  // =========================================================================
  describe('updateFaculty', () => {
    const existingFaculty = {
      id: ID,
      tenant_id: TENANT,
      organization_id: 'org-1',
      faculty_code: 'ENG',
    };

    it('names no dean in the answer, even a nameless one', async () => {
      mockPrismaService.faculties.findFirst.mockResolvedValue(existingFaculty);
      mockPrismaService.faculties.update.mockResolvedValue({
        ...existingFaculty,
        faculty_name: 'Engineering Updated',
        staff: { users: { first_name: null, last_name: null } },
      });

      const result = await service.updateFaculty(MANAGER, ID, {
        faculty_name: 'Engineering Updated',
      });

      expect(result).not.toHaveProperty('dean');
      expect(mockPrismaService.faculties.update).toHaveBeenCalledWith({
        where: { id: ID, tenant_id: TENANT, organization_id: 'org-1' },
        data: {
          faculty_name: 'Engineering Updated',
          updated_at: expect.any(Date),
        },
        select: expect.any(Object),
      });
    });

    it('should update a faculty without code change', async () => {
      mockPrismaService.faculties.findFirst.mockResolvedValue(existingFaculty);
      const updated = {
        id: ID,
        faculty_name: 'Engineering Updated',
        faculty_code: 'ENG',
        is_active: true,
        dean_id: null,
        description: null,
        established_year: null,
        created_at: new Date(),
        updated_at: new Date(),
        staff: null,
      };
      mockPrismaService.faculties.update.mockResolvedValue(updated);

      const result = await service.updateFaculty(MANAGER, ID, {
        faculty_name: 'Engineering Updated',
      });

      expect(result.name).toBe('Engineering Updated');
      expect(result).not.toHaveProperty('dean');
    });

    it('should throw NotFoundException for non-existent faculty', async () => {
      mockPrismaService.faculties.findFirst.mockResolvedValue(null);

      await expect(
        service.updateFaculty(MANAGER, ID, { faculty_name: 'New' }),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw ConflictException when updating to duplicate code', async () => {
      mockPrismaService.faculties.findFirst
        .mockResolvedValueOnce(existingFaculty) // exists check
        .mockResolvedValueOnce({ id: 'other' }); // dup check

      await expect(
        service.updateFaculty(MANAGER, ID, { faculty_code: 'SCI' }),
      ).rejects.toThrow(ConflictException);
    });

    it('should allow updating code when no duplicate exists', async () => {
      mockPrismaService.faculties.findFirst
        .mockResolvedValueOnce(existingFaculty)
        .mockResolvedValueOnce(null); // no dup
      const updated = {
        id: ID,
        faculty_name: 'Engineering',
        faculty_code: 'SCI',
        is_active: true,
        dean_id: null,
        description: null,
        established_year: null,
        created_at: new Date(),
        updated_at: new Date(),
        staff: { users: { first_name: 'Jane', last_name: 'Smith' } },
      };
      mockPrismaService.faculties.update.mockResolvedValue(updated);

      const result = await service.updateFaculty(MANAGER, ID, {
        faculty_code: 'SCI',
      });

      expect(result.code).toBe('SCI');
      expect(result).not.toHaveProperty('dean');
    });

    it('should skip duplicate check when code is unchanged', async () => {
      mockPrismaService.faculties.findFirst.mockResolvedValue(existingFaculty);
      const updated = {
        id: ID,
        faculty_name: 'Engineering',
        faculty_code: 'ENG',
        is_active: true,
        dean_id: null,
        description: null,
        established_year: null,
        created_at: new Date(),
        updated_at: new Date(),
        staff: null,
      };
      mockPrismaService.faculties.update.mockResolvedValue(updated);

      await service.updateFaculty(MANAGER, ID, { faculty_code: 'ENG' });

      // findFirst called only once (for existence), not twice (no dup check)
      expect(mockPrismaService.faculties.findFirst).toHaveBeenCalledTimes(1);
    });

    // R14-02 (sibling): a dean_id re-point on update must validate the NEW value
    // is in-tenant — verifying only the faculty row's own tenant is insufficient.
    it('rejects a cross-tenant dean_id re-point (404, no write)', async () => {
      mockPrismaService.faculties.findFirst.mockResolvedValue(existingFaculty);
      // the re-pointed dean is not an in-tenant staff row
      mockPrismaService.staff.findFirst.mockResolvedValue(null);

      await expect(
        service.updateFaculty(MANAGER, ID, { dean_id: 'foreign-dean' }),
      ).rejects.toThrow(NotFoundException);
      expect(mockPrismaService.staff.findFirst).toHaveBeenCalledWith({
        where: {
          id: 'foreign-dean',
          tenant_id: TENANT,
          organization_id: 'org-1',
          deleted_at: null,
          employment_status: { in: ['active', 'probation', 'on_leave'] },
        },
        select: { id: true },
      });
      expect(mockPrismaService.faculties.update).not.toHaveBeenCalled();
    });

    it('skips the dean lookup when dean_id is explicitly null (clears dean)', async () => {
      mockPrismaService.faculties.findFirst.mockResolvedValue(existingFaculty);
      mockPrismaService.faculties.update.mockResolvedValue({
        id: ID,
        faculty_name: 'Engineering',
        faculty_code: 'ENG',
        is_active: true,
        dean_id: null,
        description: null,
        established_year: null,
        created_at: new Date(),
        updated_at: new Date(),
        staff: null,
      });

      await service.updateFaculty(MANAGER, ID, { dean_id: null });

      expect(mockPrismaService.staff.findFirst).not.toHaveBeenCalled();
      expect(mockPrismaService.faculties.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ dean_id: null }),
        }),
      );
    });
  });

  // =========================================================================
  // deleteFaculty
  // =========================================================================
  describe('deleteFaculty', () => {
    it('should delete a faculty with no departments', async () => {
      mockPrismaService.academic_departments.findFirst.mockResolvedValue(null);
      mockPrismaService.faculties.deleteMany.mockResolvedValue({ count: 1 });

      const result = await service.deleteFaculty(CONTEXT, ID);

      expect(result.success).toBe(true);
      expect(mockPrismaService.faculties.deleteMany).toHaveBeenCalledWith({
        where: { id: ID, tenant_id: TENANT },
      });
      // The guard + delete ran inside the locking transaction, not bare.
      expect(mockPrismaService.$transaction).toHaveBeenCalledTimes(1);
    });

    it('should throw NotFoundException when faculty not found', async () => {
      // The FOR UPDATE lock returns no row for a missing / other-tenant faculty.
      mockPrismaService.$queryRaw.mockResolvedValue([]);

      await expect(service.deleteFaculty(CONTEXT, ID)).rejects.toThrow(
        NotFoundException,
      );
      expect(mockPrismaService.faculties.deleteMany).not.toHaveBeenCalled();
    });

    it('should throw ConflictException when faculty has departments', async () => {
      mockPrismaService.academic_departments.findFirst.mockResolvedValue({
        id: 'dept-1',
      });

      await expect(service.deleteFaculty(CONTEXT, ID)).rejects.toThrow(
        ConflictException,
      );
      expect(mockPrismaService.faculties.deleteMany).not.toHaveBeenCalled();
    });
  });

  // =========================================================================
  // getDepartments
  // =========================================================================
  describe('getDepartments', () => {
    it('should return mapped departments with faculty and chair', async () => {
      const raw = [
        {
          id: 'd1',
          name: 'Computer Science',
          code: 'CS',
          description: 'desc',
          faculty_id: 'f1',
          chair_id: 'c1',
          is_active: true,
          created_at: new Date(),
          updated_at: new Date(),
          faculties: { faculty_name: 'Engineering' },
          users_academic_departments_chair_idTousers: {
            first_name: 'Alice',
            last_name: 'Bob',
          },
        },
      ];
      mockPrismaService.academic_departments.findMany.mockResolvedValue(raw);

      const result = await service.getDepartments(CONTEXT);

      expect(result).toHaveLength(1);
      expect(result[0].name).toBe('Computer Science');
      expect(result[0].faculty).toEqual({ name: 'Engineering' });
      expect(result[0].chair).toEqual({
        first_name: 'Alice',
        last_name: 'Bob',
      });
    });

    it('should handle null faculty and chair', async () => {
      const raw = [
        {
          id: 'd2',
          name: 'Physics',
          code: 'PHY',
          description: null,
          faculty_id: null,
          chair_id: null,
          is_active: true,
          created_at: new Date(),
          updated_at: new Date(),
          faculties: null,
          users_academic_departments_chair_idTousers: null,
        },
      ];
      mockPrismaService.academic_departments.findMany.mockResolvedValue(raw);

      const result = await service.getDepartments(CONTEXT);

      expect(result[0].faculty).toBeNull();
      expect(result[0].chair).toBeNull();
    });
  });

  // =========================================================================
  // createDepartment
  // =========================================================================
  describe('createDepartment', () => {
    const deptData = {
      name: ' Computer Science ',
      code: 'cs',
      faculty_id: 'f1',
      description: ' CS dept ',
      chair_id: 'c1',
    };

    it('should create a department successfully', async () => {
      mockPrismaService.faculties.findFirst.mockResolvedValue({ id: 'f1' });
      mockPrismaService.academic_departments.findFirst.mockResolvedValue(null);
      const created = {
        id: 'new-d1',
        name: 'Computer Science',
        code: 'CS',
        description: 'CS dept',
        faculty_id: 'f1',
        chair_id: 'c1',
        is_active: true,
        created_at: new Date(),
        updated_at: new Date(),
        faculties: { faculty_name: 'Engineering' },
      };
      mockPrismaService.academic_departments.create.mockResolvedValue(created);

      const result = await service.createDepartment(MANAGER, deptData);

      expect(result.name).toBe('Computer Science');
      expect(result.code).toBe('CS');
      expect(result.faculty).toEqual({ name: 'Engineering' });
      expect(result.chair).toBeNull(); // always null on create
    });

    it('should throw NotFoundException when faculty does not exist', async () => {
      mockPrismaService.faculties.findFirst.mockResolvedValue(null);

      await expect(service.createDepartment(MANAGER, deptData)).rejects.toThrow(
        NotFoundException,
      );
    });

    it('should throw ConflictException for duplicate code', async () => {
      mockPrismaService.faculties.findFirst.mockResolvedValue({ id: 'f1' });
      mockPrismaService.academic_departments.findFirst.mockResolvedValue({
        id: 'dup',
      });

      await expect(service.createDepartment(MANAGER, deptData)).rejects.toThrow(
        ConflictException,
      );
    });

    // R14-02: a chair_id pointing at a user outside the caller's tenant must
    // 404 before the write — otherwise the eager chair read-join later leaks
    // the foreign tenant's user first/last name.
    it('should reject a cross-tenant chair_id and skip the create', async () => {
      mockPrismaService.faculties.findFirst.mockResolvedValue({
        id: 'f1',
        organization_id: 'org-1',
      });
      mockPrismaService.academic_departments.findFirst.mockResolvedValue(null);
      mockPrismaService.staff.findFirst.mockResolvedValue(null);

      await expect(service.createDepartment(MANAGER, deptData)).rejects.toThrow(
        NotFoundException,
      );
      expect(mockPrismaService.staff.findFirst).toHaveBeenCalledWith({
        where: {
          user_id: 'c1',
          tenant_id: TENANT,
          organization_id: 'org-1',
          deleted_at: null,
          employment_status: { in: ['active', 'probation', 'on_leave'] },
        },
        select: { id: true },
      });
      expect(
        mockPrismaService.academic_departments.create,
      ).not.toHaveBeenCalled();
    });

    it('should skip the chair lookup when no chair_id is supplied', async () => {
      mockPrismaService.faculties.findFirst.mockResolvedValue({ id: 'f1' });
      mockPrismaService.academic_departments.findFirst.mockResolvedValue(null);
      mockPrismaService.academic_departments.create.mockResolvedValue({
        id: 'd2',
        name: 'No Chair',
        code: 'NC',
        description: null,
        faculty_id: 'f1',
        chair_id: null,
        is_active: true,
        created_at: new Date(),
        updated_at: new Date(),
        faculties: { faculty_name: 'Engineering' },
      });

      await service.createDepartment(MANAGER, {
        name: 'No Chair',
        code: 'nc',
        faculty_id: 'f1',
      });

      expect(mockPrismaService.public_users.findFirst).not.toHaveBeenCalled();
    });
  });

  // =========================================================================
  // updateDepartment
  // =========================================================================
  describe('updateDepartment', () => {
    const existing = {
      id: ID,
      tenant_id: TENANT,
      code: 'CS',
      faculties: { organization_id: 'org-1' },
    };

    it('should update a department successfully', async () => {
      mockPrismaService.academic_departments.findFirst.mockResolvedValue(
        existing,
      );
      const updated = {
        id: ID,
        name: 'CS Updated',
        code: 'CS',
        description: null,
        faculty_id: 'f1',
        chair_id: null,
        is_active: true,
        created_at: new Date(),
        updated_at: new Date(),
        faculties: { faculty_name: 'Engineering' },
        users_academic_departments_chair_idTousers: null,
      };
      mockPrismaService.academic_departments.update.mockResolvedValue(updated);

      const result = await service.updateDepartment(MANAGER, ID, {
        name: 'CS Updated',
      });

      expect(result.name).toBe('CS Updated');
      expect(result).not.toHaveProperty('chair');
    });

    it('should throw NotFoundException for non-existent department', async () => {
      mockPrismaService.academic_departments.findFirst.mockResolvedValue(null);

      await expect(
        service.updateDepartment(MANAGER, ID, { name: 'X' }),
      ).rejects.toThrow(NotFoundException);
    });

    it('should verify faculty when faculty_id is provided', async () => {
      mockPrismaService.academic_departments.findFirst.mockResolvedValue(
        existing,
      );
      mockPrismaService.faculties.findFirst.mockResolvedValue(null);

      await expect(
        service.updateDepartment(MANAGER, ID, { faculty_id: 'bad-f' }),
      ).rejects.toThrow(NotFoundException);
    });

    // R14-02: a chair_id RE-POINT on update must validate the NEW value belongs
    // to the caller's tenant before the write.
    it('should reject a cross-tenant chair_id re-point and skip the update', async () => {
      mockPrismaService.academic_departments.findFirst.mockResolvedValue(
        existing,
      );
      mockPrismaService.staff.findFirst.mockResolvedValue(null);

      await expect(
        service.updateDepartment(MANAGER, ID, { chair_id: 'foreign-chair' }),
      ).rejects.toThrow(NotFoundException);
      expect(mockPrismaService.staff.findFirst).toHaveBeenCalledWith({
        where: {
          user_id: 'foreign-chair',
          tenant_id: TENANT,
          organization_id: 'org-1',
          deleted_at: null,
          employment_status: { in: ['active', 'probation', 'on_leave'] },
        },
        select: { id: true },
      });
      expect(
        mockPrismaService.academic_departments.update,
      ).not.toHaveBeenCalled();
    });

    it('should allow clearing the chair with null without a lookup', async () => {
      mockPrismaService.academic_departments.findFirst.mockResolvedValue(
        existing,
      );
      mockPrismaService.academic_departments.update.mockResolvedValue({
        ...existing,
        name: 'CS',
        description: null,
        faculty_id: 'f1',
        chair_id: null,
        is_active: true,
        created_at: new Date(),
        updated_at: new Date(),
        faculties: { faculty_name: 'Engineering' },
        users_academic_departments_chair_idTousers: null,
      });

      await service.updateDepartment(MANAGER, ID, { chair_id: null });

      // null clears the chair; no foreign-tenant lookup is needed.
      expect(mockPrismaService.public_users.findFirst).not.toHaveBeenCalled();
      expect(mockPrismaService.academic_departments.update).toHaveBeenCalled();
    });

    it('should throw ConflictException for duplicate code on update', async () => {
      mockPrismaService.academic_departments.findFirst
        .mockResolvedValueOnce(existing) // exists
        .mockResolvedValueOnce({ id: 'dup' }); // dup check

      await expect(
        service.updateDepartment(MANAGER, ID, { code: 'PHY' }),
      ).rejects.toThrow(ConflictException);
    });

    it('should skip code dup check when code unchanged', async () => {
      mockPrismaService.academic_departments.findFirst.mockResolvedValue(
        existing,
      );
      const updated = {
        ...existing,
        name: 'Same',
        description: null,
        faculty_id: 'f1',
        chair_id: null,
        is_active: true,
        created_at: new Date(),
        updated_at: new Date(),
        faculties: null,
        users_academic_departments_chair_idTousers: null,
      };
      mockPrismaService.academic_departments.update.mockResolvedValue(updated);

      await service.updateDepartment(MANAGER, ID, { code: 'CS' });

      // findFirst called once for exist check, not twice for dup
      expect(
        mockPrismaService.academic_departments.findFirst,
      ).toHaveBeenCalledTimes(1);
    });

    it('names no chair in the answer after a move', async () => {
      mockPrismaService.academic_departments.findFirst.mockResolvedValue(
        existing,
      );
      const updated = {
        id: ID,
        name: 'CS',
        code: 'CS',
        description: null,
        faculty_id: 'f1',
        chair_id: 'c1',
        is_active: true,
        created_at: new Date(),
        updated_at: new Date(),
        faculties: { faculty_name: 'Engineering' },
        users_academic_departments_chair_idTousers: {
          first_name: 'Jane',
          last_name: 'Doe',
        },
      };
      mockPrismaService.academic_departments.update.mockResolvedValue(updated);

      const result = await service.updateDepartment(MANAGER, ID, {
        chair_id: 'c1',
      });

      expect(result).not.toHaveProperty('chair');
    });
  });

  // =========================================================================
  // deleteDepartment
  // =========================================================================
  describe('deleteDepartment', () => {
    beforeEach(() => {
      mockPrismaService.academic_departments.findFirst.mockResolvedValue({
        chair_id: null,
        deputy_chair_id: null,
      });
    });
    it('should delete a department with no programs or courses', async () => {
      mockPrismaService.academic_programs.count.mockResolvedValue(0);
      mockPrismaService.university_courses.count.mockResolvedValue(0);
      mockPrismaService.academic_departments.deleteMany.mockResolvedValue({
        count: 1,
      });

      const result = await service.deleteDepartment(MANAGER, ID);

      expect(result.success).toBe(true);
      // The counts + delete ran inside the locking transaction, not bare.
      expect(mockPrismaService.$transaction).toHaveBeenCalledTimes(1);
    });

    it('should throw NotFoundException for non-existent department', async () => {
      // The FOR UPDATE lock returns no row for a missing / other-tenant dept.
      mockPrismaService.$queryRaw.mockResolvedValue([]);

      await expect(service.deleteDepartment(MANAGER, ID)).rejects.toThrow(
        NotFoundException,
      );
      expect(
        mockPrismaService.academic_departments.deleteMany,
      ).not.toHaveBeenCalled();
    });

    it('should throw ConflictException when programs exist', async () => {
      mockPrismaService.academic_programs.count.mockResolvedValue(3);
      mockPrismaService.university_courses.count.mockResolvedValue(0);

      await expect(service.deleteDepartment(MANAGER, ID)).rejects.toThrow(
        ConflictException,
      );
    });

    it('should throw ConflictException when courses exist', async () => {
      mockPrismaService.academic_programs.count.mockResolvedValue(0);
      mockPrismaService.university_courses.count.mockResolvedValue(5);

      await expect(service.deleteDepartment(MANAGER, ID)).rejects.toThrow(
        ConflictException,
      );
    });

    it('should throw ConflictException when both programs and courses exist', async () => {
      mockPrismaService.academic_programs.count.mockResolvedValue(2);
      mockPrismaService.university_courses.count.mockResolvedValue(3);

      await expect(service.deleteDepartment(MANAGER, ID)).rejects.toThrow(
        ConflictException,
      );
    });
  });

  // =========================================================================
  // getVCStats
  // =========================================================================
  describe('getVCStats', () => {
    it('should return all VC dashboard stats', async () => {
      mockPrismaService.students.count.mockResolvedValue(500);
      mockPrismaService.staff.count.mockResolvedValue(50);
      mockPrismaService.faculties.count.mockResolvedValue(5);
      // Tertiary tables the module's CRUD writes to, not the K-12 tables.
      mockPrismaService.academic_departments.count.mockResolvedValue(15);
      mockPrismaService.academic_programs.count.mockResolvedValue(20);
      mockPrismaService.university_courses.count.mockResolvedValue(100);

      const result = await service.getVCStats(TENANT, null);

      expect(result.students).toBe(500);
      expect(result.staff).toBe(50);
      expect(result.faculties).toBe(5);
      expect(result.departments).toBe(15);
      expect(result.programs).toBe(20);
      expect(result.courses).toBe(100);
    });
  });

  // =========================================================================
  // getFacultyById
  // =========================================================================
  describe('getFacultyById', () => {
    it('should return mapped faculty with dean', async () => {
      const raw = {
        id: '1',
        faculty_name: 'Science',
        faculty_code: 'SCI',
        is_active: true,
        dean_id: 'd1',
        description: 'desc',
        established_year: 2000,
        created_at: new Date(),
        updated_at: new Date(),
        staff: { users: { first_name: 'Jane', last_name: 'Doe' } },
      };
      mockPrismaService.faculties.findFirst.mockResolvedValue(raw);

      const result = await service.getFacultyById(CONTEXT, '1');

      expect(result.name).toBe('Science');
      expect(result.dean).toEqual({ first_name: 'Jane', last_name: 'Doe' });
    });

    it('should throw NotFoundException when faculty not found', async () => {
      mockPrismaService.faculties.findFirst.mockResolvedValue(null);

      await expect(service.getFacultyById(CONTEXT, 'bad')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  // =========================================================================
  // getPotentialDeans
  // =========================================================================
  describe('getPotentialDeans', () => {
    it('should return mapped staff list', async () => {
      mockPrismaService.staff.findMany.mockResolvedValue([
        { id: 's1', users: { first_name: 'Alice', last_name: 'Brown' } },
        { id: 's2', users: null },
      ]);

      const result = await service.getPotentialDeans(CONTEXT);

      expect(result).toHaveLength(2);
      expect(result[0]).toEqual({
        id: 's1',
        first_name: 'Alice',
        last_name: 'Brown',
      });
      expect(result[1]).toEqual({ id: 's2', first_name: '', last_name: '' });
    });
  });

  // =========================================================================
  // getVCAnnouncements
  // =========================================================================
  describe('getVCAnnouncements', () => {
    it('should return announcements for the tenant', async () => {
      const announcements = [{ id: 'a1', title: 'Welcome' }];
      mockPrismaService.announcements.findMany.mockResolvedValue(announcements);

      const result = await service.getVCAnnouncements(TENANT);

      expect(result).toEqual(announcements);
    });
  });

  // =========================================================================
  // getDeanStats
  // =========================================================================
  describe('getDeanStats', () => {
    it('should return dean dashboard stats', async () => {
      mockPrismaService.academic_departments.count.mockResolvedValue(5);
      mockPrismaService.staff.count.mockResolvedValue(20);
      mockPrismaService.students.count.mockResolvedValue(200);
      mockPrismaService.university_courses.count.mockResolvedValue(40);

      const result = await service.getDeanStats(TENANT, 'admin-user', [
        'admin',
      ]);

      expect(result.departments).toBe(5);
      expect(result.lecturers).toBe(20);
      expect(result.students).toBe(200);
      expect(result.courses).toBe(40);
    });
  });

  // =========================================================================
  // getDeanDepartments
  // =========================================================================
  describe('getDeanDepartments', () => {
    it('should return department list', async () => {
      const depts = [{ id: 'd1', name: 'CS', code: 'CS', is_active: true }];
      mockPrismaService.academic_departments.findMany.mockResolvedValue(depts);

      const result = await service.getDeanDepartments(TENANT, 'admin-user', [
        'admin',
      ]);

      expect(result).toEqual(depts);
    });
  });

  // =========================================================================
  // getDeanCourseSections
  // =========================================================================
  describe('getDeanCourseSections', () => {
    it('should return course sections', async () => {
      mockPrismaService.academic_years.findFirst.mockResolvedValue({
        id: 'ay-current',
        name: '2026/27',
      });
      mockPrismaService.semesters.findFirst.mockResolvedValue({
        semester_name: 'Semester 2',
        semester_number: 2,
      });
      mockPrismaService.course_sections.findMany.mockResolvedValue([
        {
          id: 'cs1',
          university_courses: { name: 'Algo', code: 'CS101' },
          users: { email: 'prof@uni.edu' },
        },
      ]);
      mockPrismaService.course_sections.count.mockResolvedValue(11);

      const result = await service.getDeanCourseSections(TENANT, 'admin-user', [
        'admin',
      ]);

      expect(result.items).toHaveLength(1);
      expect(result.items[0].university_courses.name).toBe('Algo');
      expect(result.total).toBe(11);
      expect(result.period).toEqual(
        expect.objectContaining({
          academicYearId: 'ay-current',
          semesterNumber: 2,
        }),
      );
      expect(mockPrismaService.course_sections.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          take: 10,
          where: expect.objectContaining({
            academic_year_id: 'ay-current',
            semester: { in: ['Semester 2', '2'] },
            status: { in: ['open', 'active'] },
          }),
        }),
      );
    });

    it('does not expose a sibling calendar to a school-scoped leader', async () => {
      mockPrismaService.academic_years.findFirst.mockResolvedValue({
        id: 'year',
      });
      mockPrismaService.faculties.findMany.mockResolvedValue([
        { id: 'faculty' },
      ]);
      mockPrismaService.academic_departments.findMany.mockResolvedValue([
        { id: 'department' },
      ]);
      mockPrismaService.tertiary_semester_links.findMany.mockResolvedValue([]);
      mockPrismaService.semesters.findFirst.mockResolvedValue({
        id: 'a',
        semester_name: 'private',
        semester_number: 1,
      });
      mockPrismaService.course_sections.findMany.mockResolvedValue([]);
      const result = await service.getDeanCourseSections(TENANT, 'leader', [
        { role: 'admin', organization_id: 'B' },
      ]);
      expect(result.period).toBeNull();
      expect(
        mockPrismaService.tertiary_semester_links.findMany,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            tenant_id: TENANT,
            organization_id: 'B',
          }),
        }),
      );
    });

    it('reports the current-semester view unavailable when no current period exists', async () => {
      mockPrismaService.academic_years.findFirst.mockResolvedValue(null);

      const result = await service.getDeanCourseSections(TENANT, 'admin-user', [
        'admin',
      ]);

      expect(result).toEqual({ items: [], total: 0, period: null });
      expect(mockPrismaService.course_sections.findMany).not.toHaveBeenCalled();
    });
  });

  // =========================================================================
  // getLecturerStats
  // =========================================================================
  describe('getLecturerStats', () => {
    it('should return lecturer stats', async () => {
      // myCourses via count over the FULL set of sections (no page cap).
      mockPrismaService.course_sections.count.mockResolvedValue(2);
      // course_enrollments.count is called twice: totalStudents then pendingGrades.
      mockPrismaService.course_enrollments.count
        .mockResolvedValueOnce(55) // totalStudents (all enrollments across sections)
        .mockResolvedValueOnce(5); // pendingGrades (final_grade: null)
      mockPrismaService.timetable_entries.count.mockResolvedValue(3);

      const result = await service.getLecturerStats(TENANT, 'user-1');

      expect(result.myCourses).toBe(2);
      expect(result.totalStudents).toBe(55);
      expect(result.pendingGrades).toBe(5);
      expect(result.upcomingClasses).toBe(3);
    });

    // Locking test: the sample-then-aggregate bug capped sections at take:100
    // then summed section._count in JS. An instructor with >100 sections across
    // terms would undercount myCourses and totalStudents. Both figures must now
    // be computed DB-side over the full set with NO row cap (no findMany).
    it('should count myCourses and totalStudents DB-side with no row cap', async () => {
      mockPrismaService.course_sections.count.mockResolvedValue(137);
      mockPrismaService.course_enrollments.count
        .mockResolvedValueOnce(4210) // totalStudents across ALL 137 sections
        .mockResolvedValueOnce(88); // pendingGrades
      mockPrismaService.timetable_entries.count.mockResolvedValue(0);

      const result = await service.getLecturerStats(TENANT, 'user-1');

      // Full-set figures survive past any 100-row page.
      expect(result.myCourses).toBe(137);
      expect(result.totalStudents).toBe(4210);

      // myCourses is a scoped count(), never a capped findMany().
      expect(mockPrismaService.course_sections.count).toHaveBeenCalledWith({
        where: { tenant_id: TENANT, instructor_id: 'user-1' },
      });
      expect(mockPrismaService.course_sections.findMany).not.toHaveBeenCalled();

      // totalStudents is a relation-filtered count over every section — no take.
      expect(mockPrismaService.course_enrollments.count).toHaveBeenCalledWith({
        where: {
          course_sections: { instructor_id: 'user-1', tenant_id: TENANT },
        },
      });
      const enrollmentCalls =
        mockPrismaService.course_enrollments.count.mock.calls;
      for (const [arg] of enrollmentCalls) {
        expect(arg).not.toHaveProperty('take');
      }
    });

    it('should tenant-scope the upcomingClasses timetable count', async () => {
      mockPrismaService.course_sections.count.mockResolvedValue(0);
      mockPrismaService.course_enrollments.count.mockResolvedValue(0);
      mockPrismaService.timetable_entries.count.mockResolvedValue(0);

      await service.getLecturerStats(TENANT, 'user-1');

      expect(mockPrismaService.timetable_entries.count).toHaveBeenCalledWith({
        where: {
          class_sections: { class_teacher_id: 'user-1', tenant_id: TENANT },
        },
      });
    });
  });

  // =========================================================================
  // getLecturerCourses
  // =========================================================================
  describe('getLecturerCourses', () => {
    it('should return lecturer courses with enrollments', async () => {
      mockPrismaService.course_sections.findMany.mockResolvedValue([
        {
          id: 'cs1',
          university_courses: { name: 'Algo', code: 'CS101', credits: 3 },
          course_enrollments: [],
        },
      ]);

      const result = await service.getLecturerCourses(TENANT, 'user-1');

      expect(result).toHaveLength(1);
    });
  });

  // =========================================================================
  // getRegistrarStats
  // =========================================================================
  describe('getRegistrarStats', () => {
    it('should return registrar stats', async () => {
      mockPrismaService.students.count.mockResolvedValue(1000);
      mockPrismaService.student_enrollments.count.mockResolvedValue(800);
      mockPrismaService.transcript_requests.count.mockResolvedValue(10);

      const result = await service.getRegistrarStats(CONTEXT);

      expect(result.totalStudents).toBe(1000);
      expect(result.activeEnrollments).toBe(800);
      expect(result.transcriptRequests).toBe(10);
    });
  });

  // =========================================================================
  // getRecentStudents
  // =========================================================================
  describe('getRecentStudents', () => {
    it('should return mapped recent students', async () => {
      mockPrismaService.students.findMany.mockResolvedValue([
        {
          id: 's1',
          first_name: 'Ayo',
          last_name: 'K',
          admission_number: 'ADM001',
          current_status: 'active',
          created_at: new Date(),
        },
      ]);

      const result = await service.getRecentStudents(CONTEXT);

      expect(result).toHaveLength(1);
      expect(result[0].status).toBe('active');
    });
  });

  // =========================================================================
  // getTranscriptRequests
  // =========================================================================
  describe('getTranscriptRequests', () => {
    it('should return transcript requests with includes', async () => {
      mockPrismaService.transcript_requests.findMany.mockResolvedValue([
        {
          id: 'tr1',
          students: { first_name: 'A' },
          users_transcript_requests_requested_byTousers: { email: 'a@b.com' },
        },
      ]);

      const result = await service.getTranscriptRequests(CONTEXT);

      expect(result).toHaveLength(1);
    });
  });

  // =========================================================================
  // getDVCStats
  // =========================================================================
  describe('getDVCStats', () => {
    it('should return DVC stats', async () => {
      mockPrismaService.faculties.count.mockResolvedValue(5);
      mockPrismaService.academic_departments.count.mockResolvedValue(15);
      mockPrismaService.research_projects.count.mockResolvedValue(10);
      // FR-025: the two thesis figures come from the research submissions.
      mockPrismaService.thesis_submissions.count.mockResolvedValue(99);
      mockPrismaService.$queryRaw
        .mockResolvedValueOnce([{ total: 20 }])
        .mockResolvedValueOnce([{ total: 8 }]);

      const result = await service.getDVCStats(CONTEXT);

      expect(result.faculties).toBe(5);
      expect(result.researchProjects).toBe(10);
      expect(result.thesisSubmissions).toBe(20);
      expect(result.pendingResearch).toBe(10);
      expect(result.pendingTheses).toBe(8);
      expect(mockPrismaService.thesis_submissions.count).not.toHaveBeenCalled();
      expect(
        mockPrismaService.research_projects.count,
      ).toHaveBeenLastCalledWith({
        where: {
          tenant_id: TENANT,
          student_program_enrollments: {
            tenant_id: TENANT,
            students: { tenant_id: TENANT },
          },
          status: { in: ['pending', 'submitted', 'under_review'] },
        },
      });
    });
  });

  // =========================================================================
  // getResearchProjects
  // =========================================================================
  describe('getResearchProjects', () => {
    it('should return mapped research projects', async () => {
      mockPrismaService.research_projects.findMany.mockResolvedValue([
        {
          id: 'rp1',
          title: 'AI Research',
          status: 'ongoing',
          proposal_date: new Date('2025-01-01'),
          submission_date: new Date('2025-12-31'),
        },
      ]);

      const result = await service.getResearchProjects(CONTEXT);

      expect(result).toHaveLength(1);
      expect(result[0].title).toBe('AI Research');
      expect(result[0].start_date).toEqual(new Date('2025-01-01'));
      expect(result[0].end_date).toEqual(new Date('2025-12-31'));
      expect(result[0].funding_amount).toBe(0);
    });
  });

  // =========================================================================
  // getThesisSubmissions
  // =========================================================================
  describe('getThesisSubmissions', () => {
    it('should return theses from the research submissions', async () => {
      mockPrismaService.$queryRaw.mockResolvedValueOnce([
        {
          project_id: 'rp1',
          title: 'AI Research',
          first_name: 'X',
          last_name: 'Y',
          submitted_at: new Date('2026-03-04T09:00:00Z'),
          policy_zone: null,
          tenant_zone: 'Africa/Nairobi',
          has_result: false,
          has_examiner: false,
        },
      ]);

      const result = await service.getThesisSubmissions(CONTEXT);

      expect(result).toHaveLength(1);
      expect(result[0]?.students.first_name).toBe('X');
      expect(
        mockPrismaService.thesis_submissions.findMany,
      ).not.toHaveBeenCalled();
    });
  });

  // =========================================================================
  // getDVCFaculties
  // =========================================================================
  describe('getDVCFaculties', () => {
    it('should return faculty list with mapped departments', async () => {
      mockPrismaService.faculties.findMany.mockResolvedValue([
        {
          id: 'f1',
          faculty_name: 'Engineering',
          faculty_code: 'ENG',
          is_active: true,
          academic_departments: [
            { id: 'd1', name: 'Mechanical' },
            { id: 'd2', name: 'Electrical' },
          ],
        },
      ]);

      const result = await service.getDVCFaculties(CONTEXT);

      expect(result[0]).toEqual({
        id: 'f1',
        name: 'Engineering',
        code: 'ENG',
        is_active: true,
        university_departments: [
          { id: 'd1', name: 'Mechanical' },
          { id: 'd2', name: 'Electrical' },
        ],
      });
    });
  });

  // =========================================================================
  // getDeptChairStats
  // =========================================================================
  describe('getDeptChairStats', () => {
    it('should return department chair stats', async () => {
      // Counts university_courses (same table the chair course list + section
      // create validate against), not the disjoint prisma.courses table.
      mockPrismaService.university_courses.count.mockResolvedValue(30);
      mockPrismaService.course_sections.count.mockResolvedValue(12);
      mockPrismaService.staff.count.mockResolvedValue(10);
      mockPrismaService.students.count.mockResolvedValue(150);

      const result = await service.getDeptChairStats(TENANT, 'admin-user', [
        'admin',
      ]);

      expect(result.courses).toBe(30);
      expect(result.sections).toBe(12); // real course_sections count
      expect(result.staff).toBe(10);
      expect(result.students).toBe(150);
    });
  });

  // =========================================================================
  // getDeptCourses
  // =========================================================================
  describe('getDeptCourses', () => {
    it('should return university_courses rows (native code/name/credits)', async () => {
      // Reads university_courses so the returned id resolves against the same
      // table course_sections.course_id FKs and section-create validates — the
      // old prisma.courses.id landed in a disjoint UUID space (Create Section 404).
      mockPrismaService.university_courses.findMany.mockResolvedValue([
        {
          id: 'uc1',
          code: 'CS101',
          name: 'Intro to CS',
          credits: 3,
          is_active: true,
        },
      ]);

      const result = await service.getDeptCourses(TENANT, 'admin-user', [
        'admin',
      ]);

      expect(
        mockPrismaService.university_courses.findMany,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { tenant_id: TENANT, retired_at: null },
        }),
      );
      expect(result[0]).toEqual({
        id: 'uc1',
        code: 'CS101',
        name: 'Intro to CS',
        credits: 3,
        is_active: true,
      });
    });
  });

  // =========================================================================
  // getDeptStaff
  // =========================================================================
  describe('getDeptStaff', () => {
    it('should return department staff', async () => {
      mockPrismaService.staff.findMany.mockResolvedValue([
        { id: 's1', user_id: 'u1', users: { email: 'prof@uni.edu' } },
      ]);

      const result = await service.getDeptStaff(TENANT, 'admin-user', [
        'admin',
      ]);

      expect(result).toHaveLength(1);
      expect(result[0].users.email).toBe('prof@uni.edu');
    });
  });

  // =========================================================================
  // getDepartmentById
  // =========================================================================
  describe('getDepartmentById', () => {
    it('getDepartmentById with null chair (L736 arm1)', async () => {
      mockPrismaService.academic_departments.findFirst.mockResolvedValue({
        id: 'd1',
        name: 'CS',
        faculties: { faculty_name: 'Engineering' },
        users_academic_departments_chair_idTousers: null,
      });

      await expect(
        service.getDepartmentById(CONTEXT, 'd1'),
      ).resolves.toMatchObject({
        id: 'd1',
        name: 'CS',
        faculty: { name: 'Engineering' },
        chair: null,
      });
      expect(
        mockPrismaService.academic_departments.findFirst,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            id: 'd1',
            tenant_id: TENANT,
            faculties: {
              tenant_id: TENANT,
              organization_id: { in: ['org-1'] },
            },
          },
        }),
      );
    });

    it('should return mapped department when found', async () => {
      const raw = {
        id: 'd1',
        name: 'CS',
        code: 'CS',
        description: 'Computer Science',
        faculty_id: 'f1',
        chair_id: 'c1',
        is_active: true,
        created_at: new Date(),
        updated_at: new Date(),
        faculties: { faculty_name: 'Engineering' },
        users_academic_departments_chair_idTousers: {
          first_name: 'Jane',
          last_name: 'Doe',
        },
      };
      mockPrismaService.academic_departments.findFirst.mockResolvedValue(raw);

      const result = await service.getDepartmentById(CONTEXT, 'd1');

      expect(result.name).toBe('CS');
      expect(result.faculty).toEqual({ name: 'Engineering' });
      expect(result.chair).toEqual({ first_name: 'Jane', last_name: 'Doe' });
    });

    it('should throw NotFoundException when department not found', async () => {
      mockPrismaService.academic_departments.findFirst.mockResolvedValue(null);

      await expect(service.getDepartmentById(CONTEXT, 'bad')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  // =========================================================================
  // getFacultiesSimple
  // =========================================================================
  describe('getFacultiesSimple', () => {
    it('should return id and name only', async () => {
      mockPrismaService.faculties.findMany.mockResolvedValue([
        { id: 'f1', faculty_name: 'Engineering' },
        { id: 'f2', faculty_name: 'Science' },
      ]);

      const result = await service.getFacultiesSimple(CONTEXT);

      expect(result).toEqual([
        { id: 'f1', name: 'Engineering' },
        { id: 'f2', name: 'Science' },
      ]);
    });
  });

  // =========================================================================
  // Branch coverage: getFaculties — dean first_name/last_name null (??  fallback)
  // =========================================================================
  describe('getFaculties — null first/last name', () => {
    it('should default to empty string when dean first_name or last_name is null', async () => {
      const raw = [
        {
          id: '1',
          faculty_name: 'Law',
          faculty_code: 'LAW',
          is_active: true,
          dean_id: 'd1',
          description: null,
          established_year: null,
          created_at: new Date(),
          updated_at: new Date(),
          staff: { users: { first_name: null, last_name: null } },
        },
      ];
      mockPrismaService.faculties.findMany.mockResolvedValue(raw);

      const result = await service.getFaculties(CONTEXT);

      expect(result[0].dean).toEqual({ first_name: '', last_name: '' });
    });
  });

  // =========================================================================
  // Branch coverage: getFacultyById — null staff/users (no dean)
  // =========================================================================
  describe('getFacultyById — no dean', () => {
    it('should return null dean when staff is null', async () => {
      const raw = {
        id: '1',
        faculty_name: 'Arts',
        faculty_code: 'ART',
        is_active: true,
        dean_id: null,
        description: null,
        established_year: null,
        created_at: new Date(),
        updated_at: new Date(),
        staff: null,
      };
      mockPrismaService.faculties.findFirst.mockResolvedValue(raw);

      const result = await service.getFacultyById(CONTEXT, '1');

      expect(result.dean).toBeNull();
    });

    it('should default to empty string when dean names are null', async () => {
      const raw = {
        id: '1',
        faculty_name: 'Science',
        faculty_code: 'SCI',
        is_active: true,
        dean_id: 'd1',
        description: null,
        established_year: null,
        created_at: new Date(),
        updated_at: new Date(),
        staff: { users: { first_name: null, last_name: null } },
      };
      mockPrismaService.faculties.findFirst.mockResolvedValue(raw);

      const result = await service.getFacultyById(CONTEXT, '1');

      expect(result.dean).toEqual({ first_name: '', last_name: '' });
    });
  });

  // =========================================================================
  // Branch coverage: updateFaculty — spread branches for undefined fields
  // =========================================================================
  describe('updateFaculty — all update fields', () => {
    it('should spread all optional fields when provided', async () => {
      const existing = {
        id: ID,
        tenant_id: TENANT,
        organization_id: 'org-1',
        faculty_code: 'ENG',
      };
      mockPrismaService.faculties.findFirst
        .mockResolvedValueOnce(existing)
        .mockResolvedValueOnce(null);
      const updated = {
        id: ID,
        faculty_name: 'New Name',
        faculty_code: 'NEW',
        is_active: false,
        dean_id: 'new-dean',
        description: 'New desc',
        established_year: 2020,
        created_at: new Date(),
        updated_at: new Date(),
        staff: null,
      };
      mockPrismaService.faculties.update.mockResolvedValue(updated);

      const result = await service.updateFaculty(MANAGER, ID, {
        faculty_name: 'New Name',
        faculty_code: 'NEW',
        dean_id: 'new-dean',
        description: 'New desc',
        established_year: 2020,
        is_active: false,
      });

      expect(result.name).toBe('New Name');
      expect(result.is_active).toBe(false);
    });

    it('should handle description?.trim() falling back to null when description is empty string', async () => {
      const existing = {
        id: ID,
        tenant_id: TENANT,
        organization_id: 'org-1',
        faculty_code: 'ENG',
      };
      mockPrismaService.faculties.findFirst.mockResolvedValue(existing);
      const updated = {
        id: ID,
        faculty_name: 'Eng',
        faculty_code: 'ENG',
        is_active: true,
        dean_id: null,
        description: null,
        established_year: null,
        created_at: new Date(),
        updated_at: new Date(),
        staff: null,
      };
      mockPrismaService.faculties.update.mockResolvedValue(updated);

      await service.updateFaculty(MANAGER, ID, { description: '' });

      expect(mockPrismaService.faculties.update).toHaveBeenCalled();
    });

    it('names no dean in the answer when the staff row has no person', async () => {
      const existing = {
        id: ID,
        tenant_id: TENANT,
        organization_id: 'org-1',
        faculty_code: 'ENG',
      };
      mockPrismaService.faculties.findFirst.mockResolvedValue(existing);
      const updated = {
        id: ID,
        faculty_name: 'Eng',
        faculty_code: 'ENG',
        is_active: true,
        dean_id: null,
        description: null,
        established_year: null,
        created_at: new Date(),
        updated_at: new Date(),
        staff: { users: null },
      };
      mockPrismaService.faculties.update.mockResolvedValue(updated);

      const result = await service.updateFaculty(MANAGER, ID, {
        faculty_name: 'Eng',
      });

      expect(result).not.toHaveProperty('dean');
    });
  });

  // =========================================================================
  // Branch: getRegistrarStats — activeEnrollments || 0
  // =========================================================================
  describe('getRegistrarStats — zero enrollments fallback', () => {
    it('should return 0 when activeEnrollments is 0 (falsy)', async () => {
      mockPrismaService.students.count.mockResolvedValue(10);
      mockPrismaService.student_enrollments.count.mockResolvedValue(0);
      mockPrismaService.transcript_requests.count.mockResolvedValue(0);

      const result = await service.getRegistrarStats(CONTEXT);

      expect(result.activeEnrollments).toBe(0);
    });
  });

  // =========================================================================
  // Branch coverage: getDepartments/getDepartmentById — null ?? '' fallbacks
  // =========================================================================
  describe('getDepartments — chair name null fallbacks', () => {
    it('should default to empty string when chair names are null', async () => {
      const raw = [
        {
          id: 'd1',
          name: 'Math',
          code: 'MTH',
          description: null,
          faculty_id: null,
          chair_id: 'c1',
          is_active: true,
          created_at: new Date(),
          updated_at: new Date(),
          faculties: null,
          users_academic_departments_chair_idTousers: {
            first_name: null,
            last_name: null,
          },
        },
      ];
      mockPrismaService.academic_departments.findMany.mockResolvedValue(raw);

      const result = await service.getDepartments(CONTEXT);

      expect(result[0].chair).toEqual({ first_name: '', last_name: '' });
    });
  });

  describe('getDepartmentById — chair name null fallbacks', () => {
    it('should default to empty string when chair names are null', async () => {
      const raw = {
        id: 'd1',
        name: 'CS',
        code: 'CS',
        description: null,
        faculty_id: null,
        chair_id: 'c1',
        is_active: true,
        created_at: new Date(),
        updated_at: new Date(),
        faculties: null,
        users_academic_departments_chair_idTousers: {
          first_name: null,
          last_name: null,
        },
      };
      mockPrismaService.academic_departments.findFirst.mockResolvedValue(raw);

      const result = await service.getDepartmentById(CONTEXT, 'd1');

      expect(result.chair).toEqual({ first_name: '', last_name: '' });
    });
  });

  // =========================================================================
  // Branch coverage: createDepartment — optional fields absent
  // =========================================================================
  describe('createDepartment — without optional fields', () => {
    it('should create department without description and chair_id', async () => {
      mockPrismaService.faculties.findFirst.mockResolvedValue({ id: 'f1' });
      mockPrismaService.academic_departments.findFirst.mockResolvedValue(null);
      const created = {
        id: 'new-d2',
        name: 'Physics',
        code: 'PHY',
        description: null,
        faculty_id: 'f1',
        chair_id: null,
        is_active: true,
        created_at: new Date(),
        updated_at: new Date(),
        faculties: null,
      };
      mockPrismaService.academic_departments.create.mockResolvedValue(created);

      const result = await service.createDepartment(MANAGER, {
        name: 'Physics',
        code: 'phy',
        faculty_id: 'f1',
      });

      expect(result.description).toBeNull();
      expect(result.chair_id).toBeNull();
      expect(result.faculty).toBeNull();
    });
  });

  // =========================================================================
  // Branch coverage: updateDepartment — code dup check, faculty check, all spreads
  // =========================================================================
  describe('updateDepartment — no code dup found', () => {
    it('should allow code update when no duplicate exists', async () => {
      const existing = {
        id: ID,
        tenant_id: TENANT,
        code: 'CS',
        faculties: { organization_id: 'org-1' },
      };
      mockPrismaService.academic_departments.findFirst
        .mockResolvedValueOnce(existing)
        .mockResolvedValueOnce(null); // no dup
      const updated = {
        id: ID,
        name: 'CS',
        code: 'PHY',
        description: null,
        faculty_id: 'f1',
        chair_id: null,
        is_active: true,
        created_at: new Date(),
        updated_at: new Date(),
        faculties: null,
        users_academic_departments_chair_idTousers: null,
      };
      mockPrismaService.academic_departments.update.mockResolvedValue(updated);

      const result = await service.updateDepartment(MANAGER, ID, {
        code: 'PHY',
      });

      expect(result.code).toBe('PHY');
    });

    it('should verify faculty when faculty_id is provided and it exists', async () => {
      const existing = {
        id: ID,
        tenant_id: TENANT,
        code: 'CS',
        faculties: { organization_id: 'org-1' },
      };
      mockPrismaService.academic_departments.findFirst.mockResolvedValue(
        existing,
      );
      mockPrismaService.faculties.findFirst.mockResolvedValue({
        id: 'f2',
        organization_id: 'org-1',
      });
      const updated = {
        id: ID,
        name: 'CS',
        code: 'CS',
        description: null,
        faculty_id: 'f2',
        chair_id: null,
        is_active: true,
        created_at: new Date(),
        updated_at: new Date(),
        faculties: { faculty_name: 'Science' },
        users_academic_departments_chair_idTousers: null,
      };
      mockPrismaService.academic_departments.update.mockResolvedValue(updated);

      const result = await service.updateDepartment(MANAGER, ID, {
        faculty_id: 'f2',
      });

      expect(result.faculty).toEqual({ name: 'Science' });
    });
  });

  // =========================================================================
  // Branch: updateDepartment — chair names null
  // =========================================================================
  describe('updateDepartment — chair names null fallback', () => {
    it('names no chair in the answer, even a nameless one', async () => {
      const existing = {
        id: ID,
        tenant_id: TENANT,
        code: 'CS',
        faculties: { organization_id: 'org-1' },
      };
      mockPrismaService.academic_departments.findFirst.mockResolvedValue(
        existing,
      );
      const updated = {
        id: ID,
        name: 'CS',
        code: 'CS',
        description: null,
        faculty_id: 'f1',
        chair_id: 'c1',
        is_active: true,
        created_at: new Date(),
        updated_at: new Date(),
        faculties: null,
        users_academic_departments_chair_idTousers: {
          first_name: null,
          last_name: null,
        },
      };
      mockPrismaService.academic_departments.update.mockResolvedValue(updated);

      const result = await service.updateDepartment(MANAGER, ID, {
        name: 'CS',
      });

      expect(result).not.toHaveProperty('chair');
    });
  });

  // =========================================================================
  // updateDepartment — description and is_active spreads reach the write
  // (restores the behaviour removed in 53f854bb3 with real assertions)
  // =========================================================================
  describe('updateDepartment — description and is_active branches', () => {
    const existing = {
      id: ID,
      tenant_id: TENANT,
      code: 'CS',
      faculties: { organization_id: 'org-1' },
    };
    const updatedRow = {
      id: ID,
      name: 'CS',
      code: 'CS',
      description: null,
      faculty_id: 'f1',
      chair_id: null,
      is_active: false,
      created_at: new Date(),
      updated_at: new Date(),
      faculties: { faculty_name: 'Eng' },
      users_academic_departments_chair_idTousers: null,
    };
    const writtenData = (): Record<string, unknown> => {
      const calls = mockPrismaService.academic_departments.update.mock.calls;
      expect(calls).toHaveLength(1);
      return (calls[0][0] as { data: Record<string, unknown> }).data;
    };

    beforeEach(() => {
      mockPrismaService.academic_departments.findFirst.mockResolvedValue(
        existing,
      );
      mockPrismaService.academic_departments.update.mockResolvedValue(
        updatedRow,
      );
    });

    it('writes description null for a blank description and writes is_active false', async () => {
      await service.updateDepartment(MANAGER, ID, {
        description: '   ',
        is_active: false,
      });

      const data = writtenData();
      expect(data).toHaveProperty('description', null);
      expect(data).toHaveProperty('is_active', false);
    });

    it('should set description to null when empty string (L875 arm=1) and spread is_active (L878)', async () => {
      const result = await service.updateDepartment(MANAGER, ID, {
        description: '',
        is_active: false,
      });

      expect(writtenData()).toEqual({
        description: null,
        is_active: false,
        updated_at: expect.any(Date),
      });
      expect(result).toMatchObject({ description: null, is_active: false });
    });

    it('writes the trimmed description when it is non-blank', async () => {
      await service.updateDepartment(MANAGER, ID, {
        description: '  Updated desc  ',
      });

      const data = writtenData();
      expect(data).toHaveProperty('description', 'Updated desc');
      expect(data).not.toHaveProperty('is_active');
    });

    it('leaves description and is_active out of the write when they are absent', async () => {
      await service.updateDepartment(MANAGER, ID, { name: 'CS' });

      const data = writtenData();
      expect(data).not.toHaveProperty('description');
      expect(data).not.toHaveProperty('is_active');
    });
  });
});

// Spec: features/feature-62-institution-model.md FR-015 (BP-BLUEPRINT-0502-001),
// Test Coverage Map row D3. Written, not run (owner order 2026-11-10).
describe('BP-BLUEPRINT-0502-001', () => {
  it('BP-BLUEPRINT-0502-AC-001: Correct tenant but another school or resource is denied', async () => {
    const schoolA = t62.tertiaryContext([t62.SCHOOL_A]);

    // Correct tenant, another school: 404 at the leaf boundary.
    const prisma = t62.tertiaryPrisma();
    await expect(
      requireTertiaryLeaf(
        prisma as never,
        schoolA,
        t62.SCHOOL_B,
        'faculty.write',
      ),
    ).rejects.toBeInstanceOf(NotFound62);

    // Correct tenant and school, another resource: the read carries tenant +
    // concrete leaf + resource predicates and the miss is a 404.
    const faculty = new FacultyService62(prisma as unknown as Prisma62);
    await expect(
      faculty.getFacultyById(schoolA, t62.FACULTY),
    ).rejects.toBeInstanceOf(NotFound62);
    expect(prisma.faculties.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          id: t62.FACULTY,
          tenant_id: t62.TENANT,
          organization_id: { in: [t62.SCHOOL_A] },
        },
      }),
    );

    // A school-B faculty is invisible to a school-A caller on the service-role
    // write path: the leaf-predicated lookup misses and nothing is written.
    const writes = t62.tertiaryPrisma();
    writes.faculties.findFirst.mockImplementation(
      ({ where }: { where: { organization_id?: { in?: string[] } } }) =>
        Promise.resolve(
          where.organization_id?.in?.includes(t62.SCHOOL_B)
            ? { id: t62.FACULTY, organization_id: t62.SCHOOL_B }
            : null,
        ),
    );
    const versions = new FacultyVersions62(
      writes as unknown as Prisma62,
      t62.allowAllGrants(),
    );
    await expect(
      versions.createDraft(schoolA, t62.FACULTY, {
        intent_id: t62.intent(1),
        faculty_name: 'Faculty of Science',
        faculty_code: 'SCI',
      }),
    ).rejects.toBeInstanceOf(NotFound62);
    expect(writes.faculty_versions.create).not.toHaveBeenCalled();
    expect(writes.audit_logs.create).not.toHaveBeenCalled();

    // A group-root scope is never an operational school.
    await expect(
      requireTertiaryLeaf(
        prisma as never,
        t62.tertiaryContext([t62.GROUP_ROOT]),
        t62.GROUP_ROOT,
        'faculty.read',
      ),
    ).rejects.toBeInstanceOf(NotFound62);
  });
});

/**
 * PRODUCT-D3 trace anchor, US-90.9 (BP-BLUEPRINT-0587-001). A university transcript
 * request is disclosed only for its exact selected purpose and recipient with a current
 * grant (TranscriptDisclosureService), and its delivery (TranscriptDeliveryService) is
 * recorded as delivery only. Acceptance can be stated only from authentic outcome
 * evidence, never inferred from delivery or asserted by the client.
 */
describe('UniversityService transcript requests', () => {
  const TENANT = 'tenant-A';
  const SCHOOL = 'campus-1';
  const SIBLING = 'campus-2';
  const REGISTRAR = 'registrar-1';
  const OUTSIDER = 'registrar-2';
  const REQUEST = '40000000-0000-4000-8000-000000000101';
  const STUDENT = '30000000-0000-4000-8000-000000000101';

  function services() {
    let clock = Date.UTC(2026, 10, 1);
    const tick = (field: string) => (row: Row) => {
      clock += 1000;
      row[field] = new Date(clock);
    };
    const deliveries: Row[] = [];
    const selections: Row[] = [];
    const db: Row = {
      user_roles: makeTable([
        {
          user_id: REGISTRAR,
          tenant_id: TENANT,
          role: 'registrar',
          organization_id: SCHOOL,
        },
        {
          user_id: OUTSIDER,
          tenant_id: TENANT,
          role: 'registrar',
          organization_id: SIBLING,
        },
      ]),
      transcript_requests: makeTable([
        {
          id: REQUEST,
          tenant_id: TENANT,
          organization_id: SCHOOL,
          student_id: STUDENT,
        },
      ]),
      students: makeTable([
        { id: STUDENT, tenant_id: TENANT, organization_id: SCHOOL },
      ]),
      transcript_disclosure_grants: makeTable([], [], tick('recorded_at')),
      transcript_request_selections: makeTable(
        selections,
        [],
        tick('selected_at'),
      ),
      transcript_delivery_records: makeTable(deliveries),
    };
    db.$transaction = jest.fn(async (fn: (tx: Row) => unknown) => fn(db));
    const audit = { logAwait: jest.fn(async () => undefined) };
    return {
      deliveries,
      selections,
      audit,
      disclosures: new TranscriptDisclosureService(db as never, audit as never),
      delivery: new TranscriptDeliveryService(db as never, audit as never),
    };
  }
  const grant = (
    purpose: string,
    recipient: string,
    status: 'granted' | 'withdrawn' = 'granted',
  ) =>
    ({
      intent_id: randomUUID(),
      purpose_code: purpose,
      recipient_id: recipient,
      status,
    }) as never;
  const select = (purpose: string, recipient: string) =>
    ({
      intent_id: randomUUID(),
      purpose_code: purpose,
      recipient_id: recipient,
      transcript_type: 'official',
    }) as never;
  const deliver = (purpose: string, recipient: string) =>
    ({
      intent_id: randomUUID(),
      purpose_code: purpose,
      recipient_id: recipient,
      delivered_at: '2026-11-12T08:00:00.000Z',
    }) as never;

  it('BP-BLUEPRINT-0587-AC-001 reauthorizes purpose and recipient and claims delivery only', async () => {
    const env = services();
    await env.disclosures.recordGrant(
      TENANT,
      REGISTRAR,
      grant('transfer', 'univ-b'),
    );
    await env.disclosures.selectForRequest(
      REQUEST,
      TENANT,
      REGISTRAR,
      select('transfer', 'univ-b'),
    );
    const first = await env.delivery.recordDelivery(
      REQUEST,
      TENANT,
      REGISTRAR,
      deliver('transfer', 'univ-b'),
    );
    expect(first).toMatchObject({
      claim: 'delivery_only',
      outcome_status: 'not_evidenced',
    });

    // A change of purpose for the same recipient is a new disclosure: grant and select again.
    await expect(
      env.delivery.recordDelivery(
        REQUEST,
        TENANT,
        REGISTRAR,
        deliver('scholarship', 'univ-b'),
      ),
    ).rejects.toMatchObject({
      response: { code: 'DISCLOSURE.RESELECTION_REQUIRED' },
    });
    await expect(
      env.disclosures.selectForRequest(
        REQUEST,
        TENANT,
        REGISTRAR,
        select('scholarship', 'univ-b'),
      ),
    ).rejects.toMatchObject({
      response: { code: 'DISCLOSURE.NOT_AUTHORIZED' },
    });
    await env.disclosures.recordGrant(
      TENANT,
      REGISTRAR,
      grant('scholarship', 'univ-b'),
    );
    await env.disclosures.selectForRequest(
      REQUEST,
      TENANT,
      REGISTRAR,
      select('scholarship', 'univ-b'),
    );
    await expect(
      env.delivery.recordDelivery(
        REQUEST,
        TENANT,
        REGISTRAR,
        deliver('scholarship', 'univ-b'),
      ),
    ).resolves.toMatchObject({
      purpose_code: 'scholarship',
      claim: 'delivery_only',
    });

    // A registrar of a sibling campus cannot select or deliver for this request.
    await expect(
      env.disclosures.selectForRequest(
        REQUEST,
        TENANT,
        OUTSIDER,
        select('scholarship', 'univ-b'),
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
    await expect(
      env.delivery.recordDelivery(
        REQUEST,
        TENANT,
        OUTSIDER,
        deliver('scholarship', 'univ-b'),
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(env.deliveries).toHaveLength(2);
    for (const row of env.deliveries) {
      expect(row).toMatchObject({
        claim: 'delivery_only',
        outcome_status: 'not_evidenced',
      });
    }

    // Delivery alone never claims acceptance; only authentic outcome evidence can.
    const deliveredOnly = buildTranscriptDeliveryRecord({
      request_id: REQUEST,
      purpose_code: 'scholarship',
      recipient_id: 'univ-b',
      delivered_at: '2026-11-12T08:00:00.000Z',
    });
    expect(deliveredOnly).toMatchObject({
      claim: 'delivery_only',
      delivery: { status: 'delivered' },
      outcome: { status: 'not_evidenced' },
    });
    const evidenced = buildTranscriptDeliveryRecord({
      request_id: REQUEST,
      purpose_code: 'scholarship',
      recipient_id: 'univ-b',
      delivered_at: '2026-11-12T08:00:00.000Z',
      outcome: {
        evidence_id: 'callback-1',
        source: 'verified_callback',
        observed_at: '2026-11-13T08:00:00.000Z',
      },
    });
    expect(evidenced.claim).toBe('delivery_only');
    expect(evidenced.outcome).toEqual({
      status: 'evidenced',
      evidence_id: 'callback-1',
      observed_at: '2026-11-13T08:00:00.000Z',
    });
    // A withdrawn grant refuses further delivery; the denial names no recipient.
    await env.disclosures.recordGrant(
      TENANT,
      REGISTRAR,
      grant('scholarship', 'univ-b', 'withdrawn'),
    );
    const refused = await env.delivery
      .recordDelivery(
        REQUEST,
        TENANT,
        REGISTRAR,
        deliver('scholarship', 'univ-b'),
      )
      .catch((error: unknown) => error);
    expect(refused).toBeInstanceOf(ForbiddenException);
    expect(
      JSON.stringify((refused as ForbiddenException).getResponse()),
    ).not.toContain('univ-b');
  });
});
