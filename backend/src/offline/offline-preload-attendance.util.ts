import {
  effectiveEntry,
  latestCorrection,
  REGISTER_CORRECTIONS,
} from '../attendance/attendance-effective-mark.helper';
import { requireAppliedSchema } from '../common/pending-schema.helper';
import { PrismaService } from '../prisma/prisma.service';
import type { PreloadAttendance } from './offline-preload.service';
import {
  ActorOrganizationScope,
  requiredOrganizationRecordScopeWhere,
} from '../common/organization-scope.helper';

/**
 * Load the tenant's recent attendance for the offline preload bundle.
 *
 * Real attendance lives in attendance_records (session: date + class) +
 * attendance_entries (per-student status) — NOTHING writes the legacy
 * student-level `attendance` table, so reading it always returned an empty
 * bundle and silently broke offline attendance history (CLAUDE.md rule 6).
 * Each entry is flattened with its parent record's class/date into the flat
 * PreloadAttendance shape the bundle exposes.
 */
export async function loadPreloadAttendance(
  prisma: PrismaService,
  tenantId: string,
  since: Date,
  cap: number,
  organizationScope: ActorOrganizationScope,
): Promise<PreloadAttendance[]> {
  const entries = await requireAppliedSchema(...REGISTER_CORRECTIONS, () =>
    prisma.attendance_entries.findMany({
      where: {
        tenant_id: tenantId,
        students: {
          tenant_id: tenantId,
          deleted_at: null,
          ...requiredOrganizationRecordScopeWhere(organizationScope),
        },
        attendance_records: {
          tenant_id: tenantId,
          date: { gte: since },
          classes: {
            tenant_id: tenantId,
            ...requiredOrganizationRecordScopeWhere(organizationScope),
          },
        },
      },
      select: {
        id: true,
        student_id: true,
        status: true,
        updated_at: true,
        organization_id: true,
        attendance_entry_corrections: latestCorrection(tenantId),
        attendance_records: { select: { class_id: true, date: true } },
      },
      orderBy: { attendance_records: { date: 'desc' } },
      take: cap,
    }),
  );
  // attendance_records is a REQUIRED FK relation, so it's always present.
  return entries
    .map((row) => effectiveEntry(row, row.organization_id))
    .map((e) => ({
      id: e.id,
      student_id: e.student_id,
      class_id: e.attendance_records.class_id,
      date: e.attendance_records.date,
      status: e.status,
      updated_at: e.updated_at,
    }));
}
