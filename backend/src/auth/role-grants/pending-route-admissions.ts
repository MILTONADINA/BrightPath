/**
 * Feature 41 FR-009d and FR-009e (PROVISIONAL, ledger BM-126). One table, read
 * by the route guards and by the publication in GET /me/capabilities. Changing
 * an id or a role is one line here. The portal's generated id list reads it too,
 * so every value stays a string literal.
 */
import type { Prisma } from '@prisma/client';
import {
  isLiveOperatorProfile,
  liveSchoolRoleGrants,
  type RoleGrantClient,
} from './role-grant.resolver';

/** Ids with no register row yet, and the role grant at the school that admits. */
export const PENDING_SCHOOL_ADMISSIONS = {
  hire: { id: 'BP-EMPLOYMENT-HIRE-001', role: 'school_administrator' },
  named_capability: {
    id: 'BP-NAMED-CAPABILITY-001',
    role: 'school_administrator',
  },
  named_approver: {
    id: 'BP-NAMED-CAPABILITY-001',
    role: 'school_administrator',
  },
} as const;

/**
 * Approver families whose approve route is catalogued under a PENDING
 * REGISTRATION id: that id, and the catalogue operation that approves.
 */
export const APPROVER_DUTY_FAMILIES = {
  cohort_section_link: {
    id: 'BP-ENROLMENT-SECTION-LINK-001',
    operation: 'enrolment.cohort_section_link.publish',
  },
} as const;

export type SchoolRoleClient = RoleGrantClient &
  Pick<Prisma.TransactionClient, 'organizations' | 'profiles'>;

/**
 * A live role grant of this role at this active school of the tenant, held by a
 * live profile. A role label is never read.
 */
export async function holdsSchoolRole(
  client: SchoolRoleClient,
  scope: { tenantId: string; organizationId: string; actorId: string },
  role: (typeof PENDING_SCHOOL_ADMISSIONS)[keyof typeof PENDING_SCHOOL_ADMISSIONS]['role'],
): Promise<boolean> {
  const school = await client.organizations.findFirst({
    where: {
      id: scope.organizationId,
      tenant_id: scope.tenantId,
      type: 'school',
      is_active: true,
      archived_at: null,
    },
    select: { id: true },
  });
  const actor = await client.profiles.findFirst({
    where: { id: scope.actorId, tenant_id: scope.tenantId },
    select: { status: true, archived_at: true },
  });
  if (!school || !isLiveOperatorProfile(actor)) return false;
  const grants = await liveSchoolRoleGrants(client, {
    tenantId: scope.tenantId,
    organizationId: scope.organizationId,
    principalId: scope.actorId,
    roles: [role],
    now: new Date(),
  });
  return grants.length > 0;
}
