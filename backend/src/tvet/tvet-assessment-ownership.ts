import { NotFoundException } from '@nestjs/common';
import type { PrismaService } from '../prisma/prisma.service';

/**
 * Assessor identity resolution for TVET competency assessments.
 * `assessor_id` FKs staff.id, so the create path stamps the caller's staff.id
 * resolved here. Object-level scoping is enforced by the instructor-scope and
 * organization-scope helpers.
 */

/** Caller identity for object-level (assessor) authorization. */
export interface CompetencyAssessmentCaller {
  /** Auth user id used to resolve the authorizing role row and its school. */
  actorUserId?: string;
  userId: string;
  roles?: string[];
}

/**
 * Resolve the caller's staff.id from their auth user id (req.user.sub ===
 * staff.user_id). competency_assessments.assessor_id FKs staff.id — NOT
 * users.id — so both attribution (create) and the ownership compare (update)
 * must key on staff.id. Returns null when the user has no live staff profile in
 * the tenant. Tenant-scoped so a foreign staff row can never be resolved.
 */
export async function resolveAssessorStaffId(
  prisma: PrismaService,
  userId: string,
  tenantId: string,
): Promise<string | null> {
  const staff = await prisma.staff.findFirst({
    where: { user_id: userId, tenant_id: tenantId, deleted_at: null },
    select: { id: true },
  });
  return staff?.id ?? null;
}

/** As `resolveAssessorStaffId` but throws when the caller has no staff row —
 * used by the create path where assessor_id is a required FK to staff.id. */
export async function requireAssessorStaffId(
  prisma: PrismaService,
  userId: string,
  tenantId: string,
): Promise<string> {
  const id = await resolveAssessorStaffId(prisma, userId, tenantId);
  if (!id)
    throw new NotFoundException('No staff profile found for the current user');
  return id;
}
