/**
 * Feature 30 FR-072: the one answer to "does person P hold capability C at
 * school S of tenant T at `now`". Grant store only; backend Prisma bypasses
 * RLS, so every condition is written here. Nothing is cached.
 *
 * Not the authority for a tenant owner, a platform operator or a per-record
 * right (assigned course, guardian relationship, record ownership). Duty
 * pairs are refused at issue. It takes no lock: a write decided on this answer
 * can race a revocation.
 */
import { sessionFactorProven } from './session-second-factor';
import { ForbiddenException, Logger } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import { operationalSchoolWhere } from '../../common/operational-school-scope.helper';
import {
  requestGrantPrincipalId,
  requestTenantId,
} from '../../common/request-identity';
import {
  isSchoolRole,
  ROLE_CAPABILITIES,
  rolesHolding,
  SCHOOL_ROLES,
} from './first-school-role.catalogue';
import { afterId, readLiveGrantPages } from './live-grant-pages.helper';
import {
  isLiveOperatorProfile,
  liveSchoolRoleGrants,
  type RoleGrantClient,
} from './role-grant.resolver';
import {
  isSchoolCapability,
  SCHOOL_CAPABILITIES,
} from './school-capability.catalogue';

export type CapabilityHoldingClient = RoleGrantClient &
  Pick<Prisma.TransactionClient, 'organizations'>;

const PAGE = 200;

/**
 * Membership of a school, from the grant store: an operational leaf school of
 * the tenant, a live profile of that tenant, and a live staff role grant at
 * that school. A role label row is not read, and a guardian or learner role is
 * not membership. An ended or revoked role grant ends it.
 */
export async function isStaffMemberOfSchool(
  tenantId: string,
  organizationId: string,
  principalId: string,
  now: Date,
  tx: CapabilityHoldingClient,
): Promise<boolean> {
  if (!tenantId || !organizationId || !principalId) return false;
  const school = await tx.organizations.findFirst({
    where: {
      AND: [
        operationalSchoolWhere(tenantId, organizationId),
        { type: 'school', archived_at: null },
      ],
    },
    select: { id: true },
  });
  const holder = await tx.profiles.findFirst({
    where: { id: principalId, tenant_id: tenantId },
    select: { status: true, archived_at: true },
  });
  // The store's one liveness rule: present, not archived, active or unset.
  if (!school || !isLiveOperatorProfile(holder)) return false;
  const staff = await liveSchoolRoleGrants(tx, {
    tenantId,
    organizationId,
    principalId,
    roles: SCHOOL_ROLES,
    now,
  });
  return staff.length > 0;
}

/**
 * `principalId` is the REAL actor: the caller refuses impersonation first
 * (requireSchoolCapability does), because this reader cannot see it.
 *
 * True only for a capability of the closed catalogue that a grant holds under
 * the factors the caller has proved. When the catalogue or every holding grant
 * needs a second factor and `secondFactorVerified` is not true, the call throws
 * SECURITY.STEP_UP.REQUIRED so the caller can demand step-up.
 * `secondFactorVerified` is trusted as passed, never from a client value. Left
 * out, it is the proof of this request's session for this same person
 * (INV-AUTHZ-610), so no reader has to thread it.
 */
export async function holdsCapability(
  tenantId: string,
  organizationId: string,
  capability: string,
  principalId: string,
  now: Date,
  tx: CapabilityHoldingClient,
  secondFactorVerified = sessionFactorProven(principalId),
): Promise<boolean> {
  // An empty id must never widen a predicate.
  if (!tenantId || !organizationId || !capability || !principalId) return false;
  // Approver nominations and any other unlisted row are never answered.
  if (!isSchoolCapability(capability)) return false;
  const member = await isStaffMemberOfSchool(
    tenantId,
    organizationId,
    principalId,
    now,
    tx,
  );
  if (!member) return false;
  const roles = rolesHolding(capability).filter(
    (role) => role !== 'platform_operator',
  );
  const { rows } = await readLiveGrantPages({
    cap: PAGE,
    readPage: (after) =>
      tx.access_grants.findMany({
        where: {
          tenant_id: tenantId,
          organization_id: organizationId,
          scope_kind: 'SCHOOL',
          principal_id: principalId,
          status: 'ACTIVE',
          effective_from: { lte: now },
          // The reader is given no purpose.
          purposes: { isEmpty: true },
          AND: [
            { OR: [{ effective_to: null }, { effective_to: { gt: now } }] },
            {
              OR: [
                { role: { in: roles } },
                // A named grant only: one a delegable holder issued is not.
                {
                  role: null,
                  delegable: false,
                  operations: { has: capability },
                },
              ],
            },
          ],
          ...afterId(after),
        },
        select: { id: true, mfa_condition: true },
        orderBy: { id: 'asc' },
        take: PAGE,
      }),
    keepLive: async (page) => {
      if (page.length === 0) return page;
      const revoked = await tx.access_grant_revocations.findMany({
        where: {
          tenant_id: tenantId,
          grant_id: { in: page.map((row) => row.id) },
        },
        select: { grant_id: true },
        take: PAGE,
      });
      const gone = new Set(revoked.map((row) => row.grant_id));
      return page.filter((row) => !gone.has(row.id));
    },
  });
  // A read cut short can only hide a live row, so no row found answers no.
  if (rows.length === 0) return false;
  const factorNeeded =
    SCHOOL_CAPABILITIES[capability].mfa !== 'NONE' ||
    !rows.some((row) => row.mfa_condition === 'NONE');
  if (secondFactorVerified === true || !factorNeeded) return true;
  throw new DomainException(
    ErrorCode.SECURITY_STEP_UP_REQUIRED,
    'A second factor is required for this action',
  );
}

