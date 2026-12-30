import { meanScoreReportProjection } from '../grades/mean-score-report.projection';
import { attendanceDailyReportProjection } from '../record-boundaries/attendance-projections/attendance-daily-report.projection';
import {
  findReportProjection,
  registerReportProjection,
  type ReportProjectionDefinition,
} from './report-projection.registry';

/**
 * BP-REPORT-VIEW-001 (list A row 43): the report projections an owning
 * feature has defined. A name served here still answers 404 until its
 * report_projection_versions row is in force (report-projection.service.ts).
 */
export const BUILT_IN_REPORT_PROJECTIONS: readonly ReportProjectionDefinition[] =
  [attendanceDailyReportProjection, meanScoreReportProjection];

/** Idempotent: a module initialised twice registers each definition once. */
export function registerBuiltInReportProjections(): void {
  for (const definition of BUILT_IN_REPORT_PROJECTIONS) {
    if (!findReportProjection(definition.name)) {
      registerReportProjection(definition);
    }
  }
}
