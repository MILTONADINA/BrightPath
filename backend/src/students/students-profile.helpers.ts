import { NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { PrismaService } from '../prisma/prisma.service';
import {
  assertStudentInTenant,
  toDateOnly,
} from '../counseling/counseling.helpers';

/**
 * Assert the counselor staff member belongs to the caller's tenant before
 * stamping the FK. `counselor_id` is a client-supplied FK to the GLOBAL
 * `staff` table; the Prisma DB role bypasses RLS, so the DB FK alone would
 * accept another tenant's staff id. Mirrors `assertStudentInTenant` — a
 * uniform 404 for both missing and foreign ids (no cross-tenant oracle).
 */
export async function assertStaffInTenant(
  prisma: PrismaService,
  tenantId: string,
  staffId: string,
): Promise<void> {
  const found = await prisma.staff.findFirst({
    where: { id: staffId, tenant_id: tenantId, deleted_at: null },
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
  await assertStudentInTenant(prisma, tenantId, data.student_id, scope);
  if (data.counselor_id)
    await assertStaffInTenant(prisma, tenantId, data.counselor_id);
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
