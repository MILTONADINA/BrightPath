import { NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import {
  type ActorOrganizationScope,
  requiredOrganizationRecordScopeWhere,
} from '../common/organization-scope.helper';
import { PrismaService } from '../prisma/prisma.service';
import {
  assertStudentInSchoolScope,
  toDateOnly,
} from '../counseling/counseling.helpers';

/**
 * Assert the counselor staff member belongs to the caller's tenant AND to one
 * of the caller's schools (INV-TENANCY-013) before stamping the FK.
 * `counselor_id` is a client-supplied FK to the GLOBAL `staff` table; the
 * Prisma DB role bypasses RLS, so the DB FK alone would accept another
 * tenant's - or a sibling school's - staff id. Mirrors `assertStudentInTenant`
 * - a uniform 404 for missing, foreign-tenant and sibling-school ids.
 */
export async function assertStaffInTenant(
  prisma: PrismaService,
  tenantId: string,
  staffId: string,
  scope: ActorOrganizationScope,
): Promise<void> {
  const found = await prisma.staff.findFirst({
    where: {
      id: staffId,
      tenant_id: tenantId,
      deleted_at: null,
      ...requiredOrganizationRecordScopeWhere(scope),
    },
    select: { id: true },
  });
  if (!found) throw new NotFoundException(`Staff member ${staffId} not found`);
}

/**
 * Validate the client-supplied FKs (student_id always; counselor_id when set)
 * against the caller's tenant, then return an EXPLICIT allowlisted column map
 * for `counseling_sessions.create()`. Never spread raw client input — the
 * Prisma DB role bypasses RLS, so an unguarded FK would attach a confidential
 * counseling record to another tenant's student/staff.
 */
export async function buildCounselingSessionData(
  prisma: PrismaService,
  tenantId: string,
  data: Omit<Prisma.counseling_sessionsUncheckedCreateInput, 'tenant_id'>,
  scope: ActorOrganizationScope,
): Promise<Prisma.counseling_sessionsUncheckedCreateInput> {
  // INV-TENANCY-013: the body's student_id must be in the caller's school.
  await assertStudentInSchoolScope(prisma, tenantId, data.student_id, scope);
  // The counselor must be on staff of one of the caller's schools too: a
  // tenant-only check would attach a sibling school's staff to the session.
  if (data.counselor_id)
    await assertStaffInTenant(prisma, tenantId, data.counselor_id, scope);
  return {
    tenant_id: tenantId,
    student_id: data.student_id,
    counselor_id: data.counselor_id ?? null,
    session_type: data.session_type ?? null,
    // @db.Date column: convert the DTO's date-only string to a UTC-midnight
    // Date object Prisma accepts (mirrors the online counseling path).
    session_date: toDateOnly(String(data.session_date)),
    session_time: data.session_time ?? null,
    reason: data.reason,
    notes: data.notes ?? null,
  };
}
