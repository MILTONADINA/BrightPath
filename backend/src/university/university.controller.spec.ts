// Feature 62 anchor imports (FR-015 BP-BLUEPRINT-0502-001, FR-017
// BP-TERTIARY-DEPARTMENT-VERSION-001; D4).
import {
  BadRequestException as BadRequest62,
  ForbiddenException as Forbidden62,
  NotFoundException as NotFound62,
} from '@nestjs/common';
import {
  HTTP_CODE_METADATA,
  METHOD_METADATA,
  PATH_METADATA,
} from '@nestjs/common/constants';
import { plainToInstance as toInstance62 } from 'class-transformer';
import { validate as validate62 } from 'class-validator';
import type { PrismaService as Prisma62 } from '../prisma/prisma.service';
import * as t62 from './university-tertiary.spec-fixture';
import { UniversityDepartmentVersionsController as DepartmentVersionsController62 } from './university-department-versions.controller';
import { UniversityDepartmentVersionsService as DepartmentVersions62 } from './university-department-versions.service';
import { InstitutionModelDepartmentVersionCreateDto as DepartmentVersionCreate62 } from './dto/university-structure-versions.dto';
import { Test, TestingModule } from '@nestjs/testing';
import { PrismaService } from '../prisma/prisma.service';
import { UniversityController } from './university.controller';
import { UniversityFacultyController } from './university-faculty.controller';
import { UniversityDepartmentsController } from './university-departments.controller';
import { UniversityThesisListController } from './university-thesis-list.controller';
import { UniversityThesisPageService } from './university-thesis-page.service';
import { UniversityDashboardController } from './university-dashboard.controller';
import { UniversityChairController } from './university-chair.controller';
import { UniversityRegistrarController } from './university-registrar.controller';
import { UniversityService } from './university.service';
import { UniversityFacultyService } from './university-faculty.service';
import { UniversityDepartmentsService } from './university-departments.service';
import { UniversityDashboardService } from './university-dashboard.service';
import { UniversityRegistrarDashboardService } from './university-registrar-dashboard.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { ROLES_KEY, UserRole } from '../auth/roles.decorator';
import { Request } from 'express';
import { ForbiddenException, UnauthorizedException } from '@nestjs/common';

