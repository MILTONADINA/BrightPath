import { Prisma } from '@prisma/client';
import type { RecordBoundariesAttendanceExportDto } from './dto/attendance-export.dto';

export const ATTENDANCE_EXPORT_SELECT = {
  id: true,
  tenant_id: true,
  organization_id: true,
  cohort_id: true,
  purpose: true,
  period_from: true,
  period_to: true,
  as_of: true,
  intent_id: true,
  intent_digest: true,
  policy_version_ids: true,
  source_digest: true,
  artifact_digest: true,
  suppressed: true,
  suppression_floor: true,
  session_count: true,
  numerator: true,
  denominator: true,
  rate_basis: true,
  artifact: true,
  generated_at: true,
} satisfies Prisma.attendance_exportsSelect;

export type AttendanceExportRow = Prisma.attendance_exportsGetPayload<{
  select: typeof ATTENDANCE_EXPORT_SELECT;
}>;

export function toAttendanceExportView(
  row: AttendanceExportRow,
): RecordBoundariesAttendanceExportDto {
  return {
    id: row.id,
    cohort_id: row.cohort_id,
    purpose: row.purpose,
    period_from: row.period_from.toISOString().slice(0, 10),
    period_to: row.period_to.toISOString().slice(0, 10),
    as_of: row.as_of.toISOString(),
    policy_version_ids: row.policy_version_ids,
    source_digest: row.source_digest,
    artifact_digest: row.artifact_digest,
    completeness: 'COMPLETE',
    suppressed: row.suppressed,
    suppression_floor: row.suppression_floor,
    session_count: row.session_count,
    numerator: row.numerator,
    denominator: row.denominator,
    rate_basis: row.rate_basis,
    artifact: row.artifact as Record<string, unknown>,
    generated_at: row.generated_at.toISOString(),
    // An export that has been retrieved cannot be recalled; nothing here claims it can.
    disclosure: { recall_claimed: false },
  };
}
