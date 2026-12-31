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
import { SCHOOL_CAPABILITIES } from '../auth/role-grants/school-capability.catalogue';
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
): Promise<{
  adminGrantIds: string[];
  at: Date;
  /** The end of the issuer's own appointment; null when it has none. */
  appointmentEnd: Date | null;
}> {
  if (!actor.mfaVerified)
    refuseGrant('CAPABILITY_GRANT_SECOND_FACTOR_REQUIRED');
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
  const ends = admins.map((row) => row.effective_to?.getTime() ?? Infinity);
  const last = Math.max(...ends);
  return {
    adminGrantIds: admins.map((row) => row.id),
    at,
    appointmentEnd: Number.isFinite(last) ? new Date(last) : null,
  };
}

/**
 * FR-086: the role-grant step-up that admits this write serves one school, the
 * first it is used for. Each write records which step-up admitted it; a new
 * step-up starts afresh. Returns that step-up's id.
 */
export async function bindStepUp(
  tx: Prisma.TransactionClient,
  actor: PrincipalActor,
  sessionId: string,
  organizationId: string,
): Promise<string> {
  const elevation = await tx.session_elevations.findFirst({
    where: {
      tenant_id: actor.tenantId,
      user_id: actor.principalId,
      session_id: sessionId,
      purpose: 'ROLE_GRANT',
      revoked_at: null,
    },
    orderBy: { granted_at: 'desc' },
    select: { id: true },
  });
  if (!elevation) refuseGrant('CAPABILITY_GRANT_SECOND_FACTOR_REQUIRED');
  // Two schools at once would each find no earlier use without this.
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(
    hashtextextended(${`capability-step-up:${elevation.id}`}, 0))`;
  const elsewhere = await tx.audit_logs.findFirst({
    where: {
      tenant_id: actor.tenantId,
      user_id: actor.principalId,
      action: {
        in: [
          'access.school_capability.issued',
          'access.school_capability.revoked',
        ],
      },
      changes: { path: ['step_up'], equals: elevation.id },
      NOT: { school_id: organizationId },
    },
    select: { id: true },
  });
  if (elsewhere) refuseGrant('CAPABILITY_GRANT_STEP_UP_SCHOOL');
  return elevation.id;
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
  appointmentEnd: Date | null,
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
        effectiveTo: appointmentEnd,
        mfaCondition: 'NONE',
        grantId: adminGrantIds[0],
      },
    ],
  };
}

/**
 * The approver-naming store (school-scoped intent, every held duty under the
 * person lock, an intent-specific grant key). Its duty rules carry the
 * catalogue pairs, so naming an approver checks them too (FR-084).
 */
export function capabilityStore(
  tx: Prisma.TransactionClient,
  input: {
    tenantId: string;
    organizationId: string;
    reason: string;
  },
) {
  return nominationStore(tx, { ...input, family: '' });
}

/** The second factor the catalogue asks of this capability (FR-081). */
export function factorOf(capability: string): 'REQUIRED' | 'NONE' {
  return SCHOOL_CAPABILITIES[capability].mfa;
}
