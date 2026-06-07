import { Test, TestingModule } from '@nestjs/testing';
import { GradesStudentReportController } from './grades-student-report.controller';
import { GradesStudentReportService } from './grades-student-report.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { ParentChildGuard } from '../common/guards/parent-child.guard';

describe('GradesStudentReportController', () => {
  let controller: GradesStudentReportController;
  const report = {
    gradeCard: jest.fn().mockResolvedValue({ subjects: [], overallAverage: 0 }),
    subjectPerformance: jest.fn().mockResolvedValue([]),
  };
  const req = { user: { sub: 'user-1' } } as any;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [GradesStudentReportController],
      providers: [{ provide: GradesStudentReportService, useValue: report }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(ParentChildGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(GradesStudentReportController);
  });

  afterEach(() => jest.clearAllMocks());

  it('gradeCard delegates with caller + studentId', async () => {
    await controller.studentGradeCard('stu-1', req);
    expect(report.gradeCard).toHaveBeenCalledWith('user-1', 'stu-1');
  });

  it('subjectPerformance delegates with caller + studentId', async () => {
    await controller.studentSubjectPerformance('stu-1', req);
    expect(report.subjectPerformance).toHaveBeenCalledWith('user-1', 'stu-1');
  });
});
