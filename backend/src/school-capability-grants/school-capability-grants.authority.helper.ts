/**
 * Feature 30 FR-082 to FR-084: who may write a capability grant, and the grant
 * store it is written through. The school lock, the database clock, the person
 * duty lock and the reads are the approver-naming ones; only the capability
 * specifics are here. Backend Prisma bypasses RLS, so every read is predicated.
 */
import { PENDING_SCHOOL_ADMISSIONS } from '../auth/role-grants/pending-route-admissions';
import { ConflictException, ForbiddenException, Logger } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import {
  databaseNow,
  lockApproverSchool,
} from '../approver-grants/approver-grants-clock.helper';
import { activePerson } from '../approver-grants/approver-grants-read.helper';
import { nominationStore } from '../approver-grants/approver-grants-store.helper';
import type { PrincipalActor } from '../auth/principal-capabilities.guard';
import {
  requestDigest,
  type DelegableSet,
} from '../auth/principal-capabilities.helper';
import {
  assertGranteeInTenant,
  assertLeafSchool,
} from '../auth/role-grants/role-grant-rules.helper';
import { liveSchoolRoleGrants } from '../auth/role-grants/role-grant.resolver';
import {
  SCHOOL_CAPABILITIES,
  SCHOOL_CAPABILITY_PAIRS,
} from '../auth/role-grants/school-capability.catalogue';
import { isStaffMemberOfSchool } from '../auth/role-grants/school-capability-holding.helper';

export function refuseGrant(code: string): never {
  new Logger('SchoolCapabilityGrants').warn(`capability grant denied: ${code}`);
  throw new ForbiddenException({ code });
}

export function conflict(code: string): never {
  throw new ConflictException({ code });
}

/** FR-082: decided again on this transaction, under the school grant lock. */
export async function capabilityIssuer(
  tx: Prisma.TransactionClient,
  actor: PrincipalActor,
  organizationId: string,
): Promise<{ adminGrantIds: string[]; at: Date }> {
  await lockApproverSchool(tx, actor.tenantId, organizationId);
  // The time of this decision is read only now, after the lock.
  const at =
    (await databaseNow(tx)) ?? conflict('CAPABILITY_GRANT_CLOCK_UNAVAILABLE');
  await assertLeafSchool(tx, actor.tenantId, organizationId);
  const admins = await liveSchoolRoleGrants(tx, {
    tenantId: actor.tenantId,
    organizationId,
    principalId: actor.principalId,
    roles: [PENDING_SCHOOL_ADMISSIONS.named_capability.role],
    now: at,
  });
  if (
    !actor.mfaVerified ||
    actor.impersonated ||
    admins.length === 0 ||
    !(await isStaffMemberOfSchool(
      actor.tenantId,
      organizationId,
      actor.principalId,
      at,
      tx,
    ))
  )
    refuseGrant('CAPABILITY_GRANT_ISSUER_REQUIRED');
  return { adminGrantIds: admins.map((row) => row.id), at };
}

/** FR-083: never the issuer, always a staff member of exactly this school. */
export async function assertGrantee(
  tx: Prisma.TransactionClient,
  actor: PrincipalActor,
  organizationId: string,
  personId: string,
  at: Date,
): Promise<void> {
  if (personId === actor.principalId) refuseGrant('CAPABILITY_GRANT_SELF');
  await assertGranteeInTenant(tx, actor.tenantId, personId);
  if (!(await activePerson(tx, actor.tenantId, personId)))
    refuseGrant('CAPABILITY_GRANT_PERSON_UNAVAILABLE');
  if (
    !(await isStaffMemberOfSchool(
      actor.tenantId,
      organizationId,
      personId,
      at,
      tx,
    ))
  )
    refuseGrant('CAPABILITY_GRANT_PERSON_NOT_IN_SCHOOL');
}

/** The one capability the current decision lets this issuer grant. */
export function issuerAuthority(
  organizationId: string,
  capability: string,
  adminGrantIds: string[],
): DelegableSet {
  return {
    canIssue: true,
    scopeKind: 'SCHOOL',
    organizationId,
    authorityStamp: requestDigest([...adminGrantIds].sort()),
    operations: [
      {
        operationId: capability,
        scopeKind: 'SCHOOL',
        organizationId,
        forbiddenPurposes: [],
        purposes: [],
        effectiveTo: null,
        mfaCondition: 'NONE',
        grantId: adminGrantIds[0],
      },
    ],
  };
}

/**
 * The approver-naming store (school-scoped intent, every held duty under the
 * person lock, an intent-specific grant key), with the catalogue pairs added to
 * the recorded and published duty rules (FR-084).
 */
export function capabilityStore(
  tx: Prisma.TransactionClient,
  input: {
    tenantId: string;
    organizationId: string;
    reason: string;
  },
) {
  const base = nominationStore(tx, { ...input, family: '' });
  return {
    ...base,
    dutyConflicts: async (tenantId: string, organizationId: string | null) => [
      ...(await base.dutyConflicts(tenantId, organizationId)),
      ...SCHOOL_CAPABILITY_PAIRS.map(([operation_a, operation_b]) => ({
        operation_a,
        operation_b,
      })),
    ],
  };
}

/** The second factor the catalogue asks of this capability (FR-081). */
export function factorOf(capability: string): 'REQUIRED' | 'NONE' {
  return SCHOOL_CAPABILITIES[capability].mfa;
}
