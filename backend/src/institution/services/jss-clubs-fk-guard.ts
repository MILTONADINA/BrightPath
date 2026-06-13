import { NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';

/**
 * R18-02: validate the client-supplied `patron_id` FK on a `student_clubs` write
 * (`patron_id` → staff) belongs to the caller's tenant BEFORE the row is
 * written.
 *
 * Prisma runs with the DB role that BYPASSES RLS and the DB FK constraint only
 * requires the staff row to exist in SOME tenant. Without this guard a tenant-A
 * caller could point `patron_id` at another tenant's staff member — the club
 * row is stamped tenant_id=A but references foreign staff. JssClubsService
 * .getClubs then eagerly `include: { staff: true }` with NO tenant predicate on
 * the join, leaking the foreign staff member's full PII (names, contact,
 * employment) back to tenant A. Mirrors the activities-sports coach_id guard
 * (R11) — and is a wider leak because getClubs returns the full staff row
 * (`staff: true`) rather than `staff: { select: { id } }`. A null/undefined
 * value clears the field and is allowed.
 *
 * Lives in its own file so JssClubsService stays under the backend god-file
 * line limit.
 */
export async function assertPatronInTenant(
  prisma: PrismaService,
  tenantId: string,
  patronId?: string | null,
): Promise<void> {
  if (!patronId) return;
  const staff = await prisma.staff.findFirst({
    where: { id: patronId, tenant_id: tenantId, deleted_at: null },
    select: { id: true },
  });
  if (!staff) throw new NotFoundException('Club patron not found');
}
