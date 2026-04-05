import { Test, TestingModule } from '@nestjs/testing';
import { ExamsController } from './exams.controller';
import { ExamsService } from './exams.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

describe('ExamsController', () => {
  let controller: ExamsController;

  const mockExamsService = {
    createSession: jest.fn(),
    findAllSessions: jest.fn(),
    findOneSession: jest.fn(),
    updateSession: jest.fn(),
    getStatistics: jest.fn(),
    createTimetableEntry: jest.fn(),
    getTimetable: jest.fn(),
    generateSeating: jest.fn(),
    getSeating: jest.fn(),
    getStudentSeating: jest.fn(),
    assignInvigilator: jest.fn(),
    getInvigilatorAssignments: jest.fn(),
    getStaffSchedule: jest.fn(),
    getTerms: jest.fn(),
    getClasses: jest.fn(),
    getSubjects: jest.fn(),
    getClassSections: jest.fn(),
    getGradeCompleteness: jest.fn(),
    getMissingGrades: jest.fn(),
    getExamReportStats: jest.fn(),
    generatePdfReport: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [ExamsController],
      providers: [
        { provide: ExamsService, useValue: mockExamsService },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<ExamsController>(ExamsController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  const mockReq = { user: { sub: 'user-1', tenant_id: 'tenant-1' } } as any;

  describe('createSession', () => {
    it('should delegate to examsService.createSession', () => {
      mockExamsService.createSession.mockResolvedValue({ id: 'es-1' });
      const result = controller.createSession({ name: 'Midterm' } as any, mockReq);
      expect(mockExamsService.createSession).toHaveBeenCalledWith(expect.any(Object), 'user-1');
      return expect(result).resolves.toEqual({ id: 'es-1' });
    });
  });

  describe('findAllSessions', () => {
    it('should delegate to examsService.findAllSessions with tenant_id', () => {
      mockExamsService.findAllSessions.mockResolvedValue([]);
      controller.findAllSessions(mockReq, { academic_year_id: 'ay-1' } as any);
      expect(mockExamsService.findAllSessions).toHaveBeenCalledWith('tenant-1', 'ay-1');
    });
  });

  describe('findOneSession', () => {
    it('should delegate to examsService.findOneSession', () => {
      mockExamsService.findOneSession.mockResolvedValue({ id: 'es-1' });
      controller.findOneSession('es-1', mockReq);
      expect(mockExamsService.findOneSession).toHaveBeenCalledWith('es-1', 'tenant-1');
    });
  });

  describe('updateSession', () => {
    it('should delegate to examsService.updateSession', () => {
      mockExamsService.updateSession.mockResolvedValue({ id: 'es-1' });
      controller.updateSession('es-1', { name: 'Updated' } as any, mockReq);
      expect(mockExamsService.updateSession).toHaveBeenCalledWith('es-1', 'tenant-1', expect.any(Object));
    });
  });

  describe('getStatistics', () => {
    it('should delegate to examsService.getStatistics', () => {
      mockExamsService.getStatistics.mockResolvedValue({ average: 75 });
      controller.getStatistics('es-1', mockReq);
      expect(mockExamsService.getStatistics).toHaveBeenCalledWith('es-1', 'tenant-1');
    });
  });

  describe('createTimetableEntry', () => {
    it('should delegate to examsService.createTimetableEntry', () => {
      mockExamsService.createTimetableEntry.mockResolvedValue({ id: 'tt-1' });
      controller.createTimetableEntry({ subject: 'Math' } as any, mockReq);
      expect(mockExamsService.createTimetableEntry).toHaveBeenCalledWith(expect.any(Object), 'tenant-1');
    });
  });

  describe('getTimetable', () => {
    it('should delegate to examsService.getTimetable', () => {
      mockExamsService.getTimetable.mockResolvedValue([]);
      controller.getTimetable('es-1', mockReq);
      expect(mockExamsService.getTimetable).toHaveBeenCalledWith('es-1', 'tenant-1');
    });
  });

  describe('generateSeating', () => {
    it('should delegate to examsService.generateSeating', () => {
      mockExamsService.generateSeating.mockResolvedValue({ seats: [] });
      controller.generateSeating({ exam_timetable_entry_id: 'tt-1' } as any);
      expect(mockExamsService.generateSeating).toHaveBeenCalled();
    });
  });

  describe('getTerms', () => {
    it('should delegate to examsService.getTerms', () => {
      mockExamsService.getTerms.mockResolvedValue([]);
      controller.getTerms(mockReq);
      expect(mockExamsService.getTerms).toHaveBeenCalledWith('tenant-1');
    });
  });

  describe('getClasses', () => {
    it('should delegate to examsService.getClasses', () => {
      mockExamsService.getClasses.mockResolvedValue([]);
      controller.getClasses(mockReq);
      expect(mockExamsService.getClasses).toHaveBeenCalledWith('tenant-1');
    });
  });

  describe('getGradeCompleteness', () => {
    it('should delegate to examsService.getGradeCompleteness', () => {
      mockExamsService.getGradeCompleteness.mockResolvedValue({});
      controller.getGradeCompleteness(mockReq, { term_id: 't-1' } as any);
      expect(mockExamsService.getGradeCompleteness).toHaveBeenCalledWith('tenant-1', 't-1');
    });
  });

  describe('getExamReportStats', () => {
    it('should delegate to examsService.getExamReportStats', () => {
      mockExamsService.getExamReportStats.mockResolvedValue({});
      controller.getExamReportStats(mockReq, { term_id: 't-1', class_id: 'c-1', subject_id: 's-1' } as any);
      expect(mockExamsService.getExamReportStats).toHaveBeenCalledWith('tenant-1', 't-1', 'c-1', 's-1');
    });
  });

  describe('generatePdfReport', () => {
    it('should delegate to examsService.generatePdfReport', () => {
      mockExamsService.generatePdfReport.mockResolvedValue({ url: 'pdf-url' });
      controller.generatePdfReport(mockReq, { term_id: 't-1', class_id: 'c-1', course_id: 'co-1' } as any);
      expect(mockExamsService.generatePdfReport).toHaveBeenCalledWith('tenant-1', 't-1', 'c-1', 'co-1');
    });
  });

  // =========================================================================
  // Additional coverage: seating, invigilators, completeness endpoints
  // =========================================================================

  describe('getSeating', () => {
    it('should delegate to examsService.getSeating', () => {
      mockExamsService.getSeating.mockResolvedValue([]);
      controller.getSeating('tt-1', mockReq);
      expect(mockExamsService.getSeating).toHaveBeenCalledWith('tt-1', 'tenant-1');
    });
  });

  describe('getStudentSeating', () => {
    it('should delegate to examsService.getStudentSeating', () => {
      mockExamsService.getStudentSeating.mockResolvedValue({});
      controller.getStudentSeating('stu-1', 'es-1', mockReq);
      expect(mockExamsService.getStudentSeating).toHaveBeenCalledWith('stu-1', 'es-1', 'tenant-1');
    });
  });

  describe('assignInvigilator', () => {
    it('should delegate to examsService.assignInvigilator', () => {
      mockExamsService.assignInvigilator.mockResolvedValue({ id: 'inv-1' });
      controller.assignInvigilator({ staff_id: 'staff-1', timetable_id: 'tt-1' } as any, mockReq);
      expect(mockExamsService.assignInvigilator).toHaveBeenCalledWith(
        expect.objectContaining({ staff_id: 'staff-1', tenant_id: 'tenant-1' }),
      );
    });
  });

  describe('getInvigilatorAssignments', () => {
    it('should delegate to examsService.getInvigilatorAssignments', () => {
      mockExamsService.getInvigilatorAssignments.mockResolvedValue([]);
      controller.getInvigilatorAssignments('tt-1', mockReq);
      expect(mockExamsService.getInvigilatorAssignments).toHaveBeenCalledWith('tt-1', 'tenant-1');
    });
  });

  describe('getStaffSchedule', () => {
    it('should delegate to examsService.getStaffSchedule', () => {
      mockExamsService.getStaffSchedule.mockResolvedValue([]);
      controller.getStaffSchedule('staff-1', 'es-1', mockReq);
      expect(mockExamsService.getStaffSchedule).toHaveBeenCalledWith('staff-1', 'es-1', 'tenant-1');
    });
  });

  describe('getSubjects', () => {
    it('should delegate to examsService.getSubjects', () => {
      mockExamsService.getSubjects.mockResolvedValue([]);
      controller.getSubjects(mockReq);
      expect(mockExamsService.getSubjects).toHaveBeenCalledWith('tenant-1');
    });
  });

  describe('getClassSections', () => {
    it('should delegate to examsService.getClassSections', () => {
      mockExamsService.getClassSections.mockResolvedValue([]);
      controller.getClassSections(mockReq);
      expect(mockExamsService.getClassSections).toHaveBeenCalledWith('tenant-1');
    });
  });

  describe('getMissingGrades', () => {
    it('should delegate to examsService.getMissingGrades', () => {
      mockExamsService.getMissingGrades.mockResolvedValue([]);
      controller.getMissingGrades(mockReq, {
        assessment_id: 'a-1', subject_id: 's-1', class_section_id: 'cs-1',
      } as any);
      expect(mockExamsService.getMissingGrades).toHaveBeenCalledWith('tenant-1', 'a-1', 's-1', 'cs-1');
    });
  });
});
