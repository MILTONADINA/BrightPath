/**
 * Feature 41 FR-009d and FR-009e (PROVISIONAL, ledger BM-126). One table, read
 * by the route guards and by the publication in GET /me/capabilities. Changing
 * an id or a role is one line here. The portal's generated id list reads it too,
 * so every value stays a string literal.
 *
 * Feature 41 FR-009e (PROVISIONAL, ledger BM-126): approver families whose
 * approve route is catalogued under a PENDING REGISTRATION id: that id, and the
 * catalogue operation that approves. The portal's generated id list reads this
 * table, so every value stays a string literal.
 */
import type { Prisma } from '@prisma/client';
import {
  isLiveOperatorProfile,
  liveSchoolRoleGrants,
  type RoleGrantClient,
} from './role-grant.resolver';

/** Ids with no register row yet, and the role grant at the school that admits. */
export const PENDING_SCHOOL_ADMISSIONS = {
  // Reason: hiring has no register row (feature 17 D17-HIRE).
  // Ledger BM-070, BM-126. Review file: merge-receipts/verifier-projection-follow-ups-645b28868a.json
  // supervisor ruling 2026-12-23, owner confirms before main
  hire: { id: 'BP-EMPLOYMENT-HIRE-001', role: 'school_administrator' },
  // Reason: no registered id fits the grant and withdrawal rows (BM-139).
  // Ledger BM-139, BM-126. Review file: merge-receipts/verifier-projection-follow-ups-645b28868a.json
  // supervisor ruling 2026-12-23, owner confirms before main
  named_capability: {
    id: 'BP-NAMED-CAPABILITY-001',
    role: 'school_administrator',
  },
  // Reason: the approver rows cite the same one requirement.
  // Ledger BM-139, BM-126. Review file: merge-receipts/verifier-projection-follow-ups-645b28868a.json
  // supervisor ruling 2026-12-23, owner confirms before main
  named_approver: {
    id: 'BP-NAMED-CAPABILITY-001',
    role: 'school_administrator',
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

/**
 * J137, J173, J174, J085 and J161: the menu entry of a governed
 * request-and-review page. Presentation only; no guard reads these ids. An
 * entry is shown to a holder of one of the drafter capabilities, or to a
 * school-named approver of one of the families, at the acting school.
 */
export const PENDING_SCREEN_ENTRIES = {
  alumni_policies: {
    id: 'alumni.policies.open',
    capabilities: [
      'alumni.quiet_hours.propose',
      'alumni.directory_disclosure.propose',
      'alumni.cost_owner.request',
    ],
    families: [
      'alumni.quiet_hours',
      'alumni.directory_disclosure',
      'alumni.cost_owner',
    ],
  },
  tvet_governed_records: {
    id: 'tvet.governed_records.open',
    capabilities: [
      'tvet.placement_record_request.create',
      'tvet.assessor_qualification_request.create',
    ],
    families: ['placement_records', 'competency_assessor_qualifications'],
  },
} as const;

/**
 * FR-009e approver families.
 */
export const APPROVER_DUTY_FAMILIES = {
  // Reason: no release selector reads a disabled marker, so a list A id would enable the rows.
  // Ledger BM-147. Review file: merge-receipts/verifier-section-link-pending-id-b3695919f9.json
  // supervisor ruling 2026-12-23, owner confirms before main
  cohort_section_link: {
    id: 'BP-ENROLMENT-SECTION-LINK-001',
    operation: 'enrolment.cohort_section_link.publish',
  },
} as const;
