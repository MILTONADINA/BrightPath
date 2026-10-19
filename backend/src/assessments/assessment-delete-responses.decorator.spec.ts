import {
  ASSESSMENT_MAX_CONFLICT_DESCRIPTION,
  ASSESSMENT_UNAVAILABLE_DESCRIPTION,
  ASSESSMENT_UPDATE_CONFLICT_DESCRIPTION,
} from './assessment-delete-responses.decorator';
import { ApiSyncPushBody } from '../sync/sync-push-body.decorator';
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

const GRADE_WRITE_HANDLERS: [string, object][] = [
  ['create', GradesController.prototype.create],
  ['createBulk', GradesController.prototype.createBulk],
  ['upsert', GradesController.prototype.upsert],
  ['bulkUpsert', GradesController.prototype.bulkUpsert],
  ['update', GradesController.prototype.update],
];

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
    ...GRADE_WRITE_HANDLERS,
    ['grades student report (class)', GradesStudentReportController],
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

describe('grade write routes document the assessment 404', () => {
  const documents404 = (target: object): boolean => {
    const responses: Record<string, unknown> | undefined = Reflect.getMetadata(
      'swagger/apiResponse',
      target,
    );
    return responses !== undefined && '404' in responses;
  };

  it.each(GRADE_WRITE_HANDLERS)(
    'documents 404 on grades controller %s',
    (_name, handler) => {
      expect(documents404(handler)).toBe(true);
    },
  );

  it.each([
    ['POST sync/:table', SyncController.prototype.syncTable],
    [
      'POST sync/record/:table',
      SyncRecordController.prototype.syncRecordCreate,
    ],
    [
      'PATCH sync/record/:table/:id',
      SyncRecordController.prototype.syncRecordUpdate,
    ],
  ])('%s documents 404', (_name, handler) => {
    expect(documents404(handler)).toBe(true);
  });
});

describe('assessment edit routes document 409 and 503', () => {
  const descriptionOf = (target: object, status: string): unknown => {
    const responses: Record<string, { description?: string }> | undefined =
      Reflect.getMetadata('swagger/apiResponse', target);
    return responses?.[status]?.description;
  };

  it.each([
    ['PATCH assessments/:id', AssessmentsController.prototype.update],
    [
      'PATCH assessments/:id/status',
      AssessmentsController.prototype.updateStatus,
    ],
    [
      'PATCH grades/assessments/:id',
      GradesAssessmentsController.prototype.update,
    ],
    [
      'PATCH grades/assessments/:id/status',
      GradesAssessmentsController.prototype.updateStatus,
    ],
  ])('%s documents the concurrent-change 409', (_name, handler) => {
    expect(descriptionOf(handler, '409')).toBe(
      ASSESSMENT_UPDATE_CONFLICT_DESCRIPTION,
    );
  });
});

describe('assessment migration-gate 503 uses one wording', () => {
  const descriptionOf = (target: object): unknown => {
    const responses: Record<string, { description?: string }> | undefined =
      Reflect.getMetadata('swagger/apiResponse', target);
    return responses?.['503']?.description;
  };

  it.each([
    ['assessments PATCH', AssessmentsController.prototype.update],
    ['assessments status', AssessmentsController.prototype.updateStatus],
    ['assessments DELETE', AssessmentsController.prototype.remove],
    ['grades PATCH', GradesAssessmentsController.prototype.update],
    ['grades class', GradesAssessmentsController],
    ['teacher class', TeacherAssessmentsController],
    ['assessments read class', AssessmentsReadController],
    ['sync push', SyncController.prototype.syncTable],
  ])('%s', (_name, target) => {
    expect(descriptionOf(target)).toBe(ASSESSMENT_UNAVAILABLE_DESCRIPTION);
  });

  it('the sync push decorator itself adds the 503', () => {
    class Probe {
      @ApiSyncPushBody()
      push(): void {}
    }
    expect(descriptionOf(Probe.prototype.push)).toBe(
      ASSESSMENT_UNAVAILABLE_DESCRIPTION,
    );
  });
});

