import type { Prisma } from '@prisma/client';
import { ErrorCode } from '../common/errors/error-codes';
import {
  canonicalPersonId,
  canonicalSchoolId,
  canonicalTenantId,
} from './canonical-ids.helper';
import { derivedIntentId } from './principal-grant-transition.helper';
import { liveSchoolRoleGrantRead } from './role-grants/role-grant.resolver';
import {
  grantorAuthorized,
  refuse,
} from './role-grants/role-grant-rules.helper';

/**
 * What every exit path shares about role grants (FEATURE-30 FR-019): the two
 * administrator rules, and ending a role grant by an appended fact. Every read
 * and write carries the tenant predicate (service_role bypasses RLS).
 */

export const EXIT_REASON = 'EXIT_FENCE';
const PAGE = 100;

export interface OpenGrant {
  id: string;
  organization_id: string | null;
  role: string | null;
  version: number;
  effective_from: Date;
}

/**
 * Every unrevoked, unexpired grant matching `scope`, scheduled ones included,
 * one keyset page at a time: a removal stops at no ceiling and holds no more
 * than a page (FR-036, INV-TRUTH-006). Ending a row keeps its id, so the
 * keyset stays stable while the caller writes.
 */
export async function* openGrantPages(
  tx: Prisma.TransactionClient,
  input: { tenantId: string; principalId: string; now: Date },
  scope: Prisma.access_grantsWhereInput,
): AsyncGenerator<OpenGrant[]> {
  let after: string | null = null;
  for (;;) {
    const page: OpenGrant[] = await tx.access_grants.findMany({
      where: {
        tenant_id: input.tenantId,
        principal_id: input.principalId,
        status: 'ACTIVE',
        AND: [
          {
            OR: [{ effective_to: null }, { effective_to: { gt: input.now } }],
          },
          scope,
        ],
        ...(after ? { id: { gt: after } } : {}),
      },
      select: {
        id: true,
        organization_id: true,
        role: true,
        version: true,
        effective_from: true,
      },
      orderBy: { id: 'asc' },
      take: PAGE,
    });
    if (page.length === 0) return;
    const revoked: { grant_id: string }[] =
      await tx.access_grant_revocations.findMany({
        where: {
          tenant_id: input.tenantId,
          grant_id: { in: page.map((g) => g.id) },
        },
        select: { grant_id: true },
        take: PAGE,
      });
    const gone = new Set(revoked.map((r) => r.grant_id));
    const open = page.filter((g) => !gone.has(g.id));
    if (open.length > 0) yield open;
    if (page.length < PAGE) return;
    after = page[page.length - 1].id;
  }
}

/**
 * BP-GRANT-REVOKE-001: a school is never left without a current school
 * administrator. Refuses when `principalId` is the only one at this school.
 */
export async function assertSchoolKeepsAdministrator(
  tx: Prisma.TransactionClient,
  input: {
    tenantId: string;
    organizationId: string;
    principalId: string;
    now: Date;
  },
): Promise<void> {
  const { rows, complete } = await liveSchoolRoleGrantRead(tx, {
    tenantId: input.tenantId,
    organizationId: input.organizationId,
    roles: ['school_administrator'],
    now: input.now,
  });
  if (rows.some((g) => g.principal_id !== input.principalId)) return;
  if (complete && rows.length === 0) return;
  refuse(
    ErrorCode.ACCESS_GRANT_LAST_ADMINISTRATOR,
    'A school must keep at least one current administrator',
  );
}

/**
 * BP-GRANT-ISSUE-001 ceiling: a removal ends a school_administrator grant, live
 * or scheduled, only for someone who may revoke it. A legacy label is not one.
 */
export async function assertMayEndAdministrator(
  tx: Prisma.TransactionClient,
  input: {
    tenantId: string;
    organizationId: string;
    actorId: string;
    now: Date;
  },
): Promise<void> {
  const grantor = await grantorAuthorized(tx, {
    actorId: input.actorId,
    role: 'school_administrator',
    tenantId: input.tenantId,
    organizationId: input.organizationId,
    sessionTenantId: input.tenantId,
    now: input.now,
  });
  if (!grantor)
    refuse(
      ErrorCode.ACCESS_GRANT_CEILING_EXCEEDED,
      'This grant exceeds your own authority',
    );
}

/**
 * Both rules for one school, for an exit that would end the leaver's
 * administrator grant there. A leaver who holds none is not asked.
 */
export async function assertAdministratorRemovable(
  tx: Prisma.TransactionClient,
  given: {
    tenantId: string;
    organizationId: string;
    principalId: string;
    actorId: string;
    now: Date;
  },
): Promise<void> {
  // One spelling before any comparison (feature-30 FR-034).
  const input = {
    tenantId: canonicalTenantId(given.tenantId),
    organizationId: canonicalSchoolId(given.organizationId),
    principalId: canonicalPersonId(given.principalId),
    actorId: canonicalPersonId(given.actorId),
    now: given.now,
  };
  let held = false;
  let live = false;
  for await (const page of openGrantPages(tx, input, {
    scope_kind: 'SCHOOL',
    organization_id: input.organizationId,
    role: 'school_administrator',
  })) {
    held = true;
    live ||= page.some((g) => g.effective_from <= input.now);
  }
  if (!held) return;
  if (live) await assertSchoolKeepsAdministrator(tx, input);
  await assertMayEndAdministrator(tx, input);
}

/** Ends role grants by an appended revocation fact and REVOKED event. */
export async function endRoleGrants(
  tx: Prisma.TransactionClient,
  input: { tenantId: string; actorId: string; flowRef: string; now: Date },
  grants: readonly Pick<OpenGrant, 'id' | 'organization_id' | 'version'>[],
): Promise<void> {
  if (grants.length === 0) return;
  const facts = grants.map((grant) => {
    if (!grant.organization_id) {
      throw new Error('A role grant without a school cannot be revoked');
    }
    const intentId = derivedIntentId(
      'exit',
      input.flowRef,
      grant.id,
      String(grant.version),
    );
    return {
      grant,
      common: {
        tenant_id: input.tenantId,
        organization_id: grant.organization_id,
        grant_id: grant.id,
        intent_id: intentId,
        request_digest: intentId.replace(/-/g, '').padEnd(64, '0'),
        reason: EXIT_REASON,
      },
    };
  });
  await tx.access_grant_revocations.createMany({
    data: facts.map(({ common }) => ({
      ...common,
      revoked_by: input.actorId,
      revoked_at: input.now,
    })),
  });
  await tx.access_grant_events.createMany({
    data: facts.map(({ grant, common }) => ({
      ...common,
      kind: 'REVOKED',
      from_version: grant.version,
      to_version: grant.version,
      effective_at: input.now,
      actor_id: input.actorId,
    })),
  });
}
