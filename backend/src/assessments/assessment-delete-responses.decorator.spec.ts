import { AssessmentsController } from './assessments.controller';
import { AssessmentsReadController } from './assessments-read.controller';
import { GradesAssessmentsController } from '../grades/assessments/assessments.controller';
import { TeacherAssessmentsController } from '../teacher/teacher-assessments.controller';
import { TeacherAssessmentReadsController } from '../teacher/teacher-assessment-reads.controller';
import { GradesAssessmentReadsController } from '../grades/grades-assessment-reads.controller';
import { PrincipalApprovalsListController } from '../principal/principal-approvals-list.controller';
import { PrincipalGradeReleaseController } from '../principal/principal-grade-release.controller';
import { ExamsCompletenessController } from '../exams/exams-completeness.controller';
import { ExamsOperationsController } from '../exams/exams-operations.controller';
import { GradesReportsController } from '../grades/grades-reports.controller';
import { GradesStudentReportController } from '../grades/grades-student-report.controller';
import { GradesController } from '../grades/grades.controller';
import { AdvancedAnalyticsController } from '../analytics/advanced-analytics.controller';
import { AnalyticsEngagementController } from '../analytics/analytics-engagement.controller';
import { HodController } from '../hod/hod.controller';
import { DepartmentsController } from '../departments/departments.controller';
import { SyncController } from '../sync/sync.controller';
import { SyncRecordController } from '../sync/sync-record.controller';

describe('assessment delete route OpenAPI responses', () => {
  it.each([
    ['assessments', AssessmentsController.prototype.remove],
    ['grades/assessments', GradesAssessmentsController.prototype.remove],
    [
      'teacher/assessments',
      TeacherAssessmentsController.prototype.deleteAssessment,
    ],
  ])('%s delete documents 200, 400, 409 and 503', (_name, handler) => {
    const responses = Reflect.getMetadata('swagger/apiResponse', handler);
    expect(Object.keys(responses)).toEqual(
      expect.arrayContaining(['200', '400', '409', '503']),
    );
  });
});

describe('assessment migration-gate 503 on read and write routes', () => {
  it.each([
    ['assessments read', AssessmentsReadController],
    ['grades/assessments', GradesAssessmentsController],
    ['teacher assessments', TeacherAssessmentsController],
    ['teacher assessment reads', TeacherAssessmentReadsController],
    ['grades assessment reads', GradesAssessmentReadsController],
    ['principal approvals list', PrincipalApprovalsListController],
    ['principal grade release', PrincipalGradeReleaseController],
  ])('%s documents 503 at controller level', (_name, controller) => {
    const responses = Reflect.getMetadata('swagger/apiResponse', controller);
    expect(Object.keys(responses)).toContain('503');
  });
});

describe('assessment migration-gate 503 on routes reaching the gate through helpers', () => {
  const documents503 = (target: object): boolean => {
    const responses: Record<string, unknown> | undefined = Reflect.getMetadata(
      'swagger/apiResponse',
      target,
    );
    return responses !== undefined && '503' in responses;
  };

  it.each([
    ['exams completeness (class)', ExamsCompletenessController],
    ['grades student report (class)', GradesStudentReportController],
    ['grades writes (class)', GradesController],
    ['advanced analytics (class)', AdvancedAnalyticsController],
  ])('%s documents 503', (_name, controller) => {
    expect(documents503(controller)).toBe(true);
  });

  it.each([
    [
      'GET exams/reports/stats',
      ExamsOperationsController.prototype.getExamReportStats,
    ],
    [
      'GET grades/transcript/:studentId',
      GradesReportsController.prototype.getTranscript,
    ],
    [
      'GET analytics/class-comparisons',
      AnalyticsEngagementController.prototype.getClassComparisons,
    ],
    ['GET hod/department/:id/stats', HodController.prototype.getStats],
    ['GET departments/:id/stats', DepartmentsController.prototype.getStats],
    ['POST sync/:table', SyncController.prototype.syncTable],
    [
      'POST sync/record/:table',
      SyncRecordController.prototype.syncRecordCreate,
    ],
    [
      'PATCH sync/record/:table/:id',
      SyncRecordController.prototype.syncRecordUpdate,
    ],
  ])('%s documents 503', (_name, handler) => {
    expect(documents503(handler)).toBe(true);
  });
});
