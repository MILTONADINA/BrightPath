import { Test, TestingModule } from '@nestjs/testing';
import { AssessmentsController } from './assessments.controller';
import { GradesService } from '../grades.service';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { RolesGuard } from '../../auth/roles.guard';

describe('AssessmentsController', () => {
  let controller: AssessmentsController;

  const mockGradesService = {
    findAllAssessments: jest.fn(),
    findAssessmentById: jest.fn(),
    createAssessment: jest.fn(),
    updateAssessment: jest.fn(),
    deleteAssessment: jest.fn(),
    getAssessmentResults: jest.fn(),
    submitAssessmentResult: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [AssessmentsController],
      providers: [
        {
          provide: GradesService,
          useValue: mockGradesService,
        },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<AssessmentsController>(AssessmentsController);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});