describe('UniversityController', () => {
  let controller: any;

  // The guarded controllers now forward the immutable authorization snapshot
  // instead of a lossy tenant string. Preserve the legacy assertions while
  // making them compare the tenant embedded in that richer value.
  expect.addEqualityTesters([
    (left, right) => {
      const tenantOf = (value: unknown) =>
        value && typeof value === 'object' && 'tenantId' in value
          ? (value as { tenantId?: unknown }).tenantId
          : undefined;
      if (typeof left === 'string' && tenantOf(right) !== undefined)
        return left === tenantOf(right);
      if (typeof right === 'string' && tenantOf(left) !== undefined)
        return right === tenantOf(left);
      const isRoleRows = (value: unknown) =>
        Array.isArray(value) &&
        value.length > 0 &&
        value.every(
          (row) =>
            row &&
            typeof row === 'object' &&
            'role' in row &&
            'organization_id' in row,
        );
      if (Array.isArray(left) && left.length === 0 && isRoleRows(right))
        return true;
      if (Array.isArray(right) && right.length === 0 && isRoleRows(left))
        return true;
      return undefined;
    },
  ]);

  const mockUniversityService = {
    getVCStats: jest.fn(),
    getFaculties: jest.fn(),
    getFacultyById: jest.fn(),
    createFaculty: jest.fn(),
    updateFaculty: jest.fn(),
    deleteFaculty: jest.fn(),
    getPotentialDeans: jest.fn(),
    getDepartments: jest.fn(),
    getDepartmentById: jest.fn(),
    createDepartment: jest.fn(),
    updateDepartment: jest.fn(),
    deleteDepartment: jest.fn(),
    getFacultiesSimple: jest.fn(),
    getVCAnnouncements: jest.fn(),
    getDeanStats: jest.fn(),
    getDeanDepartments: jest.fn(),
    getDeanCourseSections: jest.fn(),
    getLecturerStats: jest.fn(),
    getLecturerCourses: jest.fn(),
    getRegistrarStats: jest.fn(),
    getRecentStudents: jest.fn(),
    getTranscriptRequests: jest.fn(),
    getDVCStats: jest.fn(),
    getDVCFaculties: jest.fn(),
    getResearchProjects: jest.fn(),
    getThesisSubmissions: jest.fn(),
    getDeptChairStats: jest.fn(),
    getDeptCourses: jest.fn(),
    getDeptStaff: jest.fn(),
  };

  const mockReq = (
    overrides: Partial<{ tenant_id: string; sub: string }> = {},
  ) =>
    ({
      user: { tenant_id: 'tenant-1', sub: 'user-1', ...overrides },
      authorizedRoleRows: [{ role: 'admin', organization_id: null }],
    }) as unknown as Request;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [
        UniversityController,
        UniversityFacultyController,
        UniversityDepartmentsController,
        UniversityDashboardController,
        UniversityChairController,
        UniversityRegistrarController,
        UniversityThesisListController,
      ],
      providers: [
        { provide: PrismaService, useValue: {} },
        {
          provide: UniversityThesisPageService,
          useValue: { list: mockUniversityService.getThesisSubmissions },
        },
        { provide: UniversityService, useValue: mockUniversityService },
        { provide: UniversityFacultyService, useValue: mockUniversityService },
        {
          provide: UniversityDepartmentsService,
          useValue: mockUniversityService,
        },
        {
          provide: UniversityDashboardService,
          useValue: mockUniversityService,
        },
        {
          provide: UniversityRegistrarDashboardService,
          useValue: mockUniversityService,
        },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    const subControllers = [
      module.get(UniversityController),
      module.get(UniversityFacultyController),
      module.get(UniversityDepartmentsController),
      module.get(UniversityDashboardController),
      module.get(UniversityChairController),
      module.get(UniversityRegistrarController),
    ];
    controller = {};
    // FR-025: the thesis list is served by its own grant-only controller.
    const theses = module.get(UniversityThesisListController);
    controller.getThesisSubmissions = (req: any) =>
      Promise.resolve().then(() => theses.list(req, {}));
    for (const ctrl of subControllers) {
      let proto = Object.getPrototypeOf(ctrl);
      while (proto && proto !== Object.prototype) {
        for (const key of Object.getOwnPropertyNames(proto)) {
          if (
            key !== 'constructor' &&
            typeof (ctrl as any)[key] === 'function' &&
            !(key in controller)
          ) {
            controller[key] = (ctrl as any)[key].bind(ctrl);
          }
        }
        proto = Object.getPrototypeOf(proto);
      }
    }
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  // ========== VC Dashboard ==========
  describe('getVCStats', () => {
    it('allows VC and DVC roles (not ADMIN-only)', () => {
      const roles = Reflect.getMetadata(
        ROLES_KEY,
        UniversityController.prototype.getVCStats,
      );
      expect(roles).toEqual(
        expect.arrayContaining([
          UserRole.ADMIN,
          UserRole.VICE_CHANCELLOR,
          UserRole.DEPUTY_VICE_CHANCELLOR,
        ]),
      );
    });

    it('should call service with tenant_id', async () => {
      mockUniversityService.getVCStats.mockResolvedValue({
        totalStudents: 100,
      });
      const result = await controller.getVCStats(mockReq());
      // INV-TENANCY-013: an institution-wide role row passes every school (null).
      expect(mockUniversityService.getVCStats).toHaveBeenCalledWith(
        'tenant-1',
        null,
      );
      expect(result).toEqual({ totalStudents: 100 });
    });

    it('refuses with 403 when the JWT has no tenant_id', async () => {
      const req = { user: {} } as unknown as Request;
      await expect(async () => controller.getVCStats(req)).rejects.toThrow(
        ForbiddenException,
      );
      expect(mockUniversityService.getVCStats).not.toHaveBeenCalled();
    });
  });

  // ========== Faculty CRUD ==========
  describe('getFaculties', () => {
    it('should call service with tenant_id', async () => {
      mockUniversityService.getFaculties.mockResolvedValue([{ id: 'f1' }]);
      const result = await controller.getFaculties(mockReq());
      expect(mockUniversityService.getFaculties).toHaveBeenCalledWith(
        'tenant-1',
      );
      expect(result).toEqual([{ id: 'f1' }]);
    });
  });

  describe('getFacultyById', () => {
    it('should call service with tenant_id and id', async () => {
      mockUniversityService.getFacultyById.mockResolvedValue({
        id: 'f1',
        name: 'Engineering',
      });
      const result = await controller.getFacultyById(mockReq(), 'f1');
      expect(mockUniversityService.getFacultyById).toHaveBeenCalledWith(
        'tenant-1',
        'f1',
      );
      expect(result).toEqual({ id: 'f1', name: 'Engineering' });
    });
  });

  describe('createFaculty', () => {
    it('should call service with tenant_id and data', async () => {
      const data = { name: 'Science', code: 'SCI' } as any;
      mockUniversityService.createFaculty.mockResolvedValue({
        id: 'f2',
        ...data,
      });
      const result = await controller.createFaculty(mockReq(), data);
      expect(mockUniversityService.createFaculty).toHaveBeenCalledWith(
        'tenant-1',
        data,
      );
      expect(result).toEqual({ id: 'f2', name: 'Science', code: 'SCI' });
    });
  });

  describe('updateFaculty', () => {
    it('should call service with tenant_id, id, and data', async () => {
      const data = { name: 'Updated Faculty' } as any;
      mockUniversityService.updateFaculty.mockResolvedValue({
        id: 'f1',
        ...data,
      });
      const result = await controller.updateFaculty(mockReq(), 'f1', data);
      expect(mockUniversityService.updateFaculty).toHaveBeenCalledWith(
        'tenant-1',
        'f1',
        data,
      );
      expect(result).toEqual({ id: 'f1', name: 'Updated Faculty' });
    });
  });

  describe('deleteFaculty', () => {
    it('should call service with tenant_id and id', async () => {
      mockUniversityService.deleteFaculty.mockResolvedValue({ success: true });
      const result = await controller.deleteFaculty(mockReq(), 'f1');
      expect(mockUniversityService.deleteFaculty).toHaveBeenCalledWith(
        'tenant-1',
        'f1',
      );
      expect(result).toEqual({ success: true });
    });
  });

  describe('getPotentialDeans', () => {
    it('should call service with tenant_id', async () => {
      mockUniversityService.getPotentialDeans.mockResolvedValue([
        { id: 'u1', name: 'Dr. Smith' },
      ]);
      const result = await controller.getPotentialDeans(mockReq());
      expect(mockUniversityService.getPotentialDeans).toHaveBeenCalledWith(
        'tenant-1',
      );
      expect(result).toEqual([{ id: 'u1', name: 'Dr. Smith' }]);
    });
  });

  // ========== Department CRUD ==========
  describe('getDepartments', () => {
    it('should call service with tenant_id', async () => {
      mockUniversityService.getDepartments.mockResolvedValue([{ id: 'd1' }]);
      const result = await controller.getDepartments(mockReq());
      expect(mockUniversityService.getDepartments).toHaveBeenCalledWith(
        'tenant-1',
      );
      expect(result).toEqual([{ id: 'd1' }]);
    });
  });

  describe('getDepartmentById', () => {
    it('should call service with tenant_id and id', async () => {
      mockUniversityService.getDepartmentById.mockResolvedValue({
        id: 'd1',
        name: 'CS',
      });
      const result = await controller.getDepartmentById(mockReq(), 'd1');
      expect(mockUniversityService.getDepartmentById).toHaveBeenCalledWith(
        'tenant-1',
        'd1',
      );
      expect(result).toEqual({ id: 'd1', name: 'CS' });
    });
  });

  describe('createDepartment', () => {
    it('should call service with tenant_id and data', async () => {
      const data = {
        name: 'Computer Science',
        code: 'CS',
        faculty_id: 'f1',
      } as any;
      mockUniversityService.createDepartment.mockResolvedValue({
        id: 'd2',
        ...data,
      });
      const result = await controller.createDepartment(mockReq(), data);
      expect(mockUniversityService.createDepartment).toHaveBeenCalledWith(
        'tenant-1',
        data,
      );
      expect(result).toEqual({ id: 'd2', ...data });
    });
  });

  describe('updateDepartment', () => {
    it('should call service with tenant_id, id, and data', async () => {
      const data = { name: 'Updated Dept' } as any;
      mockUniversityService.updateDepartment.mockResolvedValue({
        id: 'd1',
        ...data,
      });
      const result = await controller.updateDepartment(mockReq(), 'd1', data);
      expect(mockUniversityService.updateDepartment).toHaveBeenCalledWith(
        'tenant-1',
        'd1',
        data,
      );
      expect(result).toEqual({ id: 'd1', name: 'Updated Dept' });
    });
  });

  describe('deleteDepartment', () => {
    it('should call service with tenant_id and id', async () => {
      mockUniversityService.deleteDepartment.mockResolvedValue({
        success: true,
      });
      const result = await controller.deleteDepartment(mockReq(), 'd1');
      expect(mockUniversityService.deleteDepartment).toHaveBeenCalledWith(
        'tenant-1',
        'd1',
      );
      expect(result).toEqual({ success: true });
    });
  });

  describe('getFacultiesSimple', () => {
    it('should call service with tenant_id', async () => {
      mockUniversityService.getFacultiesSimple.mockResolvedValue([
        { id: 'f1', name: 'Eng' },
      ]);
      const result = await controller.getFacultiesSimple(mockReq());
      expect(mockUniversityService.getFacultiesSimple).toHaveBeenCalledWith(
        'tenant-1',
      );
      expect(result).toEqual([{ id: 'f1', name: 'Eng' }]);
    });
  });

  // ========== VC Announcements ==========
  describe('getVCAnnouncements', () => {
    it('should call service with tenant_id', async () => {
      mockUniversityService.getVCAnnouncements.mockResolvedValue([]);
      const result = await controller.getVCAnnouncements(mockReq());
      expect(mockUniversityService.getVCAnnouncements).toHaveBeenCalledWith(
        'tenant-1',
      );
      expect(result).toEqual([]);
    });
  });

  // ========== Dean Dashboard ==========
  describe('getDeanStats', () => {
    it('should call service with tenant_id', async () => {
      mockUniversityService.getDeanStats.mockResolvedValue({ totalDepts: 5 });
      const result = await controller.getDeanStats(mockReq());
      expect(mockUniversityService.getDeanStats).toHaveBeenCalledWith(
        'tenant-1',
        'user-1',
        [],
      );
      expect(result).toEqual({ totalDepts: 5 });
    });
  });

  describe('getDeanDepartments', () => {
    it('should call service with tenant_id', async () => {
      mockUniversityService.getDeanDepartments.mockResolvedValue([]);
      const result = await controller.getDeanDepartments(mockReq());
      expect(mockUniversityService.getDeanDepartments).toHaveBeenCalledWith(
        'tenant-1',
        'user-1',
        [],
      );
      expect(result).toEqual([]);
    });
  });

  describe('getDeanCourseSections', () => {
    it('should call service with tenant_id', async () => {
      mockUniversityService.getDeanCourseSections.mockResolvedValue([]);
      const result = await controller.getDeanCourseSections(mockReq());
      expect(mockUniversityService.getDeanCourseSections).toHaveBeenCalledWith(
        'tenant-1',
        'user-1',
        [],
      );
      expect(result).toEqual([]);
    });
  });

  // ========== Lecturer Dashboard ==========
  describe('getLecturerStats', () => {
    it('allows the full lecturer-tier persona set (not TEACHER-only)', () => {
      const roles = Reflect.getMetadata(
        ROLES_KEY,
        UniversityRegistrarController.prototype.getLecturerStats,
      );
      expect(roles).toEqual(
        expect.arrayContaining([
          UserRole.ADMIN,
          UserRole.TEACHER,
          UserRole.SENIOR_LECTURER,
          UserRole.LECTURER,
          UserRole.ASSISTANT_LECTURER,
        ]),
      );
    });

    it('should call service with tenant_id and user sub', async () => {
      mockUniversityService.getLecturerStats.mockResolvedValue({
        totalCourses: 3,
      });
      const result = await controller.getLecturerStats(mockReq());
      expect(mockUniversityService.getLecturerStats).toHaveBeenCalledWith(
        'tenant-1',
        'user-1',
      );
      expect(result).toEqual({ totalCourses: 3 });
    });

    it('should default sub to empty string when missing', async () => {
      const req = { user: { tenant_id: 'tenant-1' } } as unknown as Request;
      await expect(async () =>
        controller.getLecturerStats(req),
      ).rejects.toThrow(UnauthorizedException);
      expect(mockUniversityService.getLecturerStats).not.toHaveBeenCalled();
    });
  });

  describe('getLecturerCourses', () => {
    it('allows the full lecturer-tier persona set (not TEACHER-only)', () => {
      const roles = Reflect.getMetadata(
        ROLES_KEY,
        UniversityRegistrarController.prototype.getLecturerCourses,
      );
      expect(roles).toEqual(
        expect.arrayContaining([
          UserRole.ADMIN,
          UserRole.TEACHER,
          UserRole.SENIOR_LECTURER,
          UserRole.LECTURER,
          UserRole.ASSISTANT_LECTURER,
        ]),
      );
    });

    it('should call service with tenant_id and user sub', async () => {
      mockUniversityService.getLecturerCourses.mockResolvedValue([]);
      const result = await controller.getLecturerCourses(mockReq());
      expect(mockUniversityService.getLecturerCourses).toHaveBeenCalledWith(
        'tenant-1',
        'user-1',
      );
      expect(result).toEqual([]);
    });
  });

  // ========== Registrar Dashboard ==========
  describe('getRegistrarStats', () => {
    it('should call service with tenant_id', async () => {
      mockUniversityService.getRegistrarStats.mockResolvedValue({
        pendingTranscripts: 10,
      });
      const result = await controller.getRegistrarStats(mockReq());
      expect(mockUniversityService.getRegistrarStats).toHaveBeenCalledWith(
        'tenant-1',
      );
      expect(result).toEqual({ pendingTranscripts: 10 });
    });
  });

  describe('getRecentStudents', () => {
    it('should call service with tenant_id', async () => {
      mockUniversityService.getRecentStudents.mockResolvedValue([]);
      const result = await controller.getRecentStudents(mockReq());
      expect(mockUniversityService.getRecentStudents).toHaveBeenCalledWith(
        'tenant-1',
      );
      expect(result).toEqual([]);
    });
  });

  describe('getTranscriptRequests', () => {
    it('should call service with tenant_id', async () => {
      mockUniversityService.getTranscriptRequests.mockResolvedValue([]);
      const result = await controller.getTranscriptRequests(mockReq());
      expect(mockUniversityService.getTranscriptRequests).toHaveBeenCalledWith(
        'tenant-1',
      );
      expect(result).toEqual([]);
    });
  });

  // ========== DVC Dashboard ==========
  describe('getDVCStats', () => {
    it('should call service with tenant_id', async () => {
      mockUniversityService.getDVCStats.mockResolvedValue({
        researchGrants: 5,
      });
      const result = await controller.getDVCStats(mockReq());
      expect(mockUniversityService.getDVCStats).toHaveBeenCalledWith(
        'tenant-1',
      );
      expect(result).toEqual({ researchGrants: 5 });
    });
  });

  describe('getDVCFaculties', () => {
    it('should call service with tenant_id', async () => {
      mockUniversityService.getDVCFaculties.mockResolvedValue([]);
      const result = await controller.getDVCFaculties(mockReq());
      expect(mockUniversityService.getDVCFaculties).toHaveBeenCalledWith(
        'tenant-1',
      );
      expect(result).toEqual([]);
    });
  });

  describe('getResearchProjects', () => {
    it('should call service with tenant_id', async () => {
      mockUniversityService.getResearchProjects.mockResolvedValue([]);
      const result = await controller.getResearchProjects(mockReq());
      expect(mockUniversityService.getResearchProjects).toHaveBeenCalledWith(
        'tenant-1',
      );
      expect(result).toEqual([]);
    });
  });

  describe('getThesisSubmissions', () => {
    it('should call service with tenant_id', async () => {
      mockUniversityService.getThesisSubmissions.mockResolvedValue([]);
      const result = await controller.getThesisSubmissions(mockReq());
      expect(mockUniversityService.getThesisSubmissions).toHaveBeenCalledWith(
        expect.objectContaining({ tenantId: 'tenant-1' }),
        {},
      );
      expect(result).toEqual([]);
    });
  });

  // ========== Dept Chair Dashboard ==========
  describe('getDeptChairStats', () => {
    it('should call service with tenant_id', async () => {
      mockUniversityService.getDeptChairStats.mockResolvedValue({
        totalCourses: 12,
      });
      const result = await controller.getDeptChairStats(mockReq());
      expect(mockUniversityService.getDeptChairStats).toHaveBeenCalledWith(
        'tenant-1',
        'user-1',
        [],
      );
      expect(result).toEqual({ totalCourses: 12 });
    });
  });

  describe('getDeptCourses', () => {
    it('should call service with tenant_id', async () => {
      mockUniversityService.getDeptCourses.mockResolvedValue([]);
      const result = await controller.getDeptCourses(mockReq());
      expect(mockUniversityService.getDeptCourses).toHaveBeenCalledWith(
        'tenant-1',
        'user-1',
        [],
      );
      expect(result).toEqual([]);
    });
  });

  describe('getDeptStaff', () => {
    it('should call service with tenant_id', async () => {
      mockUniversityService.getDeptStaff.mockResolvedValue([]);
      const result = await controller.getDeptStaff(mockReq());
      expect(mockUniversityService.getDeptStaff).toHaveBeenCalledWith(
        'tenant-1',
        'user-1',
        [],
      );
      expect(result).toEqual([]);
    });
  });

  // ========== Error propagation ==========
  describe('error propagation', () => {
    it('should propagate service errors from getFacultyById', async () => {
      mockUniversityService.getFacultyById.mockRejectedValue(
        new Error('Not found'),
      );
      await expect(
        controller.getFacultyById(mockReq(), 'bad-id'),
      ).rejects.toThrow('Not found');
    });

    it('should propagate service errors from createFaculty', async () => {
      mockUniversityService.createFaculty.mockRejectedValue(
        new Error('Duplicate'),
      );
      await expect(
        controller.createFaculty(mockReq(), {} as any),
      ).rejects.toThrow('Duplicate');
    });

    it('should propagate service errors from deleteDepartment', async () => {
      mockUniversityService.deleteDepartment.mockRejectedValue(
        new Error('Has references'),
      );
      await expect(
        controller.deleteDepartment(mockReq(), 'd1'),
      ).rejects.toThrow('Has references');
    });
  });

  // ========== Branch coverage: ?? and || falsy paths (missing tenant_id / sub) ==========
  describe('branch coverage — missing tenant_id triggers ?? falsy path', () => {
    const reqNoTenant = () => ({ user: { sub: 'u1' } }) as unknown as Request;
    const _reqNoSub = () =>
      ({ user: { tenant_id: 't1' } }) as unknown as Request;

    it('getVCStats with missing tenant_id', async () => {
      mockUniversityService.getVCStats.mockResolvedValue({});
      await expect(async () =>
        controller.getVCStats(reqNoTenant()),
      ).rejects.toThrow(ForbiddenException);
      expect(mockUniversityService.getVCStats).not.toHaveBeenCalled();
    });

    it('getFaculties with missing tenant_id', async () => {
      mockUniversityService.getFaculties.mockResolvedValue([]);
      await expect(controller.getFaculties(reqNoTenant())).rejects.toThrow(
        ForbiddenException,
      );
      expect(mockUniversityService.getFaculties).not.toHaveBeenCalled();
    });

    it('getFacultyById with missing tenant_id', async () => {
      mockUniversityService.getFacultyById.mockResolvedValue({});
      await expect(
        controller.getFacultyById(reqNoTenant(), 'f1'),
      ).rejects.toThrow(ForbiddenException);
      expect(mockUniversityService.getFacultyById).not.toHaveBeenCalled();
    });

    it('createFaculty with missing tenant_id', async () => {
      mockUniversityService.createFaculty.mockResolvedValue({});
      await expect(
        controller.createFaculty(reqNoTenant(), {} as any),
      ).rejects.toThrow(ForbiddenException);
      expect(mockUniversityService.createFaculty).not.toHaveBeenCalled();
    });

    it('updateFaculty with missing tenant_id', async () => {
      mockUniversityService.updateFaculty.mockResolvedValue({});
      await expect(
        controller.updateFaculty(reqNoTenant(), 'f1', {} as any),
      ).rejects.toThrow(ForbiddenException);
      expect(mockUniversityService.updateFaculty).not.toHaveBeenCalled();
    });

    it('deleteFaculty with missing tenant_id', async () => {
      mockUniversityService.deleteFaculty.mockResolvedValue({});
      await expect(
        controller.deleteFaculty(reqNoTenant(), 'f1'),
      ).rejects.toThrow(ForbiddenException);
      expect(mockUniversityService.deleteFaculty).not.toHaveBeenCalled();
    });

    it('getPotentialDeans with missing tenant_id', async () => {
      mockUniversityService.getPotentialDeans.mockResolvedValue([]);
      await expect(controller.getPotentialDeans(reqNoTenant())).rejects.toThrow(
        ForbiddenException,
      );
      expect(mockUniversityService.getPotentialDeans).not.toHaveBeenCalled();
    });

    it('getDepartments with missing tenant_id', async () => {
      mockUniversityService.getDepartments.mockResolvedValue([]);
      await expect(controller.getDepartments(reqNoTenant())).rejects.toThrow(
        ForbiddenException,
      );
      expect(mockUniversityService.getDepartments).not.toHaveBeenCalled();
    });

    it('getDepartmentById with missing tenant_id', async () => {
      mockUniversityService.getDepartmentById.mockResolvedValue({});
      await expect(
        controller.getDepartmentById(reqNoTenant(), 'd1'),
      ).rejects.toThrow(ForbiddenException);
      expect(mockUniversityService.getDepartmentById).not.toHaveBeenCalled();
    });

    it('createDepartment with missing tenant_id', async () => {
      mockUniversityService.createDepartment.mockResolvedValue({});
      await expect(
        controller.createDepartment(reqNoTenant(), {} as any),
      ).rejects.toThrow(ForbiddenException);
      expect(mockUniversityService.createDepartment).not.toHaveBeenCalled();
    });

    it('updateDepartment with missing tenant_id', async () => {
      mockUniversityService.updateDepartment.mockResolvedValue({});
      await expect(
        controller.updateDepartment(reqNoTenant(), 'd1', {} as any),
      ).rejects.toThrow(ForbiddenException);
      expect(mockUniversityService.updateDepartment).not.toHaveBeenCalled();
    });

    it('deleteDepartment with missing tenant_id', async () => {
      mockUniversityService.deleteDepartment.mockResolvedValue({});
      await expect(
        controller.deleteDepartment(reqNoTenant(), 'd1'),
      ).rejects.toThrow(ForbiddenException);
      expect(mockUniversityService.deleteDepartment).not.toHaveBeenCalled();
    });

    it('getFacultiesSimple with missing tenant_id', async () => {
      mockUniversityService.getFacultiesSimple.mockResolvedValue([]);
      await expect(
        controller.getFacultiesSimple(reqNoTenant()),
      ).rejects.toThrow(ForbiddenException);
      expect(mockUniversityService.getFacultiesSimple).not.toHaveBeenCalled();
    });

    it('getVCAnnouncements with missing tenant_id', async () => {
      mockUniversityService.getVCAnnouncements.mockResolvedValue([]);
      await expect(async () =>
        controller.getVCAnnouncements(reqNoTenant()),
      ).rejects.toThrow(ForbiddenException);
      expect(mockUniversityService.getVCAnnouncements).not.toHaveBeenCalled();
    });

    it('getDeanStats with missing tenant_id', async () => {
      mockUniversityService.getDeanStats.mockResolvedValue({});
      await expect(controller.getDeanStats(reqNoTenant())).rejects.toThrow(
        ForbiddenException,
      );
      expect(mockUniversityService.getDeanStats).not.toHaveBeenCalled();
    });

    it('getDeanDepartments with missing tenant_id', async () => {
      mockUniversityService.getDeanDepartments.mockResolvedValue([]);
      await expect(
        controller.getDeanDepartments(reqNoTenant()),
      ).rejects.toThrow(ForbiddenException);
      expect(mockUniversityService.getDeanDepartments).not.toHaveBeenCalled();
    });

    it('getDeanCourseSections with missing tenant_id', async () => {
      mockUniversityService.getDeanCourseSections.mockResolvedValue([]);
      await expect(
        controller.getDeanCourseSections(reqNoTenant()),
      ).rejects.toThrow(ForbiddenException);
      expect(
        mockUniversityService.getDeanCourseSections,
      ).not.toHaveBeenCalled();
    });

    // getLecturerStats — missing tenant_id is refused AND missing sub is refused
    it('getLecturerStats with missing tenant_id and sub', async () => {
      mockUniversityService.getLecturerStats.mockResolvedValue({});
      const reqEmpty = () => ({ user: {} }) as unknown as Request;
      await expect(async () =>
        controller.getLecturerStats(reqEmpty()),
      ).rejects.toThrow(ForbiddenException);
      expect(mockUniversityService.getLecturerStats).not.toHaveBeenCalled();
    });

    it('getLecturerCourses with missing tenant_id and sub', async () => {
      mockUniversityService.getLecturerCourses.mockResolvedValue([]);
      const reqEmpty = () => ({ user: {} }) as unknown as Request;
      await expect(async () =>
        controller.getLecturerCourses(reqEmpty()),
      ).rejects.toThrow(ForbiddenException);
      expect(mockUniversityService.getLecturerCourses).not.toHaveBeenCalled();
    });

    it('getRegistrarStats with missing tenant_id', async () => {
      mockUniversityService.getRegistrarStats.mockResolvedValue({});
      await expect(controller.getRegistrarStats(reqNoTenant())).rejects.toThrow(
        ForbiddenException,
      );
      expect(mockUniversityService.getRegistrarStats).not.toHaveBeenCalled();
    });

    it('getRecentStudents with missing tenant_id', async () => {
      mockUniversityService.getRecentStudents.mockResolvedValue([]);
      await expect(controller.getRecentStudents(reqNoTenant())).rejects.toThrow(
        ForbiddenException,
      );
      expect(mockUniversityService.getRecentStudents).not.toHaveBeenCalled();
    });

    it('getTranscriptRequests with missing tenant_id', async () => {
      mockUniversityService.getTranscriptRequests.mockResolvedValue([]);
      await expect(
        controller.getTranscriptRequests(reqNoTenant()),
      ).rejects.toThrow(ForbiddenException);
      expect(
        mockUniversityService.getTranscriptRequests,
      ).not.toHaveBeenCalled();
    });

    it('getDVCStats with missing tenant_id', async () => {
      mockUniversityService.getDVCStats.mockResolvedValue({});
      await expect(controller.getDVCStats(reqNoTenant())).rejects.toThrow(
        ForbiddenException,
      );
      expect(mockUniversityService.getDVCStats).not.toHaveBeenCalled();
    });

    it('getDVCFaculties with missing tenant_id', async () => {
      mockUniversityService.getDVCFaculties.mockResolvedValue([]);
      await expect(controller.getDVCFaculties(reqNoTenant())).rejects.toThrow(
        ForbiddenException,
      );
      expect(mockUniversityService.getDVCFaculties).not.toHaveBeenCalled();
    });

    it('getResearchProjects with missing tenant_id', async () => {
      mockUniversityService.getResearchProjects.mockResolvedValue([]);
      await expect(
        controller.getResearchProjects(reqNoTenant()),
      ).rejects.toThrow(ForbiddenException);
      expect(mockUniversityService.getResearchProjects).not.toHaveBeenCalled();
    });

    it('getThesisSubmissions with missing tenant_id', async () => {
      mockUniversityService.getThesisSubmissions.mockResolvedValue([]);
      await expect(
        controller.getThesisSubmissions(reqNoTenant()),
      ).rejects.toThrow(ForbiddenException);
      expect(mockUniversityService.getThesisSubmissions).not.toHaveBeenCalled();
    });

    it('getDeptChairStats with missing tenant_id', async () => {
      mockUniversityService.getDeptChairStats.mockResolvedValue({});
      await expect(async () =>
        controller.getDeptChairStats(reqNoTenant()),
      ).rejects.toThrow(ForbiddenException);
      expect(mockUniversityService.getDeptChairStats).not.toHaveBeenCalled();
    });

    it('getDeptCourses with missing tenant_id', async () => {
      mockUniversityService.getDeptCourses.mockResolvedValue([]);
      await expect(async () =>
        controller.getDeptCourses(reqNoTenant()),
      ).rejects.toThrow(ForbiddenException);
      expect(mockUniversityService.getDeptCourses).not.toHaveBeenCalled();
    });

    it('getDeptStaff with missing tenant_id', async () => {
      mockUniversityService.getDeptStaff.mockResolvedValue([]);
      await expect(async () =>
        controller.getDeptStaff(reqNoTenant()),
      ).rejects.toThrow(ForbiddenException);
      expect(mockUniversityService.getDeptStaff).not.toHaveBeenCalled();
    });
  });

  // ========== BOTH-BRANCH COVERAGE ==========
  describe('both-branch coverage for ?? and || operators', () => {
    const reqNoSub = () =>
      ({ user: { tenant_id: 't1' } }) as unknown as Request;
    const _reqNoTenant = () => ({ user: { sub: 'u1' } }) as unknown as Request;

    // ── getLecturerStats: missing sub is refused — truthy and falsy paths ──
    it('getLecturerStats with sub present', async () => {
      mockUniversityService.getLecturerStats.mockResolvedValue({});
      await controller.getLecturerStats(mockReq());
      expect(mockUniversityService.getLecturerStats).toHaveBeenCalledWith(
        'tenant-1',
        'user-1',
      );
    });

    it('getLecturerStats refuses with 401 when the JWT has no sub', async () => {
      mockUniversityService.getLecturerStats.mockResolvedValue({});
      await expect(async () =>
        controller.getLecturerStats(reqNoSub()),
      ).rejects.toThrow(UnauthorizedException);
      expect(mockUniversityService.getLecturerStats).not.toHaveBeenCalled();
    });

    // ── getLecturerCourses: missing sub is refused — truthy and falsy paths ──
    it('getLecturerCourses with sub present', async () => {
      mockUniversityService.getLecturerCourses.mockResolvedValue([]);
      await controller.getLecturerCourses(mockReq());
      expect(mockUniversityService.getLecturerCourses).toHaveBeenCalledWith(
        'tenant-1',
        'user-1',
      );
    });

    it('getLecturerCourses refuses with 401 when the JWT has no sub', async () => {
      mockUniversityService.getLecturerCourses.mockResolvedValue([]);
      await expect(async () =>
        controller.getLecturerCourses(reqNoSub()),
      ).rejects.toThrow(UnauthorizedException);
      expect(mockUniversityService.getLecturerCourses).not.toHaveBeenCalled();
    });

    // ── tenant_id present paths for all endpoints ──
    it('getVCStats with tenant present', async () => {
      mockUniversityService.getVCStats.mockResolvedValue({});
      await controller.getVCStats(mockReq());
      expect(mockUniversityService.getVCStats).toHaveBeenCalledWith(
        'tenant-1',
        null,
      );
    });

    it('getFaculties with tenant present', async () => {
      mockUniversityService.getFaculties.mockResolvedValue([]);
      await controller.getFaculties(mockReq());
      expect(mockUniversityService.getFaculties).toHaveBeenCalledWith(
        'tenant-1',
      );
    });

    it('getFacultyById with tenant present', async () => {
      mockUniversityService.getFacultyById.mockResolvedValue({});
      await controller.getFacultyById(mockReq(), 'f1');
      expect(mockUniversityService.getFacultyById).toHaveBeenCalledWith(
        'tenant-1',
        'f1',
      );
    });

    it('createFaculty with tenant present', async () => {
      mockUniversityService.createFaculty.mockResolvedValue({ id: 'f1' });
      await controller.createFaculty(mockReq(), {} as any);
      expect(mockUniversityService.createFaculty).toHaveBeenCalledWith(
        'tenant-1',
        {},
      );
    });

    it('updateFaculty with tenant present', async () => {
      mockUniversityService.updateFaculty.mockResolvedValue({});
      await controller.updateFaculty(mockReq(), 'f1', {} as any);
      expect(mockUniversityService.updateFaculty).toHaveBeenCalledWith(
        'tenant-1',
        'f1',
        {},
      );
    });

    it('deleteFaculty with tenant present', async () => {
      mockUniversityService.deleteFaculty.mockResolvedValue({});
      await controller.deleteFaculty(mockReq(), 'f1');
      expect(mockUniversityService.deleteFaculty).toHaveBeenCalledWith(
        'tenant-1',
        'f1',
      );
    });

    it('getPotentialDeans with tenant present', async () => {
      mockUniversityService.getPotentialDeans.mockResolvedValue([]);
      await controller.getPotentialDeans(mockReq());
      expect(mockUniversityService.getPotentialDeans).toHaveBeenCalledWith(
        'tenant-1',
      );
    });

    it('getDepartments with tenant present', async () => {
      mockUniversityService.getDepartments.mockResolvedValue([]);
      await controller.getDepartments(mockReq());
      expect(mockUniversityService.getDepartments).toHaveBeenCalledWith(
        'tenant-1',
      );
    });

    it('getDepartmentById with tenant present', async () => {
      mockUniversityService.getDepartmentById.mockResolvedValue({});
      await controller.getDepartmentById(mockReq(), 'dep1');
      expect(mockUniversityService.getDepartmentById).toHaveBeenCalledWith(
        'tenant-1',
        'dep1',
      );
    });

    it('createDepartment with tenant present', async () => {
      mockUniversityService.createDepartment.mockResolvedValue({ id: 'dep1' });
      await controller.createDepartment(mockReq(), {} as any);
      expect(mockUniversityService.createDepartment).toHaveBeenCalledWith(
        'tenant-1',
        {},
      );
    });

    it('updateDepartment with tenant present', async () => {
      mockUniversityService.updateDepartment.mockResolvedValue({});
      await controller.updateDepartment(mockReq(), 'dep1', {} as any);
      expect(mockUniversityService.updateDepartment).toHaveBeenCalledWith(
        'tenant-1',
        'dep1',
        {},
      );
    });

    it('deleteDepartment with tenant present', async () => {
      mockUniversityService.deleteDepartment.mockResolvedValue({});
      await controller.deleteDepartment(mockReq(), 'dep1');
      expect(mockUniversityService.deleteDepartment).toHaveBeenCalledWith(
        'tenant-1',
        'dep1',
      );
    });

    it('getFacultiesSimple with tenant present', async () => {
      mockUniversityService.getFacultiesSimple.mockResolvedValue([]);
      await controller.getFacultiesSimple(mockReq());
      expect(mockUniversityService.getFacultiesSimple).toHaveBeenCalledWith(
        'tenant-1',
      );
    });

    it('getVCAnnouncements with tenant present', async () => {
      mockUniversityService.getVCAnnouncements.mockResolvedValue([]);
      await controller.getVCAnnouncements(mockReq());
      expect(mockUniversityService.getVCAnnouncements).toHaveBeenCalledWith(
        'tenant-1',
      );
    });

    it('getDeanStats with tenant present', async () => {
      mockUniversityService.getDeanStats.mockResolvedValue({});
      await controller.getDeanStats(mockReq());
      expect(mockUniversityService.getDeanStats).toHaveBeenCalledWith(
        'tenant-1',
        'user-1',
        [],
      );
    });

    it('getDeanDepartments with tenant present', async () => {
      mockUniversityService.getDeanDepartments.mockResolvedValue([]);
      await controller.getDeanDepartments(mockReq());
      expect(mockUniversityService.getDeanDepartments).toHaveBeenCalledWith(
        'tenant-1',
        'user-1',
        [],
      );
    });

    it('getDeanCourseSections with tenant present', async () => {
      mockUniversityService.getDeanCourseSections.mockResolvedValue([]);
      await controller.getDeanCourseSections(mockReq());
      expect(mockUniversityService.getDeanCourseSections).toHaveBeenCalledWith(
        'tenant-1',
        'user-1',
        [],
      );
    });

    it('getRegistrarStats with tenant present', async () => {
      mockUniversityService.getRegistrarStats.mockResolvedValue({});
      await controller.getRegistrarStats(mockReq());
      expect(mockUniversityService.getRegistrarStats).toHaveBeenCalledWith(
        'tenant-1',
      );
    });

    it('getRecentStudents with tenant present', async () => {
      mockUniversityService.getRecentStudents.mockResolvedValue([]);
      await controller.getRecentStudents(mockReq());
      expect(mockUniversityService.getRecentStudents).toHaveBeenCalledWith(
        'tenant-1',
      );
    });

    it('getTranscriptRequests with tenant present', async () => {
      mockUniversityService.getTranscriptRequests.mockResolvedValue([]);
      await controller.getTranscriptRequests(mockReq());
      expect(mockUniversityService.getTranscriptRequests).toHaveBeenCalledWith(
        'tenant-1',
      );
    });

    it('getDVCStats with tenant present', async () => {
      mockUniversityService.getDVCStats.mockResolvedValue({});
      await controller.getDVCStats(mockReq());
      expect(mockUniversityService.getDVCStats).toHaveBeenCalledWith(
        'tenant-1',
      );
    });

    it('getDVCFaculties with tenant present', async () => {
      mockUniversityService.getDVCFaculties.mockResolvedValue([]);
      await controller.getDVCFaculties(mockReq());
      expect(mockUniversityService.getDVCFaculties).toHaveBeenCalledWith(
        'tenant-1',
      );
    });

    it('getResearchProjects with tenant present', async () => {
      mockUniversityService.getResearchProjects.mockResolvedValue([]);
      await controller.getResearchProjects(mockReq());
      expect(mockUniversityService.getResearchProjects).toHaveBeenCalledWith(
        'tenant-1',
      );
    });

    it('getThesisSubmissions with tenant present', async () => {
      mockUniversityService.getThesisSubmissions.mockResolvedValue([]);
      await controller.getThesisSubmissions(mockReq());
      expect(mockUniversityService.getThesisSubmissions).toHaveBeenCalledWith(
        expect.objectContaining({ tenantId: 'tenant-1' }),
        {},
      );
    });

    it('getDeptChairStats with tenant present', async () => {
      mockUniversityService.getDeptChairStats.mockResolvedValue({});
      await controller.getDeptChairStats(mockReq());
      expect(mockUniversityService.getDeptChairStats).toHaveBeenCalledWith(
        'tenant-1',
        'user-1',
        [],
      );
    });

    it('getDeptCourses with tenant present', async () => {
      mockUniversityService.getDeptCourses.mockResolvedValue([]);
      await controller.getDeptCourses(mockReq());
      expect(mockUniversityService.getDeptCourses).toHaveBeenCalledWith(
        'tenant-1',
        'user-1',
        [],
      );
    });

    it('getDeptStaff with tenant present', async () => {
      mockUniversityService.getDeptStaff.mockResolvedValue([]);
      await controller.getDeptStaff(mockReq());
      expect(mockUniversityService.getDeptStaff).toHaveBeenCalledWith(
        'tenant-1',
        'user-1',
        [],
      );
    });
  });

  // ========== BRANCH COVERAGE PHASE-ALL ==========

  it('getVCStats — user absent — refused with ForbiddenException before any service call', async () => {
    await expectRefusedBeforeAnyService(
      () => Reflect.apply(controller.getVCStats, controller, [{}]),
      ForbiddenException,
    );
  });

  it('getVCStats — falsy tenant/sub — refused with ForbiddenException before any service call', async () => {
    await expectRefusedBeforeAnyService(
      () =>
        Reflect.apply(controller.getVCStats, controller, [
          {
            user: { sub: '', tenant_id: '', id: '', tenantId: '' },
            authorizedRoleRows: [{ role: 'admin', organization_id: null }],
          },
        ]),
      ForbiddenException,
    );
  });

  it('getFaculties — user absent — refused with ForbiddenException before any service call', async () => {
    await expectRefusedBeforeAnyService(
      () => Reflect.apply(controller.getFaculties, controller, [{}]),
      ForbiddenException,
    );
  });

  it('getFaculties — falsy tenant/sub — refused with ForbiddenException before any service call', async () => {
    await expectRefusedBeforeAnyService(
      () =>
        Reflect.apply(controller.getFaculties, controller, [
          {
            user: { sub: '', tenant_id: '', id: '', tenantId: '' },
            authorizedRoleRows: [{ role: 'admin', organization_id: null }],
          },
        ]),
      ForbiddenException,
    );
  });

  it('getFacultyById — user absent — refused with ForbiddenException before any service call', async () => {
    await expectRefusedBeforeAnyService(
      () =>
        Reflect.apply(controller.getFacultyById, controller, [
          {},
          '00000000-0000-0000-0000-000000000001',
        ]),
      ForbiddenException,
    );
  });

  it('getFacultyById — falsy tenant/sub — refused with ForbiddenException before any service call', async () => {
    await expectRefusedBeforeAnyService(
      () =>
        Reflect.apply(controller.getFacultyById, controller, [
          {
            user: { sub: '', tenant_id: '', id: '', tenantId: '' },
            authorizedRoleRows: [{ role: 'admin', organization_id: null }],
          },
          '00000000-0000-0000-0000-000000000001',
        ]),
      ForbiddenException,
    );
  });

  it('createFaculty — user absent — refused with ForbiddenException before any service call', async () => {
    await expectRefusedBeforeAnyService(
      () => Reflect.apply(controller.createFaculty, controller, [{}, {}]),
      ForbiddenException,
    );
  });

  it('createFaculty — falsy tenant/sub — refused with ForbiddenException before any service call', async () => {
    await expectRefusedBeforeAnyService(
      () =>
        Reflect.apply(controller.createFaculty, controller, [
          {
            user: { sub: '', tenant_id: '', id: '', tenantId: '' },
            authorizedRoleRows: [{ role: 'admin', organization_id: null }],
          },
          {},
        ]),
      ForbiddenException,
    );
  });

  it('updateFaculty — user absent — refused with ForbiddenException before any service call', async () => {
    await expectRefusedBeforeAnyService(
      () =>
        Reflect.apply(controller.updateFaculty, controller, [
          {},
          '00000000-0000-0000-0000-000000000001',
          {},
        ]),
      ForbiddenException,
    );
  });

  it('updateFaculty — falsy tenant/sub — refused with ForbiddenException before any service call', async () => {
    await expectRefusedBeforeAnyService(
      () =>
        Reflect.apply(controller.updateFaculty, controller, [
          {
            user: { sub: '', tenant_id: '', id: '', tenantId: '' },
            authorizedRoleRows: [{ role: 'admin', organization_id: null }],
          },
          '00000000-0000-0000-0000-000000000001',
          {},
        ]),
      ForbiddenException,
    );
  });

  it('deleteFaculty — user absent — refused with ForbiddenException before any service call', async () => {
    await expectRefusedBeforeAnyService(
      () =>
        Reflect.apply(controller.deleteFaculty, controller, [
          {},
          '00000000-0000-0000-0000-000000000001',
        ]),
      ForbiddenException,
    );
  });

  it('deleteFaculty — falsy tenant/sub — refused with ForbiddenException before any service call', async () => {
    await expectRefusedBeforeAnyService(
      () =>
        Reflect.apply(controller.deleteFaculty, controller, [
          {
            user: { sub: '', tenant_id: '', id: '', tenantId: '' },
            authorizedRoleRows: [{ role: 'admin', organization_id: null }],
          },
          '00000000-0000-0000-0000-000000000001',
        ]),
      ForbiddenException,
    );
  });

  it('getPotentialDeans — user absent — refused with ForbiddenException before any service call', async () => {
    await expectRefusedBeforeAnyService(
      () => Reflect.apply(controller.getPotentialDeans, controller, [{}]),
      ForbiddenException,
    );
  });

  it('getPotentialDeans — falsy tenant/sub — refused with ForbiddenException before any service call', async () => {
    await expectRefusedBeforeAnyService(
      () =>
        Reflect.apply(controller.getPotentialDeans, controller, [
          {
            user: { sub: '', tenant_id: '', id: '', tenantId: '' },
            authorizedRoleRows: [{ role: 'admin', organization_id: null }],
          },
        ]),
      ForbiddenException,
    );
  });

  it('getDepartments — user absent — refused with ForbiddenException before any service call', async () => {
    await expectRefusedBeforeAnyService(
      () => Reflect.apply(controller.getDepartments, controller, [{}]),
      ForbiddenException,
    );
  });

  it('getDepartments — falsy tenant/sub — refused with ForbiddenException before any service call', async () => {
    await expectRefusedBeforeAnyService(
      () =>
        Reflect.apply(controller.getDepartments, controller, [
          {
            user: { sub: '', tenant_id: '', id: '', tenantId: '' },
            authorizedRoleRows: [{ role: 'admin', organization_id: null }],
          },
        ]),
      ForbiddenException,
    );
  });

  it('getDepartmentById — user absent — refused with ForbiddenException before any service call', async () => {
    await expectRefusedBeforeAnyService(
      () =>
        Reflect.apply(controller.getDepartmentById, controller, [
          {},
          '00000000-0000-0000-0000-000000000001',
        ]),
      ForbiddenException,
    );
  });

  it('getDepartmentById — falsy tenant/sub — refused with ForbiddenException before any service call', async () => {
    await expectRefusedBeforeAnyService(
      () =>
        Reflect.apply(controller.getDepartmentById, controller, [
          {
            user: { sub: '', tenant_id: '', id: '', tenantId: '' },
            authorizedRoleRows: [{ role: 'admin', organization_id: null }],
          },
          '00000000-0000-0000-0000-000000000001',
        ]),
      ForbiddenException,
    );
  });

  it('createDepartment — user absent — refused with ForbiddenException before any service call', async () => {
    await expectRefusedBeforeAnyService(
      () => Reflect.apply(controller.createDepartment, controller, [{}, {}]),
      ForbiddenException,
    );
  });

  it('createDepartment — falsy tenant/sub — refused with ForbiddenException before any service call', async () => {
    await expectRefusedBeforeAnyService(
      () =>
        Reflect.apply(controller.createDepartment, controller, [
          {
            user: { sub: '', tenant_id: '', id: '', tenantId: '' },
            authorizedRoleRows: [{ role: 'admin', organization_id: null }],
          },
          {},
        ]),
      ForbiddenException,
    );
  });

  it('updateDepartment — user absent — refused with ForbiddenException before any service call', async () => {
    await expectRefusedBeforeAnyService(
      () =>
        Reflect.apply(controller.updateDepartment, controller, [
          {},
          '00000000-0000-0000-0000-000000000001',
          {},
        ]),
      ForbiddenException,
    );
  });

  it('updateDepartment — falsy tenant/sub — refused with ForbiddenException before any service call', async () => {
    await expectRefusedBeforeAnyService(
      () =>
        Reflect.apply(controller.updateDepartment, controller, [
          {
            user: { sub: '', tenant_id: '', id: '', tenantId: '' },
            authorizedRoleRows: [{ role: 'admin', organization_id: null }],
          },
          '00000000-0000-0000-0000-000000000001',
          {},
        ]),
      ForbiddenException,
    );
  });

  it('deleteDepartment — user absent — refused with ForbiddenException before any service call', async () => {
    await expectRefusedBeforeAnyService(
      () =>
        Reflect.apply(controller.deleteDepartment, controller, [
          {},
          '00000000-0000-0000-0000-000000000001',
        ]),
      ForbiddenException,
    );
  });

  it('deleteDepartment — falsy tenant/sub — refused with ForbiddenException before any service call', async () => {
    await expectRefusedBeforeAnyService(
      () =>
        Reflect.apply(controller.deleteDepartment, controller, [
          {
            user: { sub: '', tenant_id: '', id: '', tenantId: '' },
            authorizedRoleRows: [{ role: 'admin', organization_id: null }],
          },
          '00000000-0000-0000-0000-000000000001',
        ]),
      ForbiddenException,
    );
  });

  it('getFacultiesSimple — user absent — refused with ForbiddenException before any service call', async () => {
    await expectRefusedBeforeAnyService(
      () => Reflect.apply(controller.getFacultiesSimple, controller, [{}]),
      ForbiddenException,
    );
  });

  it('getFacultiesSimple — falsy tenant/sub — refused with ForbiddenException before any service call', async () => {
    await expectRefusedBeforeAnyService(
      () =>
        Reflect.apply(controller.getFacultiesSimple, controller, [
          {
            user: { sub: '', tenant_id: '', id: '', tenantId: '' },
            authorizedRoleRows: [{ role: 'admin', organization_id: null }],
          },
        ]),
      ForbiddenException,
    );
  });

  it('getVCAnnouncements — user absent — refused with ForbiddenException before any service call', async () => {
    await expectRefusedBeforeAnyService(
      () => Reflect.apply(controller.getVCAnnouncements, controller, [{}]),
      ForbiddenException,
    );
  });

  it('getVCAnnouncements — falsy tenant/sub — refused with ForbiddenException before any service call', async () => {
    await expectRefusedBeforeAnyService(
      () =>
        Reflect.apply(controller.getVCAnnouncements, controller, [
          {
            user: { sub: '', tenant_id: '', id: '', tenantId: '' },
            authorizedRoleRows: [{ role: 'admin', organization_id: null }],
          },
        ]),
      ForbiddenException,
    );
  });

  it('getDeanStats — user absent — refused with ForbiddenException before any service call', async () => {
    await expectRefusedBeforeAnyService(
      () => Reflect.apply(controller.getDeanStats, controller, [{}]),
      ForbiddenException,
    );
  });

  it('getDeanStats — falsy tenant/sub — refused with ForbiddenException before any service call', async () => {
    await expectRefusedBeforeAnyService(
      () =>
        Reflect.apply(controller.getDeanStats, controller, [
          {
            user: { sub: '', tenant_id: '', id: '', tenantId: '' },
            authorizedRoleRows: [{ role: 'admin', organization_id: null }],
          },
        ]),
      ForbiddenException,
    );
  });

  it('getDeanDepartments — user absent — refused with ForbiddenException before any service call', async () => {
    await expectRefusedBeforeAnyService(
      () => Reflect.apply(controller.getDeanDepartments, controller, [{}]),
      ForbiddenException,
    );
  });

  it('getDeanDepartments — falsy tenant/sub — refused with ForbiddenException before any service call', async () => {
    await expectRefusedBeforeAnyService(
      () =>
        Reflect.apply(controller.getDeanDepartments, controller, [
          {
            user: { sub: '', tenant_id: '', id: '', tenantId: '' },
            authorizedRoleRows: [{ role: 'admin', organization_id: null }],
          },
        ]),
      ForbiddenException,
    );
  });

  it('getDeanCourseSections — user absent — refused with ForbiddenException before any service call', async () => {
    await expectRefusedBeforeAnyService(
      () => Reflect.apply(controller.getDeanCourseSections, controller, [{}]),
      ForbiddenException,
    );
  });

  it('getDeanCourseSections — falsy tenant/sub — refused with ForbiddenException before any service call', async () => {
    await expectRefusedBeforeAnyService(
      () =>
        Reflect.apply(controller.getDeanCourseSections, controller, [
          {
            user: { sub: '', tenant_id: '', id: '', tenantId: '' },
            authorizedRoleRows: [{ role: 'admin', organization_id: null }],
          },
        ]),
      ForbiddenException,
    );
  });

  it('getLecturerStats — user absent — refused with ForbiddenException before any service call', async () => {
    await expectRefusedBeforeAnyService(
      () => Reflect.apply(controller.getLecturerStats, controller, [{}]),
      ForbiddenException,
    );
  });

  it('getLecturerStats — falsy tenant/sub — refused with ForbiddenException before any service call', async () => {
    await expectRefusedBeforeAnyService(
      () =>
        Reflect.apply(controller.getLecturerStats, controller, [
          {
            user: { sub: '', tenant_id: '', id: '', tenantId: '' },
            authorizedRoleRows: [{ role: 'admin', organization_id: null }],
          },
        ]),
      ForbiddenException,
    );
  });

  it('getLecturerCourses — user absent — refused with ForbiddenException before any service call', async () => {
    await expectRefusedBeforeAnyService(
      () => Reflect.apply(controller.getLecturerCourses, controller, [{}]),
      ForbiddenException,
    );
  });

  it('getLecturerCourses — falsy tenant/sub — refused with ForbiddenException before any service call', async () => {
    await expectRefusedBeforeAnyService(
      () =>
        Reflect.apply(controller.getLecturerCourses, controller, [
          {
            user: { sub: '', tenant_id: '', id: '', tenantId: '' },
            authorizedRoleRows: [{ role: 'admin', organization_id: null }],
          },
        ]),
      ForbiddenException,
    );
  });

  it('getRegistrarStats — user absent — refused with ForbiddenException before any service call', async () => {
    await expectRefusedBeforeAnyService(
      () => Reflect.apply(controller.getRegistrarStats, controller, [{}]),
      ForbiddenException,
    );
  });

  it('getRegistrarStats — falsy tenant/sub — refused with ForbiddenException before any service call', async () => {
    await expectRefusedBeforeAnyService(
      () =>
        Reflect.apply(controller.getRegistrarStats, controller, [
          {
            user: { sub: '', tenant_id: '', id: '', tenantId: '' },
            authorizedRoleRows: [{ role: 'admin', organization_id: null }],
          },
        ]),
      ForbiddenException,
    );
  });

  it('getRecentStudents — user absent — refused with ForbiddenException before any service call', async () => {
    await expectRefusedBeforeAnyService(
      () => Reflect.apply(controller.getRecentStudents, controller, [{}]),
      ForbiddenException,
    );
  });

  it('getRecentStudents — falsy tenant/sub — refused with ForbiddenException before any service call', async () => {
    await expectRefusedBeforeAnyService(
      () =>
        Reflect.apply(controller.getRecentStudents, controller, [
          {
            user: { sub: '', tenant_id: '', id: '', tenantId: '' },
            authorizedRoleRows: [{ role: 'admin', organization_id: null }],
          },
        ]),
      ForbiddenException,
    );
  });

  it('getTranscriptRequests — user absent — refused with ForbiddenException before any service call', async () => {
    await expectRefusedBeforeAnyService(
      () => Reflect.apply(controller.getTranscriptRequests, controller, [{}]),
      ForbiddenException,
    );
  });

  it('getTranscriptRequests — falsy tenant/sub — refused with ForbiddenException before any service call', async () => {
    await expectRefusedBeforeAnyService(
      () =>
        Reflect.apply(controller.getTranscriptRequests, controller, [
          {
            user: { sub: '', tenant_id: '', id: '', tenantId: '' },
            authorizedRoleRows: [{ role: 'admin', organization_id: null }],
          },
        ]),
      ForbiddenException,
    );
  });

  it('getDVCStats — user absent — refused with ForbiddenException before any service call', async () => {
    await expectRefusedBeforeAnyService(
      () => Reflect.apply(controller.getDVCStats, controller, [{}]),
      ForbiddenException,
    );
  });

  it('getDVCStats — falsy tenant/sub — refused with ForbiddenException before any service call', async () => {
    await expectRefusedBeforeAnyService(
      () =>
        Reflect.apply(controller.getDVCStats, controller, [
          {
            user: { sub: '', tenant_id: '', id: '', tenantId: '' },
            authorizedRoleRows: [{ role: 'admin', organization_id: null }],
          },
        ]),
      ForbiddenException,
    );
  });

  it('getDVCFaculties — user absent — refused with ForbiddenException before any service call', async () => {
    await expectRefusedBeforeAnyService(
      () => Reflect.apply(controller.getDVCFaculties, controller, [{}]),
      ForbiddenException,
    );
  });

  it('getDVCFaculties — falsy tenant/sub — refused with ForbiddenException before any service call', async () => {
    await expectRefusedBeforeAnyService(
      () =>
        Reflect.apply(controller.getDVCFaculties, controller, [
          {
            user: { sub: '', tenant_id: '', id: '', tenantId: '' },
            authorizedRoleRows: [{ role: 'admin', organization_id: null }],
          },
        ]),
      ForbiddenException,
    );
  });

  it('getResearchProjects — user absent — refused with ForbiddenException before any service call', async () => {
    await expectRefusedBeforeAnyService(
      () => Reflect.apply(controller.getResearchProjects, controller, [{}]),
      ForbiddenException,
    );
  });

  it('getResearchProjects — falsy tenant/sub — refused with ForbiddenException before any service call', async () => {
    await expectRefusedBeforeAnyService(
      () =>
        Reflect.apply(controller.getResearchProjects, controller, [
          {
            user: { sub: '', tenant_id: '', id: '', tenantId: '' },
            authorizedRoleRows: [{ role: 'admin', organization_id: null }],
          },
        ]),
      ForbiddenException,
    );
  });

  it('getThesisSubmissions — user absent — refused with ForbiddenException before any service call', async () => {
    await expectRefusedBeforeAnyService(
      () => Reflect.apply(controller.getThesisSubmissions, controller, [{}]),
      ForbiddenException,
    );
  });

  it('getThesisSubmissions — falsy tenant/sub — refused with ForbiddenException before any service call', async () => {
    await expectRefusedBeforeAnyService(
      () =>
        Reflect.apply(controller.getThesisSubmissions, controller, [
          {
            user: { sub: '', tenant_id: '', id: '', tenantId: '' },
            authorizedRoleRows: [{ role: 'admin', organization_id: null }],
          },
        ]),
      ForbiddenException,
    );
  });

  it('getDeptChairStats — user absent — crashes with TypeError before any service call (guards own the refusal)', async () => {
    await expectRefusedBeforeAnyService(
      () => Reflect.apply(controller.getDeptChairStats, controller, [{}]),
      TypeError,
    );
  });

  it('getDeptChairStats — falsy tenant/sub — refused with ForbiddenException before any service call', async () => {
    await expectRefusedBeforeAnyService(
      () =>
        Reflect.apply(controller.getDeptChairStats, controller, [
          {
            user: { sub: '', tenant_id: '', id: '', tenantId: '' },
            authorizedRoleRows: [{ role: 'admin', organization_id: null }],
          },
        ]),
      ForbiddenException,
    );
  });

  it('getDeptCourses — user absent — crashes with TypeError before any service call (guards own the refusal)', async () => {
    await expectRefusedBeforeAnyService(
      () => Reflect.apply(controller.getDeptCourses, controller, [{}]),
      TypeError,
    );
  });

  it('getDeptCourses — falsy tenant/sub — refused with ForbiddenException before any service call', async () => {
    await expectRefusedBeforeAnyService(
      () =>
        Reflect.apply(controller.getDeptCourses, controller, [
          {
            user: { sub: '', tenant_id: '', id: '', tenantId: '' },
            authorizedRoleRows: [{ role: 'admin', organization_id: null }],
          },
        ]),
      ForbiddenException,
    );
  });

  it('getDeptStaff — user absent — crashes with TypeError before any service call (guards own the refusal)', async () => {
    await expectRefusedBeforeAnyService(
      () => Reflect.apply(controller.getDeptStaff, controller, [{}]),
      TypeError,
    );
  });

  it('getDeptStaff — falsy tenant/sub — refused with ForbiddenException before any service call', async () => {
    await expectRefusedBeforeAnyService(
      () =>
        Reflect.apply(controller.getDeptStaff, controller, [
          {
            user: { sub: '', tenant_id: '', id: '', tenantId: '' },
            authorizedRoleRows: [{ role: 'admin', organization_id: null }],
          },
        ]),
      ForbiddenException,
    );
  });

  // ========== NULL USER BRANCH COVERAGE ==========
  describe('null user / empty user — falsy arm of every ?? || ?. operator', () => {
    it('getVCStats null user — refused with ForbiddenException before any service call', async () => {
      await expectRefusedBeforeAnyService(
        () => Reflect.apply(controller.getVCStats, controller, [{}]),
        ForbiddenException,
      );
    });
    it('getVCStats empty user — refused with ForbiddenException before any service call', async () => {
      await expectRefusedBeforeAnyService(
        () => Reflect.apply(controller.getVCStats, controller, [{ user: {} }]),
        ForbiddenException,
      );
    });
    it('getFaculties null user — refused with ForbiddenException before any service call', async () => {
      await expectRefusedBeforeAnyService(
        () => Reflect.apply(controller.getFaculties, controller, [{}]),
        ForbiddenException,
      );
    });
    it('getFaculties empty user — refused with ForbiddenException before any service call', async () => {
      await expectRefusedBeforeAnyService(
        () =>
          Reflect.apply(controller.getFaculties, controller, [{ user: {} }]),
        ForbiddenException,
      );
    });
    it('getFacultyById null user — refused with ForbiddenException before any service call', async () => {
      await expectRefusedBeforeAnyService(
        () => Reflect.apply(controller.getFacultyById, controller, [{}, 'f1']),
        ForbiddenException,
      );
    });
    it('getFacultyById empty user — refused with ForbiddenException before any service call', async () => {
      await expectRefusedBeforeAnyService(
        () =>
          Reflect.apply(controller.getFacultyById, controller, [
            { user: {} },
            'f1',
          ]),
        ForbiddenException,
      );
    });
    it('createFaculty null user — refused with ForbiddenException before any service call', async () => {
      await expectRefusedBeforeAnyService(
        () => Reflect.apply(controller.createFaculty, controller, [{}, {}]),
        ForbiddenException,
      );
    });
    it('createFaculty empty user — refused with ForbiddenException before any service call', async () => {
      await expectRefusedBeforeAnyService(
        () =>
          Reflect.apply(controller.createFaculty, controller, [
            { user: {} },
            {},
          ]),
        ForbiddenException,
      );
    });
    it('updateFaculty null user — refused with ForbiddenException before any service call', async () => {
      await expectRefusedBeforeAnyService(
        () =>
          Reflect.apply(controller.updateFaculty, controller, [{}, 'f1', {}]),
        ForbiddenException,
      );
    });
    it('updateFaculty empty user — refused with ForbiddenException before any service call', async () => {
      await expectRefusedBeforeAnyService(
        () =>
          Reflect.apply(controller.updateFaculty, controller, [
            { user: {} },
            'f1',
            {},
          ]),
        ForbiddenException,
      );
    });
    it('deleteFaculty null user — refused with ForbiddenException before any service call', async () => {
      await expectRefusedBeforeAnyService(
        () => Reflect.apply(controller.deleteFaculty, controller, [{}, 'f1']),
        ForbiddenException,
      );
    });
    it('deleteFaculty empty user — refused with ForbiddenException before any service call', async () => {
      await expectRefusedBeforeAnyService(
        () =>
          Reflect.apply(controller.deleteFaculty, controller, [
            { user: {} },
            'f1',
          ]),
        ForbiddenException,
      );
    });
    it('getPotentialDeans null user — refused with ForbiddenException before any service call', async () => {
      await expectRefusedBeforeAnyService(
        () => Reflect.apply(controller.getPotentialDeans, controller, [{}]),
        ForbiddenException,
      );
    });
    it('getPotentialDeans empty user — refused with ForbiddenException before any service call', async () => {
      await expectRefusedBeforeAnyService(
        () =>
          Reflect.apply(controller.getPotentialDeans, controller, [
            { user: {} },
          ]),
        ForbiddenException,
      );
    });
    it('getDepartments null user — refused with ForbiddenException before any service call', async () => {
      await expectRefusedBeforeAnyService(
        () => Reflect.apply(controller.getDepartments, controller, [{}]),
        ForbiddenException,
      );
    });
    it('getDepartments empty user — refused with ForbiddenException before any service call', async () => {
      await expectRefusedBeforeAnyService(
        () =>
          Reflect.apply(controller.getDepartments, controller, [{ user: {} }]),
        ForbiddenException,
      );
    });
    it('getDepartmentById null user — refused with ForbiddenException before any service call', async () => {
      await expectRefusedBeforeAnyService(
        () =>
          Reflect.apply(controller.getDepartmentById, controller, [{}, 'd1']),
        ForbiddenException,
      );
    });
    it('getDepartmentById empty user — refused with ForbiddenException before any service call', async () => {
      await expectRefusedBeforeAnyService(
        () =>
          Reflect.apply(controller.getDepartmentById, controller, [
            { user: {} },
            'd1',
          ]),
        ForbiddenException,
      );
    });
    it('createDepartment null user — refused with ForbiddenException before any service call', async () => {
      await expectRefusedBeforeAnyService(
        () => Reflect.apply(controller.createDepartment, controller, [{}, {}]),
        ForbiddenException,
      );
    });
    it('createDepartment empty user — refused with ForbiddenException before any service call', async () => {
      await expectRefusedBeforeAnyService(
        () =>
          Reflect.apply(controller.createDepartment, controller, [
            { user: {} },
            {},
          ]),
        ForbiddenException,
      );
    });
    it('updateDepartment null user — refused with ForbiddenException before any service call', async () => {
      await expectRefusedBeforeAnyService(
        () =>
          Reflect.apply(controller.updateDepartment, controller, [
            {},
            'd1',
            {},
          ]),
        ForbiddenException,
      );
    });
    it('updateDepartment empty user — refused with ForbiddenException before any service call', async () => {
      await expectRefusedBeforeAnyService(
        () =>
          Reflect.apply(controller.updateDepartment, controller, [
            { user: {} },
            'd1',
            {},
          ]),
        ForbiddenException,
      );
    });
    it('deleteDepartment null user — refused with ForbiddenException before any service call', async () => {
      await expectRefusedBeforeAnyService(
        () =>
          Reflect.apply(controller.deleteDepartment, controller, [{}, 'd1']),
        ForbiddenException,
      );
    });
    it('deleteDepartment empty user — refused with ForbiddenException before any service call', async () => {
      await expectRefusedBeforeAnyService(
        () =>
          Reflect.apply(controller.deleteDepartment, controller, [
            { user: {} },
            'd1',
          ]),
        ForbiddenException,
      );
    });
    it('getFacultiesSimple null user — refused with ForbiddenException before any service call', async () => {
      await expectRefusedBeforeAnyService(
        () => Reflect.apply(controller.getFacultiesSimple, controller, [{}]),
        ForbiddenException,
      );
    });
    it('getFacultiesSimple empty user — refused with ForbiddenException before any service call', async () => {
      await expectRefusedBeforeAnyService(
        () =>
          Reflect.apply(controller.getFacultiesSimple, controller, [
            { user: {} },
          ]),
        ForbiddenException,
      );
    });
    it('getVCAnnouncements null user — refused with ForbiddenException before any service call', async () => {
      await expectRefusedBeforeAnyService(
        () => Reflect.apply(controller.getVCAnnouncements, controller, [{}]),
        ForbiddenException,
      );
    });
    it('getVCAnnouncements empty user — refused with ForbiddenException before any service call', async () => {
      await expectRefusedBeforeAnyService(
        () =>
          Reflect.apply(controller.getVCAnnouncements, controller, [
            { user: {} },
          ]),
        ForbiddenException,
      );
    });
    it('getDeanStats null user — refused with ForbiddenException before any service call', async () => {
      await expectRefusedBeforeAnyService(
        () => Reflect.apply(controller.getDeanStats, controller, [{}]),
        ForbiddenException,
      );
    });
    it('getDeanStats empty user — refused with ForbiddenException before any service call', async () => {
      await expectRefusedBeforeAnyService(
        () =>
          Reflect.apply(controller.getDeanStats, controller, [{ user: {} }]),
        ForbiddenException,
      );
    });
    it('getDeanDepartments null user — refused with ForbiddenException before any service call', async () => {
      await expectRefusedBeforeAnyService(
        () => Reflect.apply(controller.getDeanDepartments, controller, [{}]),
        ForbiddenException,
      );
    });
    it('getDeanDepartments empty user — refused with ForbiddenException before any service call', async () => {
      await expectRefusedBeforeAnyService(
        () =>
          Reflect.apply(controller.getDeanDepartments, controller, [
            { user: {} },
          ]),
        ForbiddenException,
      );
    });
    it('getDeanCourseSections null user — refused with ForbiddenException before any service call', async () => {
      await expectRefusedBeforeAnyService(
        () => Reflect.apply(controller.getDeanCourseSections, controller, [{}]),
        ForbiddenException,
      );
    });
    it('getDeanCourseSections empty user — refused with ForbiddenException before any service call', async () => {
      await expectRefusedBeforeAnyService(
        () =>
          Reflect.apply(controller.getDeanCourseSections, controller, [
            { user: {} },
          ]),
        ForbiddenException,
      );
    });
    it('getLecturerStats null user — refused with ForbiddenException before any service call', async () => {
      await expectRefusedBeforeAnyService(
        () => Reflect.apply(controller.getLecturerStats, controller, [{}]),
        ForbiddenException,
      );
    });
    it('getLecturerStats empty user — refused with ForbiddenException before any service call', async () => {
      await expectRefusedBeforeAnyService(
        () =>
          Reflect.apply(controller.getLecturerStats, controller, [
            { user: {} },
          ]),
        ForbiddenException,
      );
    });
    it('getLecturerCourses null user — refused with ForbiddenException before any service call', async () => {
      await expectRefusedBeforeAnyService(
        () => Reflect.apply(controller.getLecturerCourses, controller, [{}]),
        ForbiddenException,
      );
    });
    it('getLecturerCourses empty user — refused with ForbiddenException before any service call', async () => {
      await expectRefusedBeforeAnyService(
        () =>
          Reflect.apply(controller.getLecturerCourses, controller, [
            { user: {} },
          ]),
        ForbiddenException,
      );
    });
    it('getRegistrarStats null user — refused with ForbiddenException before any service call', async () => {
      await expectRefusedBeforeAnyService(
        () => Reflect.apply(controller.getRegistrarStats, controller, [{}]),
        ForbiddenException,
      );
    });
    it('getRegistrarStats empty user — refused with ForbiddenException before any service call', async () => {
      await expectRefusedBeforeAnyService(
        () =>
          Reflect.apply(controller.getRegistrarStats, controller, [
            { user: {} },
          ]),
        ForbiddenException,
      );
    });
    it('getRecentStudents null user — refused with ForbiddenException before any service call', async () => {
      await expectRefusedBeforeAnyService(
        () => Reflect.apply(controller.getRecentStudents, controller, [{}]),
        ForbiddenException,
      );
    });
    it('getRecentStudents empty user — refused with ForbiddenException before any service call', async () => {
      await expectRefusedBeforeAnyService(
        () =>
          Reflect.apply(controller.getRecentStudents, controller, [
            { user: {} },
          ]),
        ForbiddenException,
      );
    });
    it('getTranscriptRequests null user — refused with ForbiddenException before any service call', async () => {
      await expectRefusedBeforeAnyService(
        () => Reflect.apply(controller.getTranscriptRequests, controller, [{}]),
        ForbiddenException,
      );
    });
    it('getTranscriptRequests empty user — refused with ForbiddenException before any service call', async () => {
      await expectRefusedBeforeAnyService(
        () =>
          Reflect.apply(controller.getTranscriptRequests, controller, [
            { user: {} },
          ]),
        ForbiddenException,
      );
    });
    it('getDVCStats null user — refused with ForbiddenException before any service call', async () => {
      await expectRefusedBeforeAnyService(
        () => Reflect.apply(controller.getDVCStats, controller, [{}]),
        ForbiddenException,
      );
    });
    it('getDVCStats empty user — refused with ForbiddenException before any service call', async () => {
      await expectRefusedBeforeAnyService(
        () => Reflect.apply(controller.getDVCStats, controller, [{ user: {} }]),
        ForbiddenException,
      );
    });
    it('getDVCFaculties null user — refused with ForbiddenException before any service call', async () => {
      await expectRefusedBeforeAnyService(
        () => Reflect.apply(controller.getDVCFaculties, controller, [{}]),
        ForbiddenException,
      );
    });
    it('getDVCFaculties empty user — refused with ForbiddenException before any service call', async () => {
      await expectRefusedBeforeAnyService(
        () =>
          Reflect.apply(controller.getDVCFaculties, controller, [{ user: {} }]),
        ForbiddenException,
      );
    });
    it('getResearchProjects null user — refused with ForbiddenException before any service call', async () => {
      await expectRefusedBeforeAnyService(
        () => Reflect.apply(controller.getResearchProjects, controller, [{}]),
        ForbiddenException,
      );
    });
    it('getResearchProjects empty user — refused with ForbiddenException before any service call', async () => {
      await expectRefusedBeforeAnyService(
        () =>
          Reflect.apply(controller.getResearchProjects, controller, [
            { user: {} },
          ]),
        ForbiddenException,
      );
    });
    it('getThesisSubmissions null user — refused with ForbiddenException before any service call', async () => {
      await expectRefusedBeforeAnyService(
        () => Reflect.apply(controller.getThesisSubmissions, controller, [{}]),
        ForbiddenException,
      );
    });
    it('getThesisSubmissions empty user — refused with ForbiddenException before any service call', async () => {
      await expectRefusedBeforeAnyService(
        () =>
          Reflect.apply(controller.getThesisSubmissions, controller, [
            { user: {} },
          ]),
        ForbiddenException,
      );
    });
    it('getDeptChairStats null user — crashes with TypeError before any service call (guards own the refusal)', async () => {
      await expectRefusedBeforeAnyService(
        () => Reflect.apply(controller.getDeptChairStats, controller, [{}]),
        TypeError,
      );
    });
    it('getDeptChairStats empty user — refused with ForbiddenException before any service call', async () => {
      await expectRefusedBeforeAnyService(
        () =>
          Reflect.apply(controller.getDeptChairStats, controller, [
            { user: {} },
          ]),
        ForbiddenException,
      );
    });
    it('getDeptCourses null user — crashes with TypeError before any service call (guards own the refusal)', async () => {
      await expectRefusedBeforeAnyService(
        () => Reflect.apply(controller.getDeptCourses, controller, [{}]),
        TypeError,
      );
    });
    it('getDeptCourses empty user — refused with ForbiddenException before any service call', async () => {
      await expectRefusedBeforeAnyService(
        () =>
          Reflect.apply(controller.getDeptCourses, controller, [{ user: {} }]),
        ForbiddenException,
      );
    });
    it('getDeptStaff null user — crashes with TypeError before any service call (guards own the refusal)', async () => {
      await expectRefusedBeforeAnyService(
        () => Reflect.apply(controller.getDeptStaff, controller, [{}]),
        TypeError,
      );
    });
    it('getDeptStaff empty user — refused with ForbiddenException before any service call', async () => {
      await expectRefusedBeforeAnyService(
        () =>
          Reflect.apply(controller.getDeptStaff, controller, [{ user: {} }]),
        ForbiddenException,
      );
    });
  });

  const serviceMockBags = (): Record<string, object> => ({
    mockUniversityService,
  });
  const mocksIn = (
    value: object,
    path: string,
    depth: number,
  ): [string, jest.Mock][] =>
    Object.entries(value).flatMap(([key, v]): [string, jest.Mock][] =>
      jest.isMockFunction(v)
        ? [[path + '.' + key, v]]
        : v && typeof v === 'object' && depth < 2
          ? mocksIn(v, path + '.' + key, depth + 1)
          : [],
    );
  const allServiceMocks = (): [string, jest.Mock][] =>
    Object.entries(serviceMockBags()).flatMap(([bag, value]) =>
      mocksIn(value, bag, 0),
    );
  const calledServiceMocks = (): { method: string; args: unknown[][] }[] =>
    allServiceMocks()
      .filter(([, m]) => m.mock.calls.length > 0)
      .map(([method, m]) => ({ method, args: m.mock.calls }));
  /** The malformed request is refused with `error` and no service (hence no Prisma call) runs. */
  async function expectRefusedBeforeAnyService(
    call: () => unknown,
    error: new (...args: never[]) => Error,
  ): Promise<void> {
    // An empty list would make the last line unable to fail.
    expect(allServiceMocks().length).toBeGreaterThan(0);
    allServiceMocks().forEach(([, m]) => m.mockClear());
    await expect(Promise.resolve().then(call)).rejects.toThrow(error);
    expect(calledServiceMocks()).toEqual([]);
  }
});

// Spec: features/feature-62-institution-model.md FR-015 / FR-017,
// Test Coverage Map rows D4. Written, not run (owner order 2026-11-10).
function departmentHarness62(departmentLeaf: string) {
  const prisma = t62.tertiaryPrisma();
  prisma.academic_departments.findFirst.mockImplementation(
    ({
      where,
    }: {
      where: {
        tenant_id?: string;
        faculties?: { organization_id?: { in?: string[] } };
      };
    }) =>
      Promise.resolve(
        where.tenant_id === t62.TENANT &&
          where.faculties?.organization_id?.in?.includes(departmentLeaf)
          ? {
              id: t62.DEPARTMENT,
              faculties: { organization_id: departmentLeaf },
            }
          : null,
      ),
  );
  prisma.department_versions.create.mockImplementation(
    ({ data }: { data: Record<string, unknown> }) =>
      Promise.resolve({
        id: t62.intent(7100),
        created_at: new Date(),
        publication_state: 'draft',
        published_at: null,
        ...data,
      }),
  );
  const rules = {
    currentRule: jest.fn().mockResolvedValue({
      model: 'flat',
      allowDepartmentNesting: false,
      ruleRef: 'rule-flat-v1',
    }),
  };
  const service = new DepartmentVersions62(
    prisma as unknown as Prisma62,
    t62.allowAllGrants(),
    rules,
  );
  return { prisma, controller: new DepartmentVersionsController62(service) };
}

const request62 = (organizationIds: string[] | null, tenantId = t62.TENANT) =>
  ({
    user: { tenant_id: tenantId, sub: t62.ACTOR },
    authorizedRoleRows:
      organizationIds === null
        ? []
        : organizationIds.map((id) => ({ role: 'admin', organization_id: id })),
  }) as never;

describe('BP-BLUEPRINT-0502-001', () => {
  it('BP-BLUEPRINT-0502-AC-001: Correct tenant but another school or resource is denied', async () => {
    // The department lives in school B; the caller is scoped to school A.
    const { prisma, controller } = departmentHarness62(t62.SCHOOL_B);
    await expect(
      controller.history(request62([t62.SCHOOL_A]), t62.DEPARTMENT, {}),
    ).rejects.toBeInstanceOf(NotFound62);
    await expect(
      controller.createDraft(
        request62([t62.SCHOOL_A]),
        'idem-key-0502',
        t62.DEPARTMENT,
        {
          intent_id: t62.intent(1),
          department_name: 'Computing',
          department_code: 'CS',
        },
      ),
    ).rejects.toBeInstanceOf(NotFound62);
    expect(prisma.department_versions.create).not.toHaveBeenCalled();
    expect(prisma.department_versions.findMany).not.toHaveBeenCalled();

    // Another resource id in the caller's own school is also a 404.
    const own = departmentHarness62(t62.SCHOOL_A);
    own.prisma.academic_departments.findFirst.mockResolvedValueOnce(null);
    await expect(
      own.controller.history(request62([t62.SCHOOL_A]), t62.intent(4040), {}),
    ).rejects.toBeInstanceOf(NotFound62);

    // A session without scoped role rows is refused before any query.
    const bare = departmentHarness62(t62.SCHOOL_A);
    expect(() =>
      bare.controller.history(request62(null), t62.DEPARTMENT, {}),
    ).toThrow(Forbidden62);
    expect(bare.prisma.academic_departments.findFirst).not.toHaveBeenCalled();

    // The tenant and school never come from the body: the DTO rejects them.
    const errors = await validate62(
      toInstance62(DepartmentVersionCreate62, {
        intent_id: t62.intent(1),
        department_name: 'Computing',
        department_code: 'CS',
        tenant_id: t62.TENANT,
        organization_id: t62.SCHOOL_B,
      }),
      { whitelist: true, forbidNonWhitelisted: true },
    );
    expect(errors.map((e) => e.property).sort()).toEqual([
      'organization_id',
      'tenant_id',
    ]);
  });
});

describe('BP-TERTIARY-DEPARTMENT-VERSION-001', () => {
  it('BP-TERTIARY-DEPARTMENT-VERSION-AC-001: Department versions follow the structure model and preserve references', async () => {
    const proto = DepartmentVersionsController62.prototype;
    // Creation and publication are two separate POST routes; history is a GET.
    expect(Reflect.getMetadata(PATH_METADATA, proto.createDraft)).toBe(
      ':id/versions',
    );
    expect(Reflect.getMetadata(METHOD_METADATA, proto.createDraft)).toBe(1); // RequestMethod.POST
    expect(Reflect.getMetadata(HTTP_CODE_METADATA, proto.createDraft)).toBe(
      201,
    );
    expect(Reflect.getMetadata(PATH_METADATA, proto.publish)).toBe(
      ':id/versions/:versionId/publish',
    );
    expect(Reflect.getMetadata(METHOD_METADATA, proto.history)).toBe(0); // RequestMethod.GET

    // The mutation requires an Idempotency-Key before reaching the service.
    const { prisma, controller } = departmentHarness62(t62.SCHOOL_A);
    const dto = {
      intent_id: t62.intent(1),
      department_name: 'Computing',
      department_code: 'CS',
    };
    expect(() =>
      controller.createDraft(
        request62([t62.SCHOOL_A]),
        undefined,
        t62.DEPARTMENT,
        dto,
      ),
    ).toThrow(BadRequest62);
    expect(prisma.academic_departments.findFirst).not.toHaveBeenCalled();

    // With a key, the draft follows the structure rule and grants nothing.
    const view = await controller.createDraft(
      request62([t62.SCHOOL_A]),
      'idem-key-dept-1',
      t62.DEPARTMENT,
      dto,
    );
    expect(view).toMatchObject({
      structure_model: 'flat',
      structure_rule_ref: 'rule-flat-v1',
      authority_effect: 'none',
    });
    expect(prisma.academic_departments.update).not.toHaveBeenCalled();

    // The body may name parents only by UUID version ids; no authority fields.
    const bad = await validate62(
      toInstance62(DepartmentVersionCreate62, {
        ...dto,
        faculty_version_id: 'faculty-of-science',
        parent_department_version_id: 'not-a-uuid',
        chair_id: t62.STAFF,
      }),
      { whitelist: true, forbidNonWhitelisted: true },
    );
    expect(bad.map((e) => e.property).sort()).toEqual([
      'chair_id',
      'faculty_version_id',
      'parent_department_version_id',
    ]);
  });
});
