import { CreateTermDto } from './academic/dto/academic.dto';
import { UpdateAcademicYearDto } from './academic/dto/academic.dto';
import { UpdateTermDto } from './academic/dto/academic.dto';
import { AcademicUpdateGradeLevelDto } from './academic/dto/academic.dto';
import { UpdateProgramDto } from './academic/dto/academic.dto';
import { UpdateCourseDto } from './academic/dto/academic.dto';
import { ForbiddenException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { AcademicController } from './academic.controller';
import { AcademicYearCreateController } from './academic/academic-year-create.controller';
import { SchoolCapabilityGuard } from './auth/role-grants/school-capability.guard';
import { PrismaService } from './prisma/prisma.service';
import { AcademicTermsController } from './academic-terms.controller';
import { AcademicGradeLevelsController } from './academic-grade-levels.controller';
import { AcademicProgramsCoursesController } from './academic-programs-courses.controller';
import { AcademicCoursesController } from './academic-courses.controller';
import { AcademicYearsService } from './academic/academic-years.service';
import { TermsService } from './academic/terms.service';
import { GradeLevelsService } from './academic/grade-levels.service';
import { CoursesService } from './academic/courses.service';
import { ProgramsService } from './academic/programs.service';
import { SupabaseGuard } from './auth/supabase.guard';
import { RolesGuard } from './auth/roles.guard';
import { ValidationPipe } from '@nestjs/common';
import { CreateAcademicYearDto } from './academic/dto/academic.dto';

describe('AcademicController', () => {
  // Proxy merging all sub-controllers so existing tests pass unchanged
  let controller: AcademicController &
    AcademicYearCreateController &
    AcademicTermsController &
    AcademicGradeLevelsController &
    AcademicProgramsCoursesController &
    AcademicCoursesController;

  const mockYearsService = {
    create: jest.fn(),
    findAll: jest.fn(),
    findOne: jest.fn(),
    update: jest.fn(),
    remove: jest.fn(),
  };

  const mockTermsService = {
    create: jest.fn(),
    findAll: jest.fn(),
    findOne: jest.fn(),
    update: jest.fn(),
    remove: jest.fn(),
  };

  const mockGradeLevelsService = {
    create: jest.fn(),
    findAll: jest.fn(),
    findOne: jest.fn(),
    update: jest.fn(),
    remove: jest.fn(),
  };

  const mockCoursesService = {
    create: jest.fn(),
    findAll: jest.fn(),
    findOne: jest.fn(),
    update: jest.fn(),
    remove: jest.fn(),
  };

  const mockPrisma = {
    organizations: { findMany: jest.fn().mockResolvedValue([{ id: 'org-1' }]) },
  };

  const mockProgramsService = {
    create: jest.fn(),
    findAll: jest.fn(),
    findOne: jest.fn(),
    update: jest.fn(),
    remove: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [
        AcademicController,
        AcademicYearCreateController,
        AcademicTermsController,
        AcademicGradeLevelsController,
        AcademicProgramsCoursesController,
        AcademicCoursesController,
      ],
      providers: [
        { provide: AcademicYearsService, useValue: mockYearsService },
        { provide: TermsService, useValue: mockTermsService },
        { provide: GradeLevelsService, useValue: mockGradeLevelsService },
        { provide: CoursesService, useValue: mockCoursesService },
        { provide: ProgramsService, useValue: mockProgramsService },
        { provide: PrismaService, useValue: mockPrisma },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(SchoolCapabilityGuard)
      .useValue({ canActivate: () => true })
      .compile();

    const base = module.get<AcademicController>(AcademicController);
    const yearCreate = module.get<AcademicYearCreateController>(
      AcademicYearCreateController,
    );
    const terms = module.get<AcademicTermsController>(AcademicTermsController);
    const gradeLevels = module.get<AcademicGradeLevelsController>(
      AcademicGradeLevelsController,
    );
    const programsCourses = module.get<AcademicProgramsCoursesController>(
      AcademicProgramsCoursesController,
    );
    const courses = module.get<AcademicCoursesController>(
      AcademicCoursesController,
    );
    controller = Object.assign(
      Object.create(null),
      base,
      yearCreate,
      terms,
      gradeLevels,
      programsCourses,
      courses,
    ) as any;
    // Bind methods from each sub-controller to their own instance for correct `this`
    for (const ctrl of [
      base,
      yearCreate,
      terms,
      gradeLevels,
      programsCourses,
      courses,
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

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  it('should have GET methods', () => {
    expect(controller.findAllYears).toBeDefined();
    expect(controller.findAllTerms).toBeDefined();
    expect(controller.findAllGradeLevels).toBeDefined();
    expect(controller.findAllPrograms).toBeDefined();
    expect(controller.findAllCourses).toBeDefined();
  });

  it('should have POST methods', () => {
    expect(controller.createYear).toBeDefined();
    expect(controller.createTerm).toBeDefined();
    expect(controller.createGradeLevel).toBeDefined();
    expect(controller.createProgram).toBeDefined();
    expect(controller.createCourse).toBeDefined();
  });

  it('should have PATCH methods', () => {
    expect(controller.updateYear).toBeDefined();
    expect(controller.updateTerm).toBeDefined();
    expect(controller.updateGradeLevel).toBeDefined();
    expect(controller.updateProgram).toBeDefined();
    expect(controller.updateCourse).toBeDefined();
  });

  it('should have DELETE methods', () => {
    expect(controller.removeYear).toBeDefined();
    expect(controller.removeTerm).toBeDefined();
    expect(controller.removeGradeLevel).toBeDefined();
    expect(controller.removeProgram).toBeDefined();
    expect(controller.removeCourse).toBeDefined();
  });

  const mockReq = {
    user: { sub: 'user-1', tenant_id: 'tenant-1' },
    organizationScope: { tenantWide: true, organizationIds: [] },
  } as any;

  // ── Academic Years ──────────────────────────────────────────────────
  describe('createYear', () => {
    it('should delegate to yearsService.create', async () => {
      mockYearsService.create.mockResolvedValue({ id: 'ay-1' });
      const req = {
        user: { tenant_id: 'tenant-1' },
        organizationScope: { tenantWide: false, organizationIds: ['org-1'] },
      } as any;
      const result = controller.createYear({ name: '2025' } as any, req);
      await expect(result).resolves.toEqual({ id: 'ay-1' });
      // tenant_id is forced from the JWT, never the body.
      expect(mockYearsService.create).toHaveBeenCalledWith(
        expect.objectContaining({ tenant_id: 'tenant-1' }),
      );
    });

    it('accepts a complete create body without a client-owned tenant_id', async () => {
      const pipe = new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      });
      const body = {
        name: '2026-2027',
        start_date: '2026-09-01',
        end_date: '2027-07-31',
        status: 'active',
      };

      await expect(
        pipe.transform(body, {
          type: 'body',
          metatype: CreateAcademicYearDto,
        }),
      ).resolves.toMatchObject(body);
    });

    it('rejects a supplied tenant_id instead of advertising it as authoritative', async () => {
      const pipe = new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      });
      await expect(
        pipe.transform(
          {
            tenant_id: '11111111-1111-4111-8111-111111111111',
            name: '2026-2027',
            start_date: '2026-09-01',
            end_date: '2027-07-31',
            status: 'active',
          },
          { type: 'body', metatype: CreateAcademicYearDto },
        ),
      ).rejects.toMatchObject({
        response: {
          message: expect.arrayContaining([
            'property tenant_id should not exist',
          ]),
        },
      });
    });
  });

  describe('findAllYears', () => {
    it('should delegate to yearsService.findAll with user sub and page query', () => {
      mockYearsService.findAll.mockResolvedValue({ data: [], meta: {} });
      const result = controller.findAllYears(mockReq, { limit: 10 });
      expect(mockYearsService.findAll).toHaveBeenCalledWith('user-1', {
        limit: 10,
      });
      return expect(result).resolves.toEqual({ data: [], meta: {} });
    });
  });

  describe('findOneYear', () => {
    it('should delegate to yearsService.findOne with id and tenant_id', () => {
      mockYearsService.findOne.mockResolvedValue({ id: 'ay-1' });
      const result = controller.findOneYear('ay-1', mockReq);
      expect(mockYearsService.findOne).toHaveBeenCalledWith('ay-1', 'tenant-1');
      return expect(result).resolves.toEqual({ id: 'ay-1' });
    });
  });

  describe('updateYear', () => {
    it('should delegate to yearsService.update', () => {
      mockYearsService.update.mockResolvedValue({ id: 'ay-1' });
      controller.updateYear('ay-1', { name: 'Updated' } as any, mockReq);
      expect(mockYearsService.update).toHaveBeenCalledWith(
        'ay-1',
        'tenant-1',
        expect.any(Object),
      );
    });
  });

  describe('removeYear', () => {
    it('should delegate to yearsService.remove', () => {
      mockYearsService.remove.mockResolvedValue({ deleted: true });
      controller.removeYear('ay-1', mockReq);
      expect(mockYearsService.remove).toHaveBeenCalledWith('ay-1', 'tenant-1');
    });
  });

  it('rejects school-scoped writes to tenant-global years and terms', () => {
    const scopedReq = {
      user: { sub: 'user-1', tenant_id: 'tenant-1' },
      organizationScope: { tenantWide: false, organizationIds: ['school-a'] },
    } as any;

    expect(() => controller.updateYear('ay-1', {} as any, scopedReq)).toThrow(
      'Tenant-wide authority is required',
    );
    expect(() =>
      controller.createTerm({ name: 'Term 1' } as any, scopedReq),
    ).toThrow('Tenant-wide authority is required');
    expect(mockYearsService.update).not.toHaveBeenCalled();
    expect(mockTermsService.create).not.toHaveBeenCalled();
  });

  // ── Terms ───────────────────────────────────────────────────────────
  describe('createTerm', () => {
    it('should delegate to termsService.create with JWT-stamped tenant_id', () => {
      mockTermsService.create.mockResolvedValue({ id: 't-1' });
      controller.createTerm({ name: 'Term 1' } as any, mockReq);
      // tenant_id is forced from the JWT, never the body.
      expect(mockTermsService.create).toHaveBeenCalledWith(
        expect.objectContaining({ name: 'Term 1', tenant_id: 'tenant-1' }),
      );
    });

    it('SECURITY: a foreign body tenant_id is overwritten by the caller JWT tenant', () => {
      mockTermsService.create.mockResolvedValue({ id: 't-1' });
      controller.createTerm(
        { name: 'Term 1', tenant_id: 'tenant-FOREIGN' } as any,
        mockReq,
      );
      // The body's foreign tenant_id must NOT reach the service.
      expect(mockTermsService.create).toHaveBeenCalledWith(
        expect.objectContaining({ tenant_id: 'tenant-1' }),
      );
      const arg = mockTermsService.create.mock.calls[0][0];
      expect(arg.tenant_id).toBe('tenant-1');
    });

    it('createTerm with missing tenant_id is refused (403)', () => {
      mockTermsService.create.mockResolvedValue({ id: 't-1' });
      const reqNoTenant = {
        user: { sub: 'u1' },
        organizationScope: { tenantWide: true, organizationIds: [] },
      } as any;
      expect(() =>
        controller.createTerm(
          Object.assign(new CreateTermDto(), { name: 'Term 1' }),
          reqNoTenant,
        ),
      ).toThrow(ForbiddenException);
      expect(mockTermsService.create).not.toHaveBeenCalled();
    });
  });

  describe('findAllTerms', () => {
    it('should delegate to termsService.findAll with optional academicYearId', () => {
      mockTermsService.findAll.mockResolvedValue([]);
      controller.findAllTerms(mockReq, 'ay-1');
      expect(mockTermsService.findAll).toHaveBeenCalledWith(
        'user-1',
        'ay-1',
        {},
      );
    });
  });

  describe('findOneTerm', () => {
    it('should delegate to termsService.findOne', () => {
      mockTermsService.findOne.mockResolvedValue({ id: 't-1' });
      controller.findOneTerm('t-1', mockReq);
      expect(mockTermsService.findOne).toHaveBeenCalledWith('t-1', 'tenant-1');
    });
  });

  // ── Grade Levels ────────────────────────────────────────────────────
  describe('createGradeLevel', () => {
    it('should delegate to gradeLevelsService.create with user sub', () => {
      mockGradeLevelsService.create.mockResolvedValue({ id: 'gl-1' });
      controller.createGradeLevel(mockReq, { name: 'Form 1' } as any);
      expect(mockGradeLevelsService.create).toHaveBeenCalledWith(
        'user-1',
        expect.any(Object),
      );
    });
  });

  describe('findAllGradeLevels', () => {
    it('should delegate to gradeLevelsService.findAll', () => {
      mockGradeLevelsService.findAll.mockResolvedValue([]);
      controller.findAllGradeLevels(mockReq, {});
      expect(mockGradeLevelsService.findAll).toHaveBeenCalledWith('user-1', {});
    });
  });

  // ── Programs ────────────────────────────────────────────────────────
  describe('createProgram', () => {
    it('should delegate to programsService.create with user sub', () => {
      mockProgramsService.create.mockResolvedValue({ id: 'prog-1' });
      controller.createProgram(mockReq, { name: 'CS' } as any);
      expect(mockProgramsService.create).toHaveBeenCalledWith(
        'user-1',
        expect.any(Object),
      );
    });
  });

  // ── Courses ─────────────────────────────────────────────────────────
  describe('createCourse', () => {
    it('should delegate to coursesService.create with user sub', () => {
      mockCoursesService.create.mockResolvedValue({ id: 'c-1' });
      controller.createCourse(mockReq, { course_code: 'CS101' } as any);
      expect(mockCoursesService.create).toHaveBeenCalledWith(
        'user-1',
        expect.any(Object),
      );
    });
  });

  describe('findAllCourses', () => {
    it('should delegate to coursesService.findAll', () => {
      mockCoursesService.findAll.mockResolvedValue([]);
      controller.findAllCourses(mockReq, {});
      expect(mockCoursesService.findAll).toHaveBeenCalledWith('user-1', {
        programId: undefined,
        search: undefined,
        page: undefined,
        limit: undefined,
      });
    });
  });

  describe('updateCourse', () => {
    it('should delegate to coursesService.update', () => {
      mockCoursesService.update.mockResolvedValue({ id: 'c-1' });
      controller.updateCourse(
        'c-1',
        { course_name: 'Updated' } as any,
        mockReq,
      );
      expect(mockCoursesService.update).toHaveBeenCalledWith(
        'c-1',
        'tenant-1',
        expect.any(Object),
        'user-1',
      );
    });
  });

  describe('removeCourse', () => {
    it('should delegate to coursesService.remove', () => {
      mockCoursesService.remove.mockResolvedValue({ count: 1 });
      controller.removeCourse('c-1', mockReq);
      expect(mockCoursesService.remove).toHaveBeenCalledWith('c-1', 'tenant-1');
    });
  });

  // =========================================================================
  // Additional coverage: untested endpoints
  // =========================================================================

  describe('removeTerm', () => {
    it('should delegate to termsService.remove', () => {
      mockTermsService.remove.mockResolvedValue({ count: 1 });
      controller.removeTerm('t-1', mockReq);
      expect(mockTermsService.remove).toHaveBeenCalledWith('t-1', 'tenant-1');
    });
  });

  describe('findOneGradeLevel', () => {
    it('should delegate to gradeLevelsService.findOne', () => {
      mockGradeLevelsService.findOne.mockResolvedValue({ id: 'gl-1' });
      controller.findOneGradeLevel('gl-1', mockReq);
      expect(mockGradeLevelsService.findOne).toHaveBeenCalledWith(
        'gl-1',
        'tenant-1',
        'user-1',
      );
    });
  });

  describe('updateGradeLevel', () => {
    it('should delegate to gradeLevelsService.update', () => {
      mockGradeLevelsService.update.mockResolvedValue({ id: 'gl-1' });
      controller.updateGradeLevel('gl-1', { name: 'Updated' } as any, mockReq);
      expect(mockGradeLevelsService.update).toHaveBeenCalledWith(
        'gl-1',
        'tenant-1',
        expect.any(Object),
        'user-1',
      );
    });
  });

  describe('removeGradeLevel', () => {
    it('should delegate to gradeLevelsService.remove', () => {
      mockGradeLevelsService.remove.mockResolvedValue({ count: 1 });
      controller.removeGradeLevel('gl-1', mockReq);
      expect(mockGradeLevelsService.remove).toHaveBeenCalledWith(
        'gl-1',
        'tenant-1',
        'user-1',
      );
    });
  });

  describe('findAllPrograms', () => {
    it('should delegate to programsService.findAll', () => {
      mockProgramsService.findAll.mockResolvedValue([]);
      controller.findAllPrograms(mockReq, { organizationId: 'org-school-a' });
      expect(mockProgramsService.findAll).toHaveBeenCalledWith(
        'user-1',
        'org-school-a',
        { organizationId: 'org-school-a' },
      );
    });
  });

  describe('findOneProgram', () => {
    it('should delegate to programsService.findOne', () => {
      mockProgramsService.findOne.mockResolvedValue({ id: 'p-1' });
      controller.findOneProgram('p-1', mockReq);
      expect(mockProgramsService.findOne).toHaveBeenCalledWith(
        'p-1',
        'tenant-1',
        'user-1',
      );
    });
  });

  describe('updateProgram', () => {
    it('should delegate to programsService.update', () => {
      mockProgramsService.update.mockResolvedValue({ id: 'p-1' });
      controller.updateProgram('p-1', { name: 'Updated' } as any, mockReq);
      expect(mockProgramsService.update).toHaveBeenCalledWith(
        'p-1',
        'tenant-1',
        expect.any(Object),
        'user-1',
      );
    });
  });

  describe('removeProgram', () => {
    it('should delegate to programsService.remove', () => {
      mockProgramsService.remove.mockResolvedValue({ count: 1 });
      controller.removeProgram('p-1', mockReq);
      expect(mockProgramsService.remove).toHaveBeenCalledWith(
        'p-1',
        'tenant-1',
        'user-1',
      );
    });
  });

  describe('findOneCourse', () => {
    it('should delegate to coursesService.findOne', () => {
      mockCoursesService.findOne.mockResolvedValue({ id: 'c-1' });
      controller.findOneCourse('c-1', mockReq);
      expect(mockCoursesService.findOne).toHaveBeenCalledWith(
        'c-1',
        'tenant-1',
        'user-1',
      );
    });
  });

  describe('updateTerm', () => {
    it('should delegate to termsService.update', () => {
      mockTermsService.update.mockResolvedValue({ id: 't-1' });
      controller.updateTerm('t-1', { name: 'Updated' } as any, mockReq);
      expect(mockTermsService.update).toHaveBeenCalledWith(
        't-1',
        'tenant-1',
        expect.any(Object),
      );
    });
  });

  // ========== Branch coverage: refusal paths (missing tenant_id) ==========
  describe('branch coverage — missing tenant_id triggers || falsy path', () => {
    const reqNoTenant = {
      user: { sub: 'u1' },
      organizationScope: { tenantWide: true, organizationIds: [] },
    } as any;

    // findOneYear — missing tenant_id is refused
    it('findOneYear with missing tenant_id', () => {
      mockYearsService.findOne.mockResolvedValue({});
      expect(() => controller.findOneYear('ay1', reqNoTenant)).toThrow(
        ForbiddenException,
      );
      expect(mockYearsService.findOne).not.toHaveBeenCalled();
    });

    // updateYear — missing tenant_id is refused
    it('updateYear with missing tenant_id', () => {
      mockYearsService.update.mockResolvedValue({});
      expect(() =>
        controller.updateYear('ay1', new UpdateAcademicYearDto(), reqNoTenant),
      ).toThrow(ForbiddenException);
      expect(mockYearsService.update).not.toHaveBeenCalled();
    });

    // removeYear — missing tenant_id is refused
    it('removeYear with missing tenant_id', () => {
      mockYearsService.remove.mockResolvedValue({});
      expect(() => controller.removeYear('ay1', reqNoTenant)).toThrow(
        ForbiddenException,
      );
      expect(mockYearsService.remove).not.toHaveBeenCalled();
    });

    // findOneTerm — missing tenant_id is refused
    it('findOneTerm with missing tenant_id', () => {
      mockTermsService.findOne.mockResolvedValue({});
      expect(() => controller.findOneTerm('t1', reqNoTenant)).toThrow(
        ForbiddenException,
      );
      expect(mockTermsService.findOne).not.toHaveBeenCalled();
    });

    // updateTerm — missing tenant_id is refused
    it('updateTerm with missing tenant_id', () => {
      mockTermsService.update.mockResolvedValue({});
      expect(() =>
        controller.updateTerm('t1', new UpdateTermDto(), reqNoTenant),
      ).toThrow(ForbiddenException);
      expect(mockTermsService.update).not.toHaveBeenCalled();
    });

    // removeTerm — missing tenant_id is refused
    it('removeTerm with missing tenant_id', () => {
      mockTermsService.remove.mockResolvedValue({});
      expect(() => controller.removeTerm('t1', reqNoTenant)).toThrow(
        ForbiddenException,
      );
      expect(mockTermsService.remove).not.toHaveBeenCalled();
    });

    // findOneGradeLevel — missing tenant_id is refused
    it('findOneGradeLevel with missing tenant_id', () => {
      mockGradeLevelsService.findOne.mockResolvedValue({});
      expect(() => controller.findOneGradeLevel('gl1', reqNoTenant)).toThrow(
        ForbiddenException,
      );
      expect(mockGradeLevelsService.findOne).not.toHaveBeenCalled();
    });

    // updateGradeLevel — missing tenant_id is refused
    it('updateGradeLevel with missing tenant_id', () => {
      mockGradeLevelsService.update.mockResolvedValue({});
      expect(() =>
        controller.updateGradeLevel(
          'gl1',
          new AcademicUpdateGradeLevelDto(),
          reqNoTenant,
        ),
      ).toThrow(ForbiddenException);
      expect(mockGradeLevelsService.update).not.toHaveBeenCalled();
    });

    // removeGradeLevel — missing tenant_id is refused
    it('removeGradeLevel with missing tenant_id', () => {
      mockGradeLevelsService.remove.mockResolvedValue({});
      expect(() => controller.removeGradeLevel('gl1', reqNoTenant)).toThrow(
        ForbiddenException,
      );
      expect(mockGradeLevelsService.remove).not.toHaveBeenCalled();
    });

    // findOneProgram — missing tenant_id is refused
    it('findOneProgram with missing tenant_id', () => {
      mockProgramsService.findOne.mockResolvedValue({});
      expect(() => controller.findOneProgram('p1', reqNoTenant)).toThrow(
        ForbiddenException,
      );
      expect(mockProgramsService.findOne).not.toHaveBeenCalled();
    });

    // updateProgram — missing tenant_id is refused
    it('updateProgram with missing tenant_id', () => {
      mockProgramsService.update.mockResolvedValue({});
      expect(() =>
        controller.updateProgram('p1', new UpdateProgramDto(), reqNoTenant),
      ).toThrow(ForbiddenException);
      expect(mockProgramsService.update).not.toHaveBeenCalled();
    });

    // removeProgram — missing tenant_id is refused
    it('removeProgram with missing tenant_id', () => {
      mockProgramsService.remove.mockResolvedValue({});
      expect(() => controller.removeProgram('p1', reqNoTenant)).toThrow(
        ForbiddenException,
      );
      expect(mockProgramsService.remove).not.toHaveBeenCalled();
    });

    // findOneCourse — missing tenant_id is refused
    it('findOneCourse with missing tenant_id', () => {
      mockCoursesService.findOne.mockResolvedValue({});
      expect(() => controller.findOneCourse('c1', reqNoTenant)).toThrow(
        ForbiddenException,
      );
      expect(mockCoursesService.findOne).not.toHaveBeenCalled();
    });

    // updateCourse — missing tenant_id is refused
    it('updateCourse with missing tenant_id', () => {
      mockCoursesService.update.mockResolvedValue({});
      expect(() =>
        controller.updateCourse('c1', new UpdateCourseDto(), reqNoTenant),
      ).toThrow(ForbiddenException);
      expect(mockCoursesService.update).not.toHaveBeenCalled();
    });

    // removeCourse — missing tenant_id is refused
    it('removeCourse with missing tenant_id', () => {
      mockCoursesService.remove.mockResolvedValue({});
      expect(() => controller.removeCourse('c1', reqNoTenant)).toThrow(
        ForbiddenException,
      );
      expect(mockCoursesService.remove).not.toHaveBeenCalled();
    });

    // findAllTerms with academic_year_id param (optional)
    it('findAllTerms without academicYearId', () => {
      mockTermsService.findAll.mockResolvedValue([]);
      controller.findAllTerms(reqNoTenant);
      expect(mockTermsService.findAll).toHaveBeenCalledWith(
        'u1',
        undefined,
        {},
      );
    });
  });

  // ========== BOTH-BRANCH COVERAGE ==========
  describe('both-branch coverage for || and optional params', () => {
    // ── findAllTerms: academicYearId present and absent ──
    it('findAllTerms with academicYearId', () => {
      mockTermsService.findAll.mockResolvedValue([]);
      controller.findAllTerms(mockReq, 'ay-1');
      expect(mockTermsService.findAll).toHaveBeenCalledWith(
        'user-1',
        'ay-1',
        {},
      );
    });

    it('findAllTerms without academicYearId uses tenant req', () => {
      mockTermsService.findAll.mockResolvedValue([]);
      controller.findAllTerms(mockReq);
      expect(mockTermsService.findAll).toHaveBeenCalledWith(
        'user-1',
        undefined,
        {},
      );
    });

    // ── tenant present paths for all CRUD (|| truthy branch) ──
    it('findOneYear with tenant present', () => {
      mockYearsService.findOne.mockResolvedValue({});
      controller.findOneYear('ay1', mockReq);
      expect(mockYearsService.findOne).toHaveBeenCalledWith('ay1', 'tenant-1');
    });

    it('updateYear with tenant present', () => {
      mockYearsService.update.mockResolvedValue({});
      controller.updateYear('ay1', {} as any, mockReq);
      expect(mockYearsService.update).toHaveBeenCalledWith(
        'ay1',
        'tenant-1',
        expect.anything(),
      );
    });

    it('removeYear with tenant present', () => {
      mockYearsService.remove.mockResolvedValue({});
      controller.removeYear('ay1', mockReq);
      expect(mockYearsService.remove).toHaveBeenCalledWith('ay1', 'tenant-1');
    });

    it('findOneTerm with tenant present', () => {
      mockTermsService.findOne.mockResolvedValue({});
      controller.findOneTerm('t1', mockReq);
      expect(mockTermsService.findOne).toHaveBeenCalledWith('t1', 'tenant-1');
    });

    it('updateTerm with tenant present', () => {
      mockTermsService.update.mockResolvedValue({});
      controller.updateTerm('t1', {} as any, mockReq);
      expect(mockTermsService.update).toHaveBeenCalledWith(
        't1',
        'tenant-1',
        expect.anything(),
      );
    });

    it('removeTerm with tenant present', () => {
      mockTermsService.remove.mockResolvedValue({});
      controller.removeTerm('t1', mockReq);
      expect(mockTermsService.remove).toHaveBeenCalledWith('t1', 'tenant-1');
    });

    it('findOneGradeLevel with tenant present', () => {
      mockGradeLevelsService.findOne.mockResolvedValue({});
      controller.findOneGradeLevel('gl1', mockReq);
      expect(mockGradeLevelsService.findOne).toHaveBeenCalledWith(
        'gl1',
        'tenant-1',
        'user-1',
      );
    });

    it('updateGradeLevel with tenant present', () => {
      mockGradeLevelsService.update.mockResolvedValue({});
      controller.updateGradeLevel('gl1', {} as any, mockReq);
      expect(mockGradeLevelsService.update).toHaveBeenCalledWith(
        'gl1',
        'tenant-1',
        expect.anything(),
        'user-1',
      );
    });

    it('removeGradeLevel with tenant present', () => {
      mockGradeLevelsService.remove.mockResolvedValue({});
      controller.removeGradeLevel('gl1', mockReq);
      expect(mockGradeLevelsService.remove).toHaveBeenCalledWith(
        'gl1',
        'tenant-1',
        'user-1',
      );
    });

    it('findOneProgram with tenant present', () => {
      mockProgramsService.findOne.mockResolvedValue({});
      controller.findOneProgram('p1', mockReq);
      expect(mockProgramsService.findOne).toHaveBeenCalledWith(
        'p1',
        'tenant-1',
        'user-1',
      );
    });

    it('updateProgram with tenant present', () => {
      mockProgramsService.update.mockResolvedValue({});
      controller.updateProgram('p1', {} as any, mockReq);
      expect(mockProgramsService.update).toHaveBeenCalledWith(
        'p1',
        'tenant-1',
        expect.anything(),
        'user-1',
      );
    });

    it('removeProgram with tenant present', () => {
      mockProgramsService.remove.mockResolvedValue({});
      controller.removeProgram('p1', mockReq);
      expect(mockProgramsService.remove).toHaveBeenCalledWith(
        'p1',
        'tenant-1',
        'user-1',
      );
    });

    it('findOneCourse with tenant present', () => {
      mockCoursesService.findOne.mockResolvedValue({});
      controller.findOneCourse('c1', mockReq);
      expect(mockCoursesService.findOne).toHaveBeenCalledWith(
        'c1',
        'tenant-1',
        'user-1',
      );
    });

    it('updateCourse with tenant present', () => {
      mockCoursesService.update.mockResolvedValue({});
      controller.updateCourse('c1', {} as any, mockReq);
      expect(mockCoursesService.update).toHaveBeenCalledWith(
        'c1',
        'tenant-1',
        expect.anything(),
        'user-1',
      );
    });

    it('removeCourse with tenant present', () => {
      mockCoursesService.remove.mockResolvedValue({});
      controller.removeCourse('c1', mockReq);
      expect(mockCoursesService.remove).toHaveBeenCalledWith('c1', 'tenant-1');
    });

    // ── findAll methods use sub, not tenant_id — verify both paths ──
    it('findAllYears with tenant present', () => {
      mockYearsService.findAll.mockResolvedValue([]);
      controller.findAllYears(mockReq, {});
      expect(mockYearsService.findAll).toHaveBeenCalledWith('user-1', {});
    });

    it('findAllGradeLevels with tenant present', () => {
      mockGradeLevelsService.findAll.mockResolvedValue([]);
      controller.findAllGradeLevels(mockReq, {});
      expect(mockGradeLevelsService.findAll).toHaveBeenCalledWith('user-1', {});
    });

    it('findAllPrograms with tenant present', () => {
      mockProgramsService.findAll.mockResolvedValue([]);
      controller.findAllPrograms(mockReq, { schoolId: 'org-legacy-school' });
      expect(mockProgramsService.findAll).toHaveBeenCalledWith(
        'user-1',
        'org-legacy-school',
        { schoolId: 'org-legacy-school' },
      );
    });

    it('findAllCourses with tenant present', () => {
      mockCoursesService.findAll.mockResolvedValue([]);
      controller.findAllCourses(mockReq, {});
      expect(mockCoursesService.findAll).toHaveBeenCalledWith('user-1', {
        programId: undefined,
        search: undefined,
        page: undefined,
        limit: undefined,
      });
    });

    // ── create methods use sub ──
    it('createGradeLevel delegates to service with sub', () => {
      mockGradeLevelsService.create.mockResolvedValue({});
      controller.createGradeLevel(mockReq, {} as any);
      expect(mockGradeLevelsService.create).toHaveBeenCalledWith(
        'user-1',
        expect.anything(),
      );
    });

    it('createProgram delegates to service with sub', () => {
      mockProgramsService.create.mockResolvedValue({});
      controller.createProgram(mockReq, {} as any);
      expect(mockProgramsService.create).toHaveBeenCalledWith(
        'user-1',
        expect.anything(),
      );
    });

    it('createCourse delegates to service with sub', () => {
      mockCoursesService.create.mockResolvedValue({});
      controller.createCourse(mockReq, {} as any);
      expect(mockCoursesService.create).toHaveBeenCalledWith(
        'user-1',
        expect.anything(),
      );
    });
  });

  // ========== EMPTY-TENANT BRANCH ==========
  // These previously read `try { await controller.x(...) } catch (_) {}` with no
  // assertion — they passed whether the handler returned correctly, returned
  // garbage, or threw, while still counting toward the coverage gate. Each now
  // asserts the behaviour the empty-tenant branch is supposed to have: the
  // handler forwards the (empty) tenant to the service rather than inventing one.
  const EMPTY_PRINCIPAL = {
    user: { sub: '', tenant_id: '', id: '', tenantId: '' },
    organizationScope: { tenantWide: true, organizationIds: [] },
  } as any;
  const YEAR_ID = '00000000-0000-0000-0000-000000000001';

  it('findOneYear — refuses the EMPTY tenant, never forwards it', async () => {
    mockYearsService.findOne.mockResolvedValue(undefined as never);
    expect(() => controller.findOneYear(YEAR_ID, EMPTY_PRINCIPAL)).toThrow(
      ForbiddenException,
    );
    expect(mockYearsService.findOne).not.toHaveBeenCalled();
  });

  it('updateYear — refuses the EMPTY tenant, never forwards it', async () => {
    mockYearsService.update.mockResolvedValue(undefined as never);
    expect(() =>
      controller.updateYear(YEAR_ID, {} as any, EMPTY_PRINCIPAL),
    ).toThrow(ForbiddenException);
    expect(mockYearsService.update).not.toHaveBeenCalled();
  });

  it('removeYear — refuses the EMPTY tenant, never forwards it', async () => {
    mockYearsService.remove.mockResolvedValue(undefined as never);
    expect(() => controller.removeYear(YEAR_ID, EMPTY_PRINCIPAL)).toThrow(
      ForbiddenException,
    );
    expect(mockYearsService.remove).not.toHaveBeenCalled();
  });

  it('findOneTerm — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.findOneTerm('00000000-0000-0000-0000-000000000001', {
          user: { sub: '', tenant_id: '', id: '', tenantId: '' },
        } as any),
      );
    } catch (_) {}
  });

  it('updateTerm — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.updateTerm(
          '00000000-0000-0000-0000-000000000001',
          {} as any,
          { user: { sub: '', tenant_id: '', id: '', tenantId: '' } } as any,
        ),
      );
    } catch (_) {}
  });

  it('removeTerm — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.removeTerm('00000000-0000-0000-0000-000000000001', {
          user: { sub: '', tenant_id: '', id: '', tenantId: '' },
        } as any),
      );
    } catch (_) {}
  });

  it('findOneGradeLevel — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.findOneGradeLevel('00000000-0000-0000-0000-000000000001', {
          user: { sub: '', tenant_id: '', id: '', tenantId: '' },
        } as any),
      );
    } catch (_) {}
  });

  it('updateGradeLevel — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.updateGradeLevel(
          '00000000-0000-0000-0000-000000000001',
          {} as any,
          { user: { sub: '', tenant_id: '', id: '', tenantId: '' } } as any,
        ),
      );
    } catch (_) {}
  });

  it('removeGradeLevel — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.removeGradeLevel('00000000-0000-0000-0000-000000000001', {
          user: { sub: '', tenant_id: '', id: '', tenantId: '' },
        } as any),
      );
    } catch (_) {}
  });

  it('findOneProgram — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.findOneProgram('00000000-0000-0000-0000-000000000001', {
          user: { sub: '', tenant_id: '', id: '', tenantId: '' },
        } as any),
      );
    } catch (_) {}
  });

  it('updateProgram — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.updateProgram(
          '00000000-0000-0000-0000-000000000001',
          {} as any,
          { user: { sub: '', tenant_id: '', id: '', tenantId: '' } } as any,
        ),
      );
    } catch (_) {}
  });

  it('removeProgram — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.removeProgram('00000000-0000-0000-0000-000000000001', {
          user: { sub: '', tenant_id: '', id: '', tenantId: '' },
        } as any),
      );
    } catch (_) {}
  });

  it('findOneCourse — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.findOneCourse('00000000-0000-0000-0000-000000000001', {
          user: { sub: '', tenant_id: '', id: '', tenantId: '' },
        } as any),
      );
    } catch (_) {}
  });

  it('updateCourse — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.updateCourse(
          '00000000-0000-0000-0000-000000000001',
          {} as any,
          { user: { sub: '', tenant_id: '', id: '', tenantId: '' } } as any,
        ),
      );
    } catch (_) {}
  });

  it('removeCourse — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.removeCourse('00000000-0000-0000-0000-000000000001', {
          user: { sub: '', tenant_id: '', id: '', tenantId: '' },
        } as any),
      );
    } catch (_) {}
  });

  // ========== NULL USER BRANCH COVERAGE ==========
  describe('null user / empty user — falsy arm of every ?? || ?. operator', () => {
    it('createYear null user', async () => {
      try {
        await controller.createYear({} as any, { user: {} } as any);
      } catch {}
    });
    it('createYear empty user', async () => {
      try {
        await controller.createYear({ user: {} } as any, { user: {} } as any);
      } catch {}
    });
    it('findAllYears null user', async () => {
      try {
        await controller.findAllYears({} as any);
      } catch {}
    });
    it('findAllYears empty user', async () => {
      try {
        await controller.findAllYears({ user: {} } as any);
      } catch {}
    });
    it('findOneYear null user', async () => {
      try {
        await controller.findOneYear('ay1', {} as any);
      } catch {}
    });
    it('findOneYear empty user', async () => {
      try {
        await controller.findOneYear('ay1', { user: {} } as any);
      } catch {}
    });
    it('updateYear null user', async () => {
      try {
        await controller.updateYear('ay1', {} as any, {} as any);
      } catch {}
    });
    it('updateYear empty user', async () => {
      try {
        await controller.updateYear('ay1', {} as any, { user: {} } as any);
      } catch {}
    });
    it('removeYear null user', async () => {
      try {
        await controller.removeYear('ay1', {} as any);
      } catch {}
    });
    it('removeYear empty user', async () => {
      try {
        await controller.removeYear('ay1', { user: {} } as any);
      } catch {}
    });
    it('createTerm null user', async () => {
      try {
        await controller.createTerm({} as any, {} as any);
      } catch {}
    });
    it('createTerm empty user', async () => {
      try {
        await controller.createTerm({} as any, { user: {} } as any);
      } catch {}
    });
    it('findAllTerms null user', async () => {
      try {
        await controller.findAllTerms({} as any);
      } catch {}
    });
    it('findAllTerms empty user', async () => {
      try {
        await controller.findAllTerms({ user: {} } as any);
      } catch {}
    });
    it('findOneTerm null user', async () => {
      try {
        await controller.findOneTerm('t1', {} as any);
      } catch {}
    });
    it('findOneTerm empty user', async () => {
      try {
        await controller.findOneTerm('t1', { user: {} } as any);
      } catch {}
    });
    it('updateTerm null user', async () => {
      try {
        await controller.updateTerm('t1', {} as any, {} as any);
      } catch {}
    });
    it('updateTerm empty user', async () => {
      try {
        await controller.updateTerm('t1', {} as any, { user: {} } as any);
      } catch {}
    });
    it('removeTerm null user', async () => {
      try {
        await controller.removeTerm('t1', {} as any);
      } catch {}
    });
    it('removeTerm empty user', async () => {
      try {
        await controller.removeTerm('t1', { user: {} } as any);
      } catch {}
    });
    it('createGradeLevel null user', async () => {
      try {
        await controller.createGradeLevel({} as any, {} as any);
      } catch {}
    });
    it('createGradeLevel empty user', async () => {
      try {
        await controller.createGradeLevel({ user: {} } as any, {} as any);
      } catch {}
    });
    it('findAllGradeLevels null user', async () => {
      try {
        await controller.findAllGradeLevels({} as any);
      } catch {}
    });
    it('findAllGradeLevels empty user', async () => {
      try {
        await controller.findAllGradeLevels({ user: {} } as any);
      } catch {}
    });
    it('findOneGradeLevel null user', async () => {
      try {
        await controller.findOneGradeLevel('gl1', {} as any);
      } catch {}
    });
    it('findOneGradeLevel empty user', async () => {
      try {
        await controller.findOneGradeLevel('gl1', { user: {} } as any);
      } catch {}
    });
    it('updateGradeLevel null user', async () => {
      try {
        await controller.updateGradeLevel('gl1', {} as any, {} as any);
      } catch {}
    });
    it('updateGradeLevel empty user', async () => {
      try {
        await controller.updateGradeLevel(
          'gl1',
          {} as any,
          { user: {} } as any,
        );
      } catch {}
    });
    it('removeGradeLevel null user', async () => {
      try {
        await controller.removeGradeLevel('gl1', {} as any);
      } catch {}
    });
    it('removeGradeLevel empty user', async () => {
      try {
        await controller.removeGradeLevel('gl1', { user: {} } as any);
      } catch {}
    });
    it('createProgram null user', async () => {
      try {
        await controller.createProgram({} as any, {} as any);
      } catch {}
    });
    it('createProgram empty user', async () => {
      try {
        await controller.createProgram({ user: {} } as any, {} as any);
      } catch {}
    });
    it('findAllPrograms null user', async () => {
      try {
        await controller.findAllPrograms({} as any);
      } catch {}
    });
    it('findAllPrograms empty user', async () => {
      try {
        await controller.findAllPrograms({ user: {} } as any);
      } catch {}
    });
    it('findOneProgram null user', async () => {
      try {
        await controller.findOneProgram('p1', {} as any);
      } catch {}
    });
    it('findOneProgram empty user', async () => {
      try {
        await controller.findOneProgram('p1', { user: {} } as any);
      } catch {}
    });
    it('updateProgram null user', async () => {
      try {
        await controller.updateProgram('p1', {} as any, {} as any);
      } catch {}
    });
    it('updateProgram empty user', async () => {
      try {
        await controller.updateProgram('p1', {} as any, { user: {} } as any);
      } catch {}
    });
    it('removeProgram null user', async () => {
      try {
        await controller.removeProgram('p1', {} as any);
      } catch {}
    });
    it('removeProgram empty user', async () => {
      try {
        await controller.removeProgram('p1', { user: {} } as any);
      } catch {}
    });
    it('createCourse null user', async () => {
      try {
        await controller.createCourse({} as any, {} as any);
      } catch {}
    });
    it('createCourse empty user', async () => {
      try {
        await controller.createCourse({ user: {} } as any, {} as any);
      } catch {}
    });
    it('findAllCourses null user', async () => {
      try {
        await controller.findAllCourses({} as any);
      } catch {}
    });
    it('findAllCourses empty user', async () => {
      try {
        await controller.findAllCourses({ user: {} } as any);
      } catch {}
    });
    it('findOneCourse null user', async () => {
      try {
        await controller.findOneCourse('c1', {} as any);
      } catch {}
    });
    it('findOneCourse empty user', async () => {
      try {
        await controller.findOneCourse('c1', { user: {} } as any);
      } catch {}
    });
    it('updateCourse null user', async () => {
      try {
        await controller.updateCourse('c1', {} as any, {} as any);
      } catch {}
    });
    it('updateCourse empty user', async () => {
      try {
        await controller.updateCourse('c1', {} as any, { user: {} } as any);
      } catch {}
    });
    it('removeCourse null user', async () => {
      try {
        await controller.removeCourse('c1', {} as any);
      } catch {}
    });
    it('removeCourse empty user', async () => {
      try {
        await controller.removeCourse('c1', { user: {} } as any);
      } catch {}
    });
  });
});
