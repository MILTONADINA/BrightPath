import {
  responseShapeMismatches,
  routeResponseMismatches,
} from '../common/testing/response-shape.spec-helper';
import {
  UniversityExamGradingVersionReportRow,
  UniversityExamRegistrationReportRow,
  UniversityExamSittingAttendanceReportRow,
  UniversityExamVenueUtilisationReportRow,
} from './dto/university-exam-results-response.dto';
import { UniversityExamReportPolicyService } from './university-exam-report-policy.service';
import type { ReportKind } from './university-exam-report.helper';
import { UniversityExamReportsSittingsService } from './university-exam-reports-sittings.service';
import { UniversityExamReportsController } from './university-exam-reports.controller';
import { UniversityExamReportsService } from './university-exam-reports.service';
import {
  NULLABILITY_MODES,
  examShapeWorld,
  shapeUuid,
  type ExamShapeWorld,
} from './university-exam-shape.spec-helper';

const ROW_DTO = {
  registration: UniversityExamRegistrationReportRow,
  'venue-utilisation': UniversityExamVenueUtilisationReportRow,
  'sitting-attendance': UniversityExamSittingAttendanceReportRow,
  'grading-version': UniversityExamGradingVersionReportRow,
} as const;

function seedReportSources(w: ExamShapeWorld) {
  const tenant_id = w.context.tenantId;
  w.seed('university_exam_report_policies', {
    tenant_id,
    policy_version: 1,
    min_cohort_size: 2,
  });
  for (const status of ['approved', 'approved', 'pending']) {
    w.seed('university_exam_registrations', { tenant_id, status });
  }
  const venue = w.seed('university_exam_venues', { tenant_id, capacity: 40 });
  const seated = w.seed('university_exam_timetable', {
    tenant_id,
    exam_venue_id: venue.id,
  });
  w.seed('university_exam_timetable', { tenant_id, exam_venue_id: null });
  for (const seat_number of [1, 2]) {
    w.seed('university_exam_seat_reservations', {
      tenant_id,
      timetable_id: seated.id,
      seat_number,
    });
  }
  for (const attendance_status of ['present', 'present', 'absent']) {
    w.seed('university_exam_sitting_attendance', {
      tenant_id,
      attendance_status,
    });
  }
  w.seed('university_exam_mark_entries', { tenant_id, mark_version: 1 });
  w.seed('university_exam_result_versions', { tenant_id, result_version: 1 });
}

/**
 * INV-CONTRACT-023: the report policy publishes its row; every report kind
 * publishes `reportEnvelope`, and each row matches the row DTO of its kind.
 */
describe('INV-CONTRACT-023 university exam report responses match their published DTOs', () => {
  describe.each(NULLABILITY_MODES)('%s', (_mode, nulls) => {
    it('recordPolicy: first write and replay', async () => {
      const w = examShapeWorld(nulls);
      const service = new UniversityExamReportPolicyService(w.prisma);
      const dto = {
        expected_version: 0,
        min_cohort_size: 5,
        intent_id: shapeUuid(),
      };
      for (const body of [
        await service.recordPolicy(w.context, dto),
        await service.recordPolicy(w.context, dto),
      ]) {
        expect(
          routeResponseMismatches(
            UniversityExamReportsController,
            'recordPolicy',
            body,
          ),
        ).toEqual([]);
      }
    });

    it.each(Object.keys(ROW_DTO) as ReportKind[])(
      'report %s: populated (with a suppressed cell) and empty sources',
      async (kind) => {
        const populated = examShapeWorld(nulls);
        seedReportSources(populated);
        const empty = examShapeWorld(nulls);
        empty.seed('university_exam_report_policies', {
          tenant_id: empty.context.tenantId,
          policy_version: 1,
          min_cohort_size: 2,
        });
        for (const w of [populated, empty]) {
          const service = new UniversityExamReportsService(
            w.prisma,
            new UniversityExamReportsSittingsService(w.prisma),
          );
          const body = await service.report(w.context, kind);
          expect(
            routeResponseMismatches(
              UniversityExamReportsController,
              'report',
              body,
            ),
          ).toEqual([]);
          const rows = body.rows as unknown[];
          if (w === populated) expect(rows.length).toBeGreaterThan(0);
          for (const row of rows) {
            expect(responseShapeMismatches(ROW_DTO[kind], row)).toEqual([]);
          }
        }
      },
    );
  });
});
