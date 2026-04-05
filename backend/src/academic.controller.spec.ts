import { Test, TestingModule } from '@nestjs/testing';
import { AcademicController } from './academic.controller';
import { AcademicYearsService } from './academic/academic-years.service';
import { TermsService } from './academic/terms.service';
import { GradeLevelsService } from './academic/grade-levels.service';
import { CoursesService } from './academic/courses.service';
import { ProgramsService } from './academic/programs.service';
import { SupabaseGuard } from './auth/supabase.guard';
import { RolesGuard } from './auth/roles.guard';

describe('AcademicController', () => {
  let controller: AcademicController;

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

  const mockProgramsService = {
    create: jest.fn(),
    findAll: jest.fn(),
    findOne: jest.fn(),
    update: jest.fn(),
    remove: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [AcademicController],
      providers: [
        { provide: AcademicYearsService, useValue: mockYearsService },
        { provide: TermsService, useValue: mockTermsService },
        { provide: GradeLevelsService, useValue: mockGradeLevelsService },
        { provide: CoursesService, useValue: mockCoursesService },
        { provide: ProgramsService, useValue: mockProgramsService },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<AcademicController>(AcademicController);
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

  const mockReq = { user: { sub: 'user-1', tenant_id: 'tenant-1' } } as any;

  // ── Academic Years ──────────────────────────────────────────────────
  describe('createYear', () => {
    it('should delegate to yearsService.create', () => {
      mockYearsService.create.mockResolvedValue({ id: 'ay-1' });
      const result = controller.createYear({ name: '2025' } as any);
      expect(mockYearsService.create).toHaveBeenCalled();
      return expect(result).resolves.toEqual({ id: 'ay-1' });
    });
  });

  describe('findAllYears', () => {
    it('should delegate to yearsService.findAll with user sub', () => {
      mockYearsService.findAll.mockResolvedValue([]);
      const result = controller.findAllYears(mockReq);
      expect(mockYearsService.findAll).toHaveBeenCalledWith('user-1');
      return expect(result).resolves.toEqual([]);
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
      expect(mockYearsService.update).toHaveBeenCalledWith('ay-1', 'tenant-1', expect.any(Object));
    });
  });

  describe('removeYear', () => {
    it('should delegate to yearsService.remove', () => {
      mockYearsService.remove.mockResolvedValue({ deleted: true });
      controller.removeYear('ay-1', mockReq);
      expect(mockYearsService.remove).toHaveBeenCalledWith('ay-1', 'tenant-1');
    });
  });

  // ── Terms ───────────────────────────────────────────────────────────
  describe('createTerm', () => {
    it('should delegate to termsService.create', () => {
      mockTermsService.create.mockResolvedValue({ id: 't-1' });
      controller.createTerm({ name: 'Term 1' } as any);
      expect(mockTermsService.create).toHaveBeenCalled();
    });
  });

  describe('findAllTerms', () => {
    it('should delegate to termsService.findAll with optional academicYearId', () => {
      mockTermsService.findAll.mockResolvedValue([]);
      controller.findAllTerms(mockReq, 'ay-1');
      expect(mockTermsService.findAll).toHaveBeenCalledWith('user-1', 'ay-1');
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
      expect(mockGradeLevelsService.create).toHaveBeenCalledWith('user-1', expect.any(Object));
    });
  });

  describe('findAllGradeLevels', () => {
    it('should delegate to gradeLevelsService.findAll', () => {
      mockGradeLevelsService.findAll.mockResolvedValue([]);
      controller.findAllGradeLevels(mockReq);
      expect(mockGradeLevelsService.findAll).toHaveBeenCalledWith('user-1');
    });
  });

  // ── Programs ────────────────────────────────────────────────────────
  describe('createProgram', () => {
    it('should delegate to programsService.create with user sub', () => {
      mockProgramsService.create.mockResolvedValue({ id: 'prog-1' });
      controller.createProgram(mockReq, { name: 'CS' } as any);
      expect(mockProgramsService.create).toHaveBeenCalledWith('user-1', expect.any(Object));
    });
  });

  // ── Courses ─────────────────────────────────────────────────────────
  describe('createCourse', () => {
    it('should delegate to coursesService.create with user sub', () => {
      mockCoursesService.create.mockResolvedValue({ id: 'c-1' });
      controller.createCourse(mockReq, { course_code: 'CS101' } as any);
      expect(mockCoursesService.create).toHaveBeenCalledWith('user-1', expect.any(Object));
    });
  });

  describe('findAllCourses', () => {
    it('should delegate to coursesService.findAll', () => {
      mockCoursesService.findAll.mockResolvedValue([]);
      controller.findAllCourses(mockReq);
      expect(mockCoursesService.findAll).toHaveBeenCalledWith('user-1');
    });
  });

  describe('updateCourse', () => {
    it('should delegate to coursesService.update', () => {
      mockCoursesService.update.mockResolvedValue({ id: 'c-1' });
      controller.updateCourse('c-1', { course_name: 'Updated' } as any, mockReq);
      expect(mockCoursesService.update).toHaveBeenCalledWith('c-1', 'tenant-1', expect.any(Object));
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
      expect(mockGradeLevelsService.findOne).toHaveBeenCalledWith('gl-1', 'tenant-1');
    });
  });

  describe('updateGradeLevel', () => {
    it('should delegate to gradeLevelsService.update', () => {
      mockGradeLevelsService.update.mockResolvedValue({ id: 'gl-1' });
      controller.updateGradeLevel('gl-1', { name: 'Updated' } as any, mockReq);
      expect(mockGradeLevelsService.update).toHaveBeenCalledWith('gl-1', 'tenant-1', expect.any(Object));
    });
  });

  describe('removeGradeLevel', () => {
    it('should delegate to gradeLevelsService.remove', () => {
      mockGradeLevelsService.remove.mockResolvedValue({ count: 1 });
      controller.removeGradeLevel('gl-1', mockReq);
      expect(mockGradeLevelsService.remove).toHaveBeenCalledWith('gl-1', 'tenant-1');
    });
  });

  describe('findAllPrograms', () => {
    it('should delegate to programsService.findAll', () => {
      mockProgramsService.findAll.mockResolvedValue([]);
      controller.findAllPrograms(mockReq);
      expect(mockProgramsService.findAll).toHaveBeenCalledWith('user-1');
    });
  });

  describe('findOneProgram', () => {
    it('should delegate to programsService.findOne', () => {
      mockProgramsService.findOne.mockResolvedValue({ id: 'p-1' });
      controller.findOneProgram('p-1', mockReq);
      expect(mockProgramsService.findOne).toHaveBeenCalledWith('p-1', 'tenant-1');
    });
  });

  describe('updateProgram', () => {
    it('should delegate to programsService.update', () => {
      mockProgramsService.update.mockResolvedValue({ id: 'p-1' });
      controller.updateProgram('p-1', { name: 'Updated' } as any, mockReq);
      expect(mockProgramsService.update).toHaveBeenCalledWith('p-1', 'tenant-1', expect.any(Object));
    });
  });

  describe('removeProgram', () => {
    it('should delegate to programsService.remove', () => {
      mockProgramsService.remove.mockResolvedValue({ count: 1 });
      controller.removeProgram('p-1', mockReq);
      expect(mockProgramsService.remove).toHaveBeenCalledWith('p-1', 'tenant-1');
    });
  });

  describe('findOneCourse', () => {
    it('should delegate to coursesService.findOne', () => {
      mockCoursesService.findOne.mockResolvedValue({ id: 'c-1' });
      controller.findOneCourse('c-1', mockReq);
      expect(mockCoursesService.findOne).toHaveBeenCalledWith('c-1', 'tenant-1');
    });
  });

  describe('updateTerm', () => {
    it('should delegate to termsService.update', () => {
      mockTermsService.update.mockResolvedValue({ id: 't-1' });
      controller.updateTerm('t-1', { name: 'Updated' } as any, mockReq);
      expect(mockTermsService.update).toHaveBeenCalledWith('t-1', 'tenant-1', expect.any(Object));
    });
  });
});
