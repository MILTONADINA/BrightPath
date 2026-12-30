import type { PrismaService } from '../prisma/prisma.service';
import { currentSchoolGrantRead } from './role-grants/current-school-role-grants.helper';
import type { SchoolGrantRead } from './role-grants/school-capability-grants.helper';

/**
 * ADR-006 / ADR-007 §6-§7: the ONE leaf school of the request snapshot, the
 * SCHOOL(tenant_id, leaf_school_id) scope the release gate matches against
 * "the authenticated principal's durable relationship".
 *
 * The school-naming facts are the principal's `user_roles` organizations in
 * its tenant, exactly as before. A principal whose user_roles name NO school
 * (the grant-only principal: OWNER-GRANT-001 invitation acceptance and
 * BP-GRANT-ISSUE-001 write only the grant, never a user_roles row) is named
 * instead by its CURRENT SCHOOL role grants in its tenant, read through the
 * one "current school role grants" helper: ACTIVE, effective now, no
 * revocation fact, explicit tenant predicate, active unarchived leaf school.
 *
 * The server selects a leaf only when those facts name exactly one
 * organization, that organization is an active non-group organization of the
 * same tenant, and the profile (when it names one) agrees. A grant read that
 * hit its row cap is incomplete and names no leaf. Anything else is null, and
 * null is never a wildcard. Nothing is read from the request.
 *
 * INV-SCALE-001: the grant read is returned with the leaf and remembered
 * for the request snapshot, so SchoolCapabilityGuard derives its
 * capabilities from the SAME rows instead of reading them a second time.
 */
export type LeafSchoolPrisma = Pick<
  PrismaService,
  | 'organizations'
  | 'access_grants'
  | 'access_grant_revocations'
  | 'platform_grant_revocations'
  | 'profiles'
>;

export interface LeafRoleRow {
  readonly organization_id: string | null;
}

export interface LeafSchoolResolution {
  readonly leafSchoolId: string | null;
  /** The principal's current SCHOOL grant read, when this resolution issued it. */
  readonly schoolGrants: SchoolGrantRead | null;
}

export async function resolveLeafSchool(
  prisma: LeafSchoolPrisma,
  tenantId: string | null,
  principalId: string,
  profileOrganizationId: string | null,
  roleRows: readonly LeafRoleRow[],
): Promise<LeafSchoolResolution> {
  if (!tenantId) return { leafSchoolId: null, schoolGrants: null };
  const labelled = [
    ...new Set(
      roleRows.map((r) => r.organization_id).filter((id): id is string => !!id),
    ),
  ];
  // Only a principal whose user_roles name no school reads the grant store:
  // every principal with a label school keeps exactly its previous leaf.
  const schoolGrants =
    labelled.length > 0
      ? null
      : await currentSchoolGrantRead(prisma, tenantId, principalId);
  // A read that hit its row cap is not the principal's complete set of
  // schools (revocations are filtered after the cap): it names no leaf.
  const granted =
    schoolGrants && schoolGrants.complete
      ? [...new Set(schoolGrants.rows.map((g) => g.organizationId))]
      : [];
  const named = schoolGrants ? granted : labelled;
  return {
    leafSchoolId: await leafOf(prisma, tenantId, named, profileOrganizationId),
    schoolGrants,
  };
}

/**
 * INV-SCALE-001 request-scoped memo: the grant read a snapshot build issued,
 * keyed by that (per-request, frozen) snapshot object, so it lives exactly as
 * long as the request's snapshot and never reaches another request.
 */
const grantReads = new WeakMap<object, SchoolGrantRead>();

export function rememberSchoolGrants<T extends object>(
  snapshot: T,
  read: SchoolGrantRead | null,
): T {
  if (read) grantReads.set(snapshot, read);
  return snapshot;
}

/** The grant read the build of `snapshot` issued, if it issued one. */
export function schoolGrantsOf(snapshot: object): SchoolGrantRead | null {
  return grantReads.get(snapshot) ?? null;
}

async function leafOf(
  prisma: LeafSchoolPrisma,
  tenantId: string,
  named: readonly string[],
  profileOrganizationId: string | null,
): Promise<string | null> {
  if (named.length !== 1) return null;
  const candidate = named[0];
  if (profileOrganizationId && profileOrganizationId !== candidate) return null;
  const org = await prisma.organizations.findFirst({
    where: { id: candidate, tenant_id: tenantId },
    select: { id: true, type: true, is_active: true },
  });
  if (!org || org.is_active === false || org.type === 'group') return null;
  return org.id;
}