/** More schools, or more rows at one school, than these are not answered. */
const SCHOOL_BOUND = 200;
const ROW_BOUND = 1000;

/** Closed words only: no person, tenant or school. */
function overBound(capability?: string): never[] {
  new Logger('SchoolCapability').warn(
    `school_capability_list_over_bound_total${capability ? `{capability=${capability}}` : ''}`,
  );
  return [];
}

const isStepUp = (error: unknown): error is DomainException =>
  error instanceof DomainException &&
  error.code === ErrorCode.SECURITY_STEP_UP_REQUIRED;

/**
 * The schools of the tenant where the person holds the capability. The read
 * below only finds where to ask: every school is decided by holdsCapability.
 * Over SCHOOL_BOUND candidates it answers none and logs that. When no school
 * holds it without a second factor and one would with it, it throws the
 * step-up refusal, which names no school.
 */
export async function schoolsWhereCapabilityHeld(
  tenantId: string,
  capability: string,
  principalId: string,
  now: Date,
  tx: CapabilityHoldingClient,
  secondFactorVerified = sessionFactorProven(principalId),
): Promise<string[]> {
  if (!tenantId || !principalId || !isSchoolCapability(capability)) return [];
  const rows = await tx.access_grants.findMany({
    where: {
      tenant_id: tenantId,
      principal_id: principalId,
      scope_kind: 'SCHOOL',
      status: 'ACTIVE',
    },
    select: { organization_id: true },
    distinct: ['organization_id'],
    orderBy: { organization_id: 'asc' },
    take: SCHOOL_BOUND + 1,
  });
  const candidates = [...new Set(rows.map((row) => row.organization_id))];
  if (candidates.length > SCHOOL_BOUND) return overBound(capability);
  const held: string[] = [];
  let stepUp: DomainException | undefined;
  for (const school of candidates) {
    if (!school) continue;
    try {
      const holds = await holdsCapability(
        tenantId,
        school,
        capability,
        principalId,
        now,
        tx,
        secondFactorVerified,
      );
      if (holds) held.push(school);
    } catch (error) {
      if (!isStepUp(error)) throw error;
      stepUp = error;
    }
  }
  if (held.length === 0 && stepUp) throw stepUp;
  return held;
}

/**
 * The catalogued ids the person holds at the school, each decided by
 * holdsCapability. An id that needs a second factor the caller has not proved
 * is left out. Over ROW_BOUND rows it answers none and logs that.
 */
export async function capabilitiesHeldAt(
  tenantId: string,
  organizationId: string,
  principalId: string,
  now: Date,
  tx: CapabilityHoldingClient,
  secondFactorVerified = sessionFactorProven(principalId),
): Promise<string[]> {
  if (!tenantId || !organizationId || !principalId) return [];
  if (Object.keys(SCHOOL_CAPABILITIES).length === 0) return [];
  const rows = await tx.access_grants.findMany({
    where: {
      tenant_id: tenantId,
      organization_id: organizationId,
      principal_id: principalId,
      scope_kind: 'SCHOOL',
      status: 'ACTIVE',
    },
    select: { role: true, operations: true },
    orderBy: { id: 'asc' },
    take: ROW_BOUND + 1,
  });
  if (rows.length > ROW_BOUND) return overBound();
  const asked = new Set<string>(
    rows.flatMap((row): readonly string[] =>
      row.role && isSchoolRole(row.role)
        ? ROLE_CAPABILITIES[row.role]
        : row.operations,
    ),
  );
  const held: string[] = [];
  for (const capability of [...asked].filter(isSchoolCapability).sort()) {
    try {
      const holds = await holdsCapability(
        tenantId,
        organizationId,
        capability,
        principalId,
        now,
        tx,
        secondFactorVerified,
      );
      if (holds) held.push(capability);
    } catch (error) {
      if (!isStepUp(error)) throw error;
    }
  }
  return held;
}

/**
 * DISPLAY ONLY, never an admission decision: which catalogued capabilities a
 * screen may show the person at this school, those needing a second factor
 * included, because the screen appears first and the act demands the step-up
 * (FR-072b). Every act is still decided by holdsCapability. Only the capability
 * projection adapters may import this.
 */
export function capabilitiesVisibleAt(
  tenantId: string,
  organizationId: string,
  principalId: string,
  now: Date,
  tx: CapabilityHoldingClient,
): Promise<string[]> {
  return capabilitiesHeldAt(
    tenantId,
    organizationId,
    principalId,
    now,
    tx,
    true,
  );
}

/** The registered requirement a catalogue row is released under, if it names one. */
export function releaseRequirementOf(capability: string): string | undefined {
  if (!isSchoolCapability(capability)) return undefined;
  const row = SCHOOL_CAPABILITIES[capability] as { requirement?: string };
  return row.requirement;
}

type CapabilityRequest = Parameters<typeof requestGrantPrincipalId>[0] &
  Parameters<typeof requestTenantId>[0];

/**
 * The route guard form: tenant and actor come from the authenticated request,
 * an impersonated request is refused before any read, and a person who does
 * not hold the capability is refused.
 */
export async function requireSchoolCapability(
  request: CapabilityRequest,
  organizationId: string,
  capability: string,
  tx: CapabilityHoldingClient,
  secondFactorVerified?: boolean,
): Promise<void> {
  const actor = requestGrantPrincipalId(request);
  const held = await holdsCapability(
    requestTenantId(request),
    organizationId,
    capability,
    actor,
    new Date(),
    tx,
    secondFactorVerified,
  );
  if (held) return;
  // Closed words only: no person, tenant or school.
  new Logger('SchoolCapability').warn(
    `school_capability_denied_total{capability=${capability}}`,
  );
  throw new ForbiddenException({ code: ErrorCode.OPERATION_NOT_PERMITTED });
}