describe('sync push routes keep their explicit error responses', () => {
  const description = (target: object, status: string): string | undefined => {
    const responses: Record<string, { description?: string }> | undefined =
      Reflect.getMetadata('swagger/apiResponse', target);
    return responses?.[status]?.description;
  };

  it.each([
    [
      'POST sync/record/:table',
      SyncRecordController.prototype.syncRecordCreate,
    ],
    [
      'PATCH sync/record/:table/:id',
      SyncRecordController.prototype.syncRecordUpdate,
    ],
  ])('%s keeps its own 403 and plain 401/400', (_name, handler) => {
    // The class-level replay 403 must not be overridden by a method-level one.
    expect(description(handler, '403')).toBeUndefined();
    expect(description(SyncRecordController, '403')).toContain(
      'SYNC.USER_CONTEXT.MISMATCH',
    );
    expect(description(handler, '401')).toBe('Unauthorized');
    expect(description(handler, '400')).toBe('Validation failed');
  });

  it('the sync push decorator adds no generic 400, 401 or 403', () => {
    class Probe {
      @ApiSyncPushBody()
      push(): void {}
    }
    const responses = Reflect.getMetadata(
      'swagger/apiResponse',
      Probe.prototype.push,
    );
    expect(Object.keys(responses).sort()).toEqual(['404', '409', '503']);
    expect(description(Probe.prototype.push, '404')).toContain(
      'Grade table only',
    );
  });

  it('teacher saveGrades documents 400 and 401 once', () => {
    expect(
      description(TeacherAssessmentsController.prototype.saveGrades, '400'),
    ).toBe('Bad request - invalid grade');
    expect(
      description(TeacherAssessmentsController.prototype.saveGrades, '401'),
    ).toBe('Unauthorized');
  });
});

describe('grades assessment edit routes keep their 200 response', () => {
  it.each([
    ['update', GradesAssessmentsController.prototype.update],
    ['updateStatus', GradesAssessmentsController.prototype.updateStatus],
  ])('%s documents 200 alongside 409 and 503', (_name, handler) => {
    const responses = Reflect.getMetadata('swagger/apiResponse', handler);
    expect(Object.keys(responses)).toEqual(
      expect.arrayContaining(['200', '409', '503']),
    );
  });

  it.each([
    ['update', GradesAssessmentsController.prototype.update],
    ['updateStatus', GradesAssessmentsController.prototype.updateStatus],
    ['remove', GradesAssessmentsController.prototype.remove],
  ])('%s documents the tombstone 404', (_name, handler) => {
    const responses = Reflect.getMetadata('swagger/apiResponse', handler);
    expect(Object.keys(responses)).toContain('404');
  });
});

describe('grade write routes document the assessment-maximum 409', () => {
  it.each(GRADE_WRITE_HANDLERS)(
    'GradesController.%s documents 404, 409 and 503',
    (_name, handler) => {
      const responses = Reflect.getMetadata('swagger/apiResponse', handler);
      expect(Object.keys(responses)).toEqual(
        expect.arrayContaining(['404', '409', '503']),
      );
    },
  );

  const descriptionOf = (target: object): unknown => {
    const responses: Record<string, { description?: string }> | undefined =
      Reflect.getMetadata('swagger/apiResponse', target);
    return responses?.['409']?.description;
  };

  it.each([
    ...GRADE_WRITE_HANDLERS,
    [
      'teacher POST assessments/:id/grades',
      TeacherAssessmentsController.prototype.saveGrades,
    ],
    ['POST sync/:table', SyncController.prototype.syncTable],
    [
      'POST sync/record/:table',
      SyncRecordController.prototype.syncRecordCreate,
    ],
    [
      'PATCH sync/record/:table/:id',
      SyncRecordController.prototype.syncRecordUpdate,
    ],
  ])('%s', (_name, target) => {
    expect(descriptionOf(target)).toContain(
      ASSESSMENT_MAX_CONFLICT_DESCRIPTION,
    );
  });
});

describe('guarded assessment and grade write routes document 400, 401 and 403', () => {
  it.each([
    ...GRADE_WRITE_HANDLERS,
    ['grades/assessments update', GradesAssessmentsController.prototype.update],
    ['grades/assessments remove', GradesAssessmentsController.prototype.remove],
    [
      'grades/assessments status',
      GradesAssessmentsController.prototype.updateStatus,
    ],
  ])('%s', (_name, handler) => {
    const responses = Reflect.getMetadata('swagger/apiResponse', handler);
    expect(Object.keys(responses)).toEqual(
      expect.arrayContaining(['400', '401', '403']),
    );
  });
});
