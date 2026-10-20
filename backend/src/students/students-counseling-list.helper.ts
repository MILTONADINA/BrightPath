import type { Prisma } from '@prisma/client';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { studentRelationScope } from '../common/student-relation-scope.helper';
import { PrismaService } from '../prisma/prisma.service';

/**
 * Counseling sessions of students in the caller's schools only
 * (INV-TENANCY-013); a tenant-wide list needs a tenant-wide principal.
 */
export async function listCounselingSessions(
  prisma: PrismaService,
  tenantId: string,
  scope: ActorOrganizationScope,
  studentId?: string,
  counselorId?: string,
) {
  const where: Prisma.counseling_sessionsWhereInput = {
    tenant_id: tenantId,
    ...studentRelationScope(tenantId, scope),
    // counselor_id is nullable for unassigned sessions; when present, the
    // staff row must independently belong to this tenant before its name is
    // projected.  This prevents a legacy cross-tenant FK from becoming a
    // staff identity oracle.
    OR: [{ counselor_id: null }, { staff: { is: { tenant_id: tenantId } } }],
  };
  if (studentId) where.student_id = studentId;
  if (counselorId) where.counselor_id = counselorId;

  const sessions = await prisma.counseling_sessions.findMany({
    where,
    include: {
      students: {
        select: { first_name: true, last_name: true, admission_number: true },
      },
      staff: {
        select: {
          deleted_at: true, // R70: to null-out a soft-deleted counselor below
          users: { select: { first_name: true, last_name: true } },
        },
      },
    },
    orderBy: { session_date: 'desc' },
    take: 100,
  });
  // R70: hide a soft-deleted counselor (no cascade nulls counselor_id).
  return sessions.map((s) => ({
    ...s,
    staff: s.staff?.deleted_at ? null : s.staff,
  }));
}
