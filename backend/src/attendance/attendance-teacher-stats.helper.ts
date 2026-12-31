import { Prisma } from '@prisma/client';
import { requireAppliedSchema } from '../common/pending-schema.helper';
import { resolveTenantLocalDate } from '../common/tenant-timezone.util';
import { PrismaService } from '../prisma/prisma.service';
import {
  effectiveMarkSql,
  REGISTER_CORRECTIONS,
} from './attendance-effective-mark.helper';
import { ATTENDANCE_RECORD_STATUS } from './attendance-record-status';

/**
 * Complete thirty-day teacher register aggregate executed inside PostgreSQL.
 *
 * `organizationIds` confines the registers to the caller's schools
 * (INV-TENANCY-021); `null` means a tenant-wide caller. A session's required
 * students use the SAME enrolment window as the marking guard
 * (validateStudentEnrollmentsForClass), evaluated on the register's own date
 * (INV-TRUTH-033).
 */
export async function computeAttendanceTeacherStats(
  prisma: PrismaService,
  tenantId: string,
  teacherId: string,
  organizationIds: string[] | null = null,
) {
  const endDay = await resolveTenantLocalDate(prisma, tenantId);
  const start = new Date(`${endDay}T00:00:00.000Z`);
  start.setUTCDate(start.getUTCDate() - 29);
  const startDay = start.toISOString().slice(0, 10);
  // FR-016: the register's own school leaf, plus its class's school. A
  // tenant-wide caller still never reads a register with an unresolved leaf.
  const schoolFilter = organizationIds
    ? Prisma.sql`AND ar.organization_id = ANY(${organizationIds}::uuid[])
      AND EXISTS (
        SELECT 1 FROM public.classes c
        WHERE c.id = ar.class_id
          AND c.organization_id = ANY(${organizationIds}::uuid[])
      )`
    : Prisma.sql`AND ar.organization_id IS NOT NULL`;
  const query = Prisma.sql`
    WITH teacher_records AS (
      SELECT ar.id, ar.status, ar.class_id, ar.date, ar.organization_id
      FROM public.attendance_records ar
      WHERE ar.tenant_id = ${tenantId}::uuid
        AND ar.marked_by = ${teacherId}::uuid
        AND ar.date >= ${startDay}::date
        AND ar.date <= ${endDay}::date
        ${schoolFilter}
    ), session_counts AS (
      SELECT tr.id, tr.status, tr.organization_id,
        (SELECT COUNT(*) FROM public.attendance_entries ae
         WHERE ae.tenant_id = ${tenantId}::uuid
           AND ae.organization_id = tr.organization_id
           AND ae.attendance_record_id = tr.id) AS entry_count,
        (SELECT COUNT(DISTINCT se.student_id)
         FROM public.class_sections cs
         JOIN public.student_enrollments se
           ON se.class_section_id = cs.id
          AND se.tenant_id = ${tenantId}::uuid
          AND se.enrollment_date <= tr.date
          AND (se.completion_date IS NULL OR se.completion_date >= tr.date)
          AND (se.deleted_at IS NULL OR se.deleted_at >= (tr.date::timestamp AT TIME ZONE 'UTC'))
         WHERE cs.tenant_id = ${tenantId}::uuid
           AND cs.class_id = tr.class_id
        ) AS required_count
      FROM teacher_records tr
    )
    SELECT COUNT(*) AS total_sessions,
      COUNT(*) FILTER (WHERE sc.status = ${ATTENDANCE_RECORD_STATUS.COMPLETED}
        AND sc.required_count > 0 AND sc.entry_count = sc.required_count) AS marked_sessions,
      COALESCE(SUM(CASE WHEN sc.status = ${ATTENDANCE_RECORD_STATUS.COMPLETED}
        AND sc.required_count > 0 AND sc.entry_count = sc.required_count
        THEN (SELECT COUNT(*) FROM public.attendance_entries ae
              WHERE ae.tenant_id = ${tenantId}::uuid
                AND ae.organization_id = sc.organization_id
                AND ae.attendance_record_id = sc.id
                AND ${effectiveMarkSql('ae')} = 'present') ELSE 0 END), 0) AS present_entries,
      COALESCE(SUM(CASE WHEN sc.status = ${ATTENDANCE_RECORD_STATUS.COMPLETED}
        AND sc.required_count > 0 AND sc.entry_count = sc.required_count
        THEN sc.entry_count ELSE 0 END), 0) AS total_entries
    FROM session_counts sc
  `;
  const [stats] = await requireAppliedSchema(...REGISTER_CORRECTIONS, () =>
    prisma.$queryRaw<
      Array<{
        total_sessions: bigint | number;
        marked_sessions: bigint | number;
        present_entries: bigint | number;
        total_entries: bigint | number;
      }>
    >(query),
  );
  const totalSessions = Number(stats?.total_sessions ?? 0);
  const markedSessions = Number(stats?.marked_sessions ?? 0);
  const presentCount = Number(stats?.present_entries ?? 0);
  const totalEntries = Number(stats?.total_entries ?? 0);
  return {
    totalSessions,
    pendingSessions: totalSessions - markedSessions,
    markedSessions,
    attendanceRate: totalEntries > 0 ? (presentCount / totalEntries) * 100 : 0,
  };
}
