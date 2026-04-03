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
});
