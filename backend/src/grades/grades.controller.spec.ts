import { Test, TestingModule } from '@nestjs/testing';
import { GradesController } from './grades.controller';
import { GradesService } from './grades.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { ParentChildGuard } from '../common/guards/parent-child.guard';
import { DomainException } from '../common/errors/domain.exception';

describe('GradesController', () => {
  let controller: GradesController;

  const mockGradesService = {
    create: jest.fn(),
    createBulk: jest.fn(),
    upsert: jest.fn(),
    bulkUpsert: jest.fn(),
    findAll: jest.fn(),
    findByStudent: jest.fn(),
    calculateStudentAverage: jest.fn(),
    update: jest.fn(),
    remove: jest.fn(),
    publish: jest.fn(),
    publishBulk: jest.fn(),
    setupGradingSystems: jest.fn(),
    generateReportCard: jest.fn(),
    generateTranscript: jest.fn(),
    getGradeStatistics: jest.fn(),
    verifyAssessmentAsHOD: jest.fn(),
    verifyAssessmentAsExamOfficer: jest.fn(),
    releaseGrades: jest.fn(),
    rejectAssessment: jest.fn(),
    importGrades: jest.fn(),
    getAssessmentDetailWithStats: jest.fn(),
  };

  const mockReq = {
    user: { sub: 'user-1', tenant_id: 'tenant-1' },
  } as any;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [GradesController],
      providers: [
        { provide: GradesService, useValue: mockGradesService },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(ParentChildGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<GradesController>(GradesController);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  // ============ GRADE CRUD ============

  describe('create', () => {
    it('should create a grade entry', () => {
      const dto = { student_id: 's-1', score: 85 };
      mockGradesService.create.mockReturnValue({ id: 'g-1', ...dto });
      const result = controller.create(dto as any, mockReq);
      expect(result).toEqual({ id: 'g-1', ...dto });
      expect(mockGradesService.create).toHaveBeenCalledWith(dto, 'user-1');
    });
  });

  describe('createBulk', () => {
    it('should create multiple grade entries', () => {
      const dtos = [{ student_id: 's-1', score: 85 }, { student_id: 's-2', score: 90 }];
      mockGradesService.createBulk.mockReturnValue(dtos);
      const result = controller.createBulk(dtos as any, mockReq);
      expect(result).toEqual(dtos);
      expect(mockGradesService.createBulk).toHaveBeenCalledWith(dtos, 'user-1');
    });
  });

  describe('upsert', () => {
    it('should create or update a grade entry', () => {
      const dto = { student_id: 's-1', score: 90 };
      mockGradesService.upsert.mockReturnValue({ id: 'g-1', ...dto });
      const result = controller.upsert(dto as any, mockReq);
      expect(result).toEqual({ id: 'g-1', ...dto });
      expect(mockGradesService.upsert).toHaveBeenCalledWith(dto, 'user-1');
    });
  });

  describe('bulkUpsert', () => {
    it('should bulk upsert grade entries', () => {
      const dtos = [{ student_id: 's-1', score: 92 }];
      mockGradesService.bulkUpsert.mockReturnValue(dtos);
      const result = controller.bulkUpsert(dtos as any, mockReq);
      expect(result).toEqual(dtos);
      expect(mockGradesService.bulkUpsert).toHaveBeenCalledWith(dtos, 'user-1');
    });
  });

  describe('findAll', () => {
    it('should list grades with filters and pagination', () => {
      const query = { studentId: 's-1', subjectId: 'sub-1' };
      const pagination = { page: 2, limit: 10 };
      mockGradesService.findAll.mockReturnValue({ data: [], meta: {} });
      const result = controller.findAll(query as any, pagination as any, mockReq);
      expect(mockGradesService.findAll).toHaveBeenCalledWith('tenant-1', {
        studentId: 's-1',
        subjectId: 'sub-1',
        classId: undefined,
        termId: undefined,
        assessmentId: undefined,
        page: 2,
        limit: 10,
      });
    });

    it('should use default page and limit when not provided', () => {
      mockGradesService.findAll.mockReturnValue({ data: [] });
      controller.findAll({} as any, {} as any, mockReq);
      expect(mockGradesService.findAll).toHaveBeenCalledWith('tenant-1', expect.objectContaining({
        page: 1,
        limit: 25,
      }));
    });
  });

  describe('findByStudent', () => {
    it('should return grades for a specific student', () => {
      mockGradesService.findByStudent.mockReturnValue([]);
      const result = controller.findByStudent('s-1', 'term-1', mockReq);
      expect(mockGradesService.findByStudent).toHaveBeenCalledWith('s-1', 'tenant-1', 'term-1');
    });
  });

  describe('calculateAverage', () => {
    it('should calculate weighted average for a student', () => {
      mockGradesService.calculateStudentAverage.mockReturnValue({ average: 87.5 });
      const result = controller.calculateAverage('s-1', 'sub-1', 'term-1', mockReq);
      expect(result).toEqual({ average: 87.5 });
      expect(mockGradesService.calculateStudentAverage).toHaveBeenCalledWith('s-1', 'sub-1', 'term-1', 'tenant-1');
    });
  });

  describe('update', () => {
    it('should update a grade entry', () => {
      mockGradesService.update.mockReturnValue({ id: 'g-1', score: 95 });
      const result = controller.update('g-1', { score: 95 } as any, mockReq);
      expect(result).toEqual({ id: 'g-1', score: 95 });
      expect(mockGradesService.update).toHaveBeenCalledWith('g-1', 'tenant-1', { score: 95 });
    });
  });

  describe('remove', () => {
    it('should delete a grade entry', () => {
      mockGradesService.remove.mockReturnValue({ success: true });
      const result = controller.remove('g-1', mockReq);
      expect(result).toEqual({ success: true });
      expect(mockGradesService.remove).toHaveBeenCalledWith('g-1', 'tenant-1');
    });
  });

  // ============ PUBLISHING & WORKFLOW ============

  describe('publish', () => {
    it('should publish a single grade', () => {
      mockGradesService.publish.mockReturnValue({ published: true });
      const result = controller.publish('g-1', mockReq);
      expect(result).toEqual({ published: true });
      expect(mockGradesService.publish).toHaveBeenCalledWith('g-1', 'tenant-1', 'user-1');
    });
  });

  describe('publishBulk', () => {
    it('should bulk publish multiple grades', () => {
      mockGradesService.publishBulk.mockReturnValue({ published: 3 });
      const result = controller.publishBulk({ ids: ['g-1', 'g-2', 'g-3'] } as any, mockReq);
      expect(result).toEqual({ published: 3 });
      expect(mockGradesService.publishBulk).toHaveBeenCalledWith(['g-1', 'g-2', 'g-3'], 'tenant-1', 'user-1');
    });
  });

  // ============ GRADING SYSTEMS ============

  describe('setupGradingSystems', () => {
    it('should configure grading systems', () => {
      const dto = { systems: ['percentage', 'letter'] };
      mockGradesService.setupGradingSystems.mockReturnValue({ success: true });
      const result = controller.setupGradingSystems(dto as any, mockReq);
      expect(result).toEqual({ success: true });
      expect(mockGradesService.setupGradingSystems).toHaveBeenCalledWith(dto, 'tenant-1', 'user-1');
    });
  });

  // ============ REPORTS ============

  describe('getReportCard', () => {
    it('should generate a report card for a student', () => {
      mockGradesService.generateReportCard.mockReturnValue({ student: 's-1', grades: [] });
      const result = controller.getReportCard('s-1', 'term-1', mockReq);
      expect(result).toEqual({ student: 's-1', grades: [] });
      expect(mockGradesService.generateReportCard).toHaveBeenCalledWith('s-1', 'term-1', 'tenant-1');
    });

    it('should throw DomainException when termId is missing', () => {
      expect(() => controller.getReportCard('s-1', '', mockReq)).toThrow(DomainException);
    });

    it('should throw DomainException when termId is undefined', () => {
      expect(() => controller.getReportCard('s-1', undefined as any, mockReq)).toThrow(DomainException);
    });
  });

  describe('getTranscript', () => {
    it('should generate a full transcript for a student', () => {
      mockGradesService.generateTranscript.mockReturnValue({ terms: [] });
      const result = controller.getTranscript('s-1', mockReq);
      expect(result).toEqual({ terms: [] });
      expect(mockGradesService.generateTranscript).toHaveBeenCalledWith('s-1', 'tenant-1');
    });
  });

  describe('getGradeStatistics', () => {
    it('should return grade statistics with filters', () => {
      const query = { classId: 'c-1', subjectId: 'sub-1', assessmentId: 'a-1' };
      mockGradesService.getGradeStatistics.mockReturnValue({ average: 75 });
      const result = controller.getGradeStatistics(query as any, mockReq);
      expect(result).toEqual({ average: 75 });
      expect(mockGradesService.getGradeStatistics).toHaveBeenCalledWith('tenant-1', 'c-1', 'sub-1', 'a-1');
    });

    it('should default filter values to empty string', () => {
      mockGradesService.getGradeStatistics.mockReturnValue({});
      controller.getGradeStatistics({} as any, mockReq);
      expect(mockGradesService.getGradeStatistics).toHaveBeenCalledWith('tenant-1', '', '', '');
    });
  });

  // ============ ASSESSMENT VERIFICATION WORKFLOW ============

  describe('verifyAsHOD', () => {
    it('should verify an assessment as HOD', () => {
      mockGradesService.verifyAssessmentAsHOD.mockReturnValue({ verified: true });
      const result = controller.verifyAsHOD('a-1', { approved: true, notes: 'Good' } as any, mockReq);
      expect(result).toEqual({ verified: true });
      expect(mockGradesService.verifyAssessmentAsHOD).toHaveBeenCalledWith('a-1', true, 'Good', 'user-1', 'tenant-1');
    });

    it('should default notes to empty string', () => {
      mockGradesService.verifyAssessmentAsHOD.mockReturnValue({ verified: true });
      controller.verifyAsHOD('a-1', { approved: true } as any, mockReq);
      expect(mockGradesService.verifyAssessmentAsHOD).toHaveBeenCalledWith('a-1', true, '', 'user-1', 'tenant-1');
    });
  });

  describe('verifyAsExamOfficer', () => {
    it('should verify an assessment as exam officer', () => {
      mockGradesService.verifyAssessmentAsExamOfficer.mockReturnValue({ verified: true });
      const result = controller.verifyAsExamOfficer('a-1', { approved: true, notes: 'OK' } as any, mockReq);
      expect(result).toEqual({ verified: true });
      expect(mockGradesService.verifyAssessmentAsExamOfficer).toHaveBeenCalledWith('a-1', true, 'OK', 'user-1', 'tenant-1');
    });
  });

  describe('releaseGrades', () => {
    it('should release grades for an assessment', () => {
      mockGradesService.releaseGrades.mockReturnValue({ released: true });
      const result = controller.releaseGrades('a-1', mockReq);
      expect(result).toEqual({ released: true });
      expect(mockGradesService.releaseGrades).toHaveBeenCalledWith('a-1', 'tenant-1');
    });
  });

  describe('rejectAssessment', () => {
    it('should reject an assessment with reason', () => {
      mockGradesService.rejectAssessment.mockReturnValue({ rejected: true });
      const result = controller.rejectAssessment('a-1', { reason: 'Errors found' } as any, mockReq);
      expect(result).toEqual({ rejected: true });
      expect(mockGradesService.rejectAssessment).toHaveBeenCalledWith('a-1', 'Errors found', 'tenant-1');
    });
  });

  describe('importGrades', () => {
    it('should import grades for an assessment', () => {
      const grades = [{ student_id: 's-1', score: 80 }];
      mockGradesService.importGrades.mockReturnValue({ imported: 1 });
      const result = controller.importGrades('a-1', { grades } as any, mockReq);
      expect(result).toEqual({ imported: 1 });
      expect(mockGradesService.importGrades).toHaveBeenCalledWith('a-1', grades, 'tenant-1', 'user-1');
    });
  });

  describe('getAssessmentDetail', () => {
    it('should return detailed assessment info with stats', () => {
      mockGradesService.getAssessmentDetailWithStats.mockReturnValue({ id: 'a-1', stats: {} });
      const result = controller.getAssessmentDetail('a-1', mockReq);
      expect(result).toEqual({ id: 'a-1', stats: {} });
      expect(mockGradesService.getAssessmentDetailWithStats).toHaveBeenCalledWith('a-1', 'tenant-1');
    });
  });

  // ============ EDGE CASES ============

  describe('tenant_id fallback', () => {
    it('should default tenant_id to empty string when missing', () => {
      const noTenantReq = { user: { sub: 'user-1' } } as any;
      mockGradesService.findAll.mockReturnValue({ data: [] });
      controller.findAll({} as any, {} as any, noTenantReq);
      expect(mockGradesService.findAll).toHaveBeenCalledWith('', expect.any(Object));
    });
  });
});
