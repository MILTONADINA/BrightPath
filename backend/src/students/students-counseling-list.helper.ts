import type { Prisma } from '@prisma/client';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { studentRelationScope } from '../common/student-relation-scope.helper';
import { type PageWindow, pageWindow } from '../common/dto/page-window.dto';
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
  window?: PageWindow,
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

  const pageSlice = pageWindow(window?.page, window?.limit);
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
    // Page window (default 100, max 100): more than one page is read with
    // page=2.. instead of being silently cut off.
    orderBy: [{ session_date: 'desc' }, { id: 'desc' }],
    skip: pageSlice.skip,
    take: pageSlice.take,
  });
  // R70: hide a soft-deleted counselor (no cascade nulls counselor_id).
  return sessions.map((s) => ({
    ...s,
    staff: s.staff?.deleted_at ? null : s.staff,
  }));
}
