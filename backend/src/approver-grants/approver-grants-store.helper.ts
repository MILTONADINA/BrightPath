import { ConflictException, ForbiddenException, Logger } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { createPrismaGrantStore } from '../auth/principal-grant.store';
import { liveSchoolRoleGrants } from '../auth/role-grants/role-grant.resolver';
import {
  assertGranteeInTenant,
  assertLeafSchool,
} from '../auth/role-grants/role-grant-rules.helper';
import {
  databaseNow,
  lockApproverSchool,
} from './approver-grants-clock.helper';
import {
  requestDigest,
  type DelegableSet,
} from '../auth/principal-capabilities.helper';
import type { PrincipalActor } from '../auth/principal-capabilities.guard';
import {
  activePerson,
  nominations,
  schoolGrant,
  schoolMember,
  tenantDuties,
  type SchoolGrant,
} from './approver-grants-read.helper';
import { approverOperation } from './approver-families';

export async function nominationAuthority(
  tx: Prisma.TransactionClient,
  actor: PrincipalActor,
  organizationId: string,
  family: string,
): Promise<{ authority: DelegableSet; at: Date }> {
  await lockApproverSchool(tx, actor.tenantId, organizationId);
  // The time of this decision is read only now, after the lock (FR-026).
  const at = await databaseNow(tx);
  if (!at) throw new ConflictException({ code: 'APPROVER_CLOCK_UNAVAILABLE' });
  await assertLeafSchool(tx, actor.tenantId, organizationId);
  const admins = await liveSchoolRoleGrants(tx, {
    tenantId: actor.tenantId,
    organizationId,
    principalId: actor.principalId,
    roles: ['school_administrator'],
    now: at,
  });
  if (
    !actor.mfaVerified ||
    actor.impersonated ||
    admins.length === 0 ||
    !(await activePerson(tx, actor.tenantId, actor.principalId))
  ) {
    new Logger('ApproverGrants').warn('nomination denied: issuer required');
    throw new ForbiddenException({ code: 'APPROVER_ISSUER_REQUIRED' });
  }
  // The current decision authorizes nomination, not approval, by a school's
  // independently issued administrator. Do not add approval to its role catalogue.
  const authority: DelegableSet = {
    canIssue: true,
    scopeKind: 'SCHOOL',
    organizationId,
    authorityStamp: requestDigest(admins.map((row) => row.id).sort()),
    operations: [
      {
        operationId: approverOperation(family),
        scopeKind: 'SCHOOL',
        organizationId,
        forbiddenPurposes: [],
        purposes: [],
        effectiveTo: null,
        mfaCondition: 'NONE',
        grantId: admins[0].id,
      },
    ],
  };
  return { authority, at };
}

/** Retains the canonical issuer's self/ceiling/duty/intent rules and grant/event
 * writers. Only its school-nomination specialization is supplied here.
 */
export function nominationStore(
  tx: Prisma.TransactionClient,
  input: {
    tenantId: string;
    organizationId: string;
    family: string;
    reason: string;
    parentGrantId?: string;
  },
) {
  const base = createPrismaGrantStore(tx);
  return {
    ...base,
    async findGrantByIntent(tenantId: string, intentId: string) {
      const row = await tx.access_grants.findFirst({
        where: {
          tenant_id: tenantId,
          organization_id: input.organizationId,
          scope_kind: 'SCHOOL',
          intent_id: intentId,
        },
      });
      return row ? schoolGrant(row) : null;
    },
    async findLiveGrantSet(query: { principalId: string; at: Date }) {
      // Every duty held here: at this school and tenant-wide (FR-035). Each
      // read refuses past its cap, so what is returned is the whole set.
      const school = await nominations(tx, {
        tenantId: input.tenantId,
        organizationId: input.organizationId,
        personId: query.principalId,
        at: query.at,
        includeScheduled: true,
      });
      const wide = await tenantDuties(
        tx,
        input.tenantId,
        query.principalId,
        query.at,
      );
      return { grants: [...school, ...wide], complete: true };
    },
    /** The recorded pairs, refused past the cap (the store's read stops there
     * without saying so), plus whatever the grant store itself holds in force:
     * it is the one reader that knows the published duty rules (feature-82
     * FR-017), so a nomination is held to the rules every grant is held to.
     */
    async dutyConflicts(tenantId: string, organizationId: string | null) {
      const recorded = await tx.access_duty_conflicts.findMany({
        where: {
          tenant_id: tenantId,
          OR: [{ organization_id: null }, { organization_id: organizationId }],
        },
        select: { operation_a: true, operation_b: true },
        take: 201,
      });
      if (recorded.length > 200)
        throw new ConflictException({ code: 'APPROVER_LOOKUP_INCOMPLETE' });
      return [
        ...recorded,
        ...(await base.dutyConflicts(tenantId, organizationId)),
      ];
    },
    createGrant: (grant: Parameters<typeof base.createGrant>[0]) =>
      base.createGrant({
        ...grant,
        parent_grant_id: input.parentGrantId ?? null,
        // Immutable revoked facts retain ACTIVE status. An intent-specific identity
        // permits a new authorized nomination without rewriting the previous row.
        grant_key: requestDigest({
          identity: grant.grant_key,
          intent: grant.intent_id,
        }),
      }),
    appendEvent: (event: Parameters<typeof base.appendEvent>[0]) =>
      base.appendEvent({ ...event, reason: input.reason }),
  };
}

export async function nominationTarget(
  tx: Prisma.TransactionClient,
  tenantId: string,
  organizationId: string,
  family: string,
  grantId: string,
): Promise<SchoolGrant> {
  const row = await tx.access_grants.findFirst({
    where: {
      id: grantId,
      tenant_id: tenantId,
      organization_id: organizationId,
      scope_kind: 'SCHOOL',
      role: null,
      operations: { equals: [approverOperation(family)] },
    },
  });
  if (!row) {
    new Logger('ApproverGrants').warn('nomination denied: target unavailable');
    throw new ForbiddenException({ code: 'APPROVER_GRANT_NOT_FOUND' });
  }
  return schoolGrant(row);
}

export async function assertNominee(
  tx: Prisma.TransactionClient,
  actor: PrincipalActor,
  organizationId: string,
  personId: string,
) {
  await assertGranteeInTenant(tx, actor.tenantId, personId);
  if (personId === actor.principalId) {
    new Logger('ApproverGrants').warn('nomination denied: self naming');
    throw new ForbiddenException({ code: 'APPROVER_SELF_NAMING' });
  }
  if (!(await activePerson(tx, actor.tenantId, personId))) {
    new Logger('ApproverGrants').warn('nomination denied: person unavailable');
    throw new ForbiddenException({ code: 'APPROVER_PERSON_UNAVAILABLE' });
  }
  if (!(await schoolMember(tx, actor.tenantId, organizationId, personId))) {
    new Logger('ApproverGrants').warn('nomination denied: membership required');
    throw new ForbiddenException({ code: 'APPROVER_PERSON_NOT_IN_SCHOOL' });
  }
}

export function requireReason(reason: string) {
  if (typeof reason !== 'string' || !reason.trim() || reason.length > 500) {
    throw new ConflictException({ code: 'APPROVER_REASON_REQUIRED' });
  }
}
