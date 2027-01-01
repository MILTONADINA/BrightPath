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
 * Feature 09 J010 (PROVISIONAL): the ids GET /me/capabilities answers a person
 * the school has named to sign in the family, so the signer sees the screen.
 */
export const NAMED_SIGNER_SCREENS = {
  'communication.audience': { id: 'BP-COMMS-AUDIENCE-PUBLISH-001' },
  'communication.quiet_hours': { id: 'BP-COMMS-QUIET-HOURS-SIGN-001' },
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
  // The research approval screens' ways in (J011, J015). Each id is the pending
  // one its own route row cites, so no release list grows. Ledger BM-306
  // supervisor ruling 2026-12-23, owner confirms before main
  'university.research_ethics_approval': {
    id: 'university.research_ethics_approval.record',
    operation: 'university.research_ethics_approval.record',
  },
  'university.research_data_grant_issue': {
    id: 'university.research_data_grant.issue',
    operation: 'university.research_data_grant.issue',
  },
  // The supervision and examination screens' ways in (J012 to J014), each the
  // pending id of its own route row. Ledger BM-402
  // supervisor ruling 2026-12-23, owner confirms before main
  'university.research_supervisor_assignment': {
    id: 'university.research_supervisor_assignment.record',
    operation: 'university.research_supervisor_assignment.record',
  },
  'university.research_examiner_appointment': {
    id: 'university.research_examiner_appointment.record',
    operation: 'university.research_examiner_appointment.record',
  },
  'university.research_result_issue': {
    id: 'university.research_result.issue',
    operation: 'university.research_result.issue',
  },
} as const;
