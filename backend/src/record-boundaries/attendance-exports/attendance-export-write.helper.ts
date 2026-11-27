import { Prisma } from '@prisma/client';
import {
  RecordBoundaryDb,
  writeRecordAudit,
} from '../record-boundary-common.helper';
import { buildExportArtifact } from './attendance-export-build.helper';
import {
  ATTENDANCE_EXPORT_RATE_BASIS,
  ATTENDANCE_EXPORT_SUPPRESSION_FLOOR,
} from './attendance-export-policy.helper';
import {
  ExportPeriod,
  ExportScope,
  loadExportInput,
} from './attendance-export-source.helper';
import {
  ATTENDANCE_EXPORT_SELECT,
  AttendanceExportRow,
} from './attendance-export-view.helper';
import { RecordBoundariesGenerateAttendanceExportDto } from './dto/attendance-export.dto';

export interface ExportWrite {
  actorId: string;
  scope: ExportScope;
  dto: RecordBoundariesGenerateAttendanceExportDto;
  intentDigest: string;
  period: ExportPeriod;
}

/**
 * Inside one Serializable transaction: read the complete as-of input, build
 * the (possibly suppressed) artifact, append the export and its audit row. Any
 * refusal or audit failure rolls the whole export back (FR-016).
 */
export async function generateAttendanceExport(
  tx: RecordBoundaryDb,
  input: ExportWrite,
): Promise<AttendanceExportRow> {
  const { scope, dto, period } = input;
  const source = await loadExportInput(tx, scope, dto.cohort_id, period);
  const asOf = new Date();
  const built = buildExportArtifact(
    {
      purpose: dto.purpose,
      cohortId: dto.cohort_id,
      periodFrom: dto.period_from,
      periodTo: dto.period_to,
      asOf: asOf.toISOString(),
    },
    source,
  );
  const row = await tx.attendance_exports.create({
    data: {
      tenant_id: scope.tenantId,
      organization_id: scope.organizationId,
      cohort_id: dto.cohort_id,
      purpose: dto.purpose,
      period_from: period.from,
      period_to: period.to,
      as_of: asOf,
      intent_id: dto.intent_id,
      intent_digest: input.intentDigest,
      policy_version_ids: source.policyVersionIds,
      source_digest: source.sourceDigest,
      artifact_digest: built.artifactDigest,
      suppressed: built.suppressed,
      suppression_floor: ATTENDANCE_EXPORT_SUPPRESSION_FLOOR,
      session_count: source.sessions.length,
      learner_count: built.learnerCount,
      numerator: built.numerator,
      denominator: built.denominator,
      rate_basis: ATTENDANCE_EXPORT_RATE_BASIS,
      artifact: built.artifact as Prisma.InputJsonObject,
      generated_by: input.actorId,
    },
    select: ATTENDANCE_EXPORT_SELECT,
  });
  await writeRecordAudit(tx, {
    ...scope,
    actorId: input.actorId,
    action: 'attendance_export.generate',
    resourceType: 'attendance_export',
    resourceId: row.id,
    changes: {
      purpose: row.purpose,
      source_digest: row.source_digest,
      artifact_digest: row.artifact_digest,
      suppressed: row.suppressed,
      session_count: row.session_count,
    },
  });
  return row;
}
