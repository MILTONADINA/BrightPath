import { Injectable } from '@nestjs/common';
import { RECORD_BOUNDARY_OPERATIONS } from '../../common/capabilities/record-boundaries.capabilities';
import {
  ActorOrganizationScope,
  scopeCoversOrganization,
} from '../../common/organization-scope.helper';
import { PrismaService } from '../../prisma/prisma.service';
import {
  assertSameRecordIntent,
  isUniqueViolation,
  recordIntentDigest,
  recordNotFound,
  SERIALIZABLE,
  withRecordSchema,
  writeRecordAudit,
} from '../record-boundary-common.helper';
import {
  assertAttendanceExportGenerationApproved,
  ATTENDANCE_EXPORTS_MIGRATION,
  isAttendanceExportGenerationApproved,
} from './attendance-export-policy.helper';
import {
  ExportScope,
  parseExportPeriod,
} from './attendance-export-source.helper';
import {
  ATTENDANCE_EXPORT_SELECT,
  AttendanceExportRow,
  toAttendanceExportView,
} from './attendance-export-view.helper';
import { generateAttendanceExport } from './attendance-export-write.helper';
import {
  RecordBoundariesAttendanceExportDto,
  RecordBoundariesGenerateAttendanceExportDto,
} from './dto/attendance-export.dto';

const OPS_GENERATE = RECORD_BOUNDARY_OPERATIONS.ATTENDANCE_EXPORT_GENERATE;

/**
 * Attendance exports (BP-ATTENDANCE-PROJECTION-001, FR-016). Generation is
 * profile-denied (OWNER-EXPORT-001) and refuses before any domain read. When
 * enabled it reads one complete as-of cohort, applies the suppression floor and
 * appends the export with its audit row in one Serializable transaction.
 * Retrieval re-checks caller, purpose and object on every read.
 */
@Injectable()
export class RecordBoundariesAttendanceExportsService {
  constructor(private readonly prisma: PrismaService) {}

  generate(
    actorId: string,
    tenantId: string,
    callerScope: ActorOrganizationScope,
    dto: RecordBoundariesGenerateAttendanceExportDto,
  ): Promise<RecordBoundariesAttendanceExportDto> {
    assertAttendanceExportGenerationApproved(
      isAttendanceExportGenerationApproved(),
    );
    return withRecordSchema(ATTENDANCE_EXPORTS_MIGRATION, async () => {
      const period = parseExportPeriod(dto.period_from, dto.period_to);
      const scope = await this.cohortScope(
        tenantId,
        callerScope,
        dto.cohort_id,
      );
      const intentDigest = recordIntentDigest(OPS_GENERATE, dto);
      const replay = await this.byIntent(scope, dto.intent_id, intentDigest);
      if (replay) return toAttendanceExportView(replay);
      try {
        const row = await this.prisma.$transaction(
          (tx) =>
            generateAttendanceExport(tx, {
              actorId,
              scope,
              dto,
              intentDigest,
              period,
            }),
          SERIALIZABLE,
        );
        return toAttendanceExportView(row);
      } catch (error) {
        if (!isUniqueViolation(error)) throw error;
        // A lost race on the same intent returns the one export.
        const winner = await this.byIntent(scope, dto.intent_id, intentDigest);
        if (winner) return toAttendanceExportView(winner);
        throw error;
      }
    });
  }

  retrieve(
    actorId: string,
    tenantId: string,
    callerScope: ActorOrganizationScope,
    exportId: string,
    purpose: string,
  ): Promise<RecordBoundariesAttendanceExportDto> {
    return withRecordSchema(ATTENDANCE_EXPORTS_MIGRATION, async () => {
      const row = await this.prisma.attendance_exports.findFirst({
        where: { id: exportId, tenant_id: tenantId },
        select: ATTENDANCE_EXPORT_SELECT,
      });
      // Object, purpose and caller are each re-checked; every failure is the same 404.
      if (!row || row.purpose !== purpose) throw recordNotFound();
      if (!scopeCoversOrganization(callerScope, row.organization_id)) {
        throw recordNotFound();
      }
      const cohort = await this.prisma.classes.findFirst({
        where: {
          id: row.cohort_id,
          tenant_id: tenantId,
          organization_id: row.organization_id,
        },
        select: { id: true },
      });
      if (!cohort) throw recordNotFound();
      await writeRecordAudit(this.prisma, {
        tenantId,
        organizationId: row.organization_id,
        actorId,
        action: 'attendance_export.retrieve',
        resourceType: 'attendance_export',
        resourceId: row.id,
        changes: { purpose: row.purpose, artifact_digest: row.artifact_digest },
      });
      return toAttendanceExportView(row);
    });
  }

  /** The cohort's school, when the caller's route-authorized scope names it. */
  private async cohortScope(
    tenantId: string,
    callerScope: ActorOrganizationScope,
    cohortId: string,
  ): Promise<ExportScope> {
    const cohort = await this.prisma.classes.findFirst({
      where: { id: cohortId, tenant_id: tenantId },
      select: { organization_id: true },
    });
    if (
      !cohort ||
      !scopeCoversOrganization(callerScope, cohort.organization_id)
    ) {
      throw recordNotFound();
    }
    return { tenantId, organizationId: cohort.organization_id };
  }

  private async byIntent(
    scope: ExportScope,
    intentId: string,
    digest: string,
  ): Promise<AttendanceExportRow | null> {
    const row = await this.prisma.attendance_exports.findFirst({
      where: {
        tenant_id: scope.tenantId,
        organization_id: scope.organizationId,
        intent_id: intentId,
      },
      select: ATTENDANCE_EXPORT_SELECT,
    });
    if (!row) return null;
    assertSameRecordIntent(row.intent_digest, digest);
    return row;
  }
}
