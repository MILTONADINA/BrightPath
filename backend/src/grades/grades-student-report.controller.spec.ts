import { Test, TestingModule } from '@nestjs/testing';
import { GradesStudentReportController } from './grades-student-report.controller';
import { GradesStudentReportService } from './grades-student-report.service';
import { GradesStudentStatsService } from './grades-student-stats.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { ParentChildGuard } from '../common/guards/parent-child.guard';

describe('GradesStudentReportController', () => {
  let controller: GradesStudentReportController;
  const report = {
    gradeCard: jest.fn().mockResolvedValue({ subjects: [], overallAverage: 0 }),
    subjectPerformance: jest.fn().mockResolvedValue([]),
  };
  const stats = {
    studentStats: jest.fn().mockResolvedValue({ totalAssessments: 0 }),
  };
  const req = { user: { sub: 'user-1' } } as any;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [GradesStudentReportController],
      providers: [
        { provide: GradesStudentReportService, useValue: report },
        { provide: GradesStudentStatsService, useValue: stats },
      ],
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
    expect(report.gradeCard).toHaveBeenCalledWith('user-1', 'stu-1', false, {
      userId: 'user-1',
      roles: [],
    });
  });

  it('subjectPerformance delegates with caller + studentId', async () => {
    await controller.studentSubjectPerformance('stu-1', req);
    expect(report.subjectPerformance).toHaveBeenCalledWith(
      'user-1',
      'stu-1',
      false,
      { userId: 'user-1', roles: [] },
    );
  });

  it('studentStats delegates with caller + studentId + termId', async () => {
    await controller.studentStats('stu-1', { termId: 'term-1' }, req);
    expect(stats.studentStats).toHaveBeenCalledWith(
      'user-1',
      'stu-1',
      'term-1',
      false,
      { userId: 'user-1', roles: [] },
    );
  });

  it('studentStats passes undefined termId when omitted', async () => {
    await controller.studentStats('stu-1', {}, req);
    expect(stats.studentStats).toHaveBeenCalledWith(
      'user-1',
      'stu-1',
      undefined,
      false,
      { userId: 'user-1', roles: [] },
    );
  });
});
