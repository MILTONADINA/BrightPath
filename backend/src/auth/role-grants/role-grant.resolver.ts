import { Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import {
  type FirstSchoolRole,
  rolesHolding,
} from './first-school-role.catalogue';
import { afterId, readLiveGrantPages } from './live-grant-pages.helper';

/**
 * The ONE answer to "does principal P hold capability C in tenant T, school S,
 * now" (OWNER-GRANT-001). It reads only the grant store: a current role grant
 * (effective_from <= now < effective_to, no revocation fact) whose role's
 * closed catalogue entry contains C. Revoked, expired, not-yet-effective,
 * other-tenant and sibling-school grants answer no. Every query carries the
 * explicit tenant and leaf-school predicates: backend Prisma is service_role
 * and bypasses RLS. Nothing is cached, so a revocation is seen at the next
 * protected boundary (BP-REVOCATION-001).
 */
export type RoleGrantClient = Pick<
  Prisma.TransactionClient,
  | 'access_grants'
  | 'access_grant_revocations'
  | 'platform_grant_revocations'
  | 'profiles'
  | 'release_authority_key_revocations'
>;

export interface RoleGrantRow {
  id: string;
  tenant_id: string | null;
  organization_id: string | null;
  principal_id: string;
  role: string | null;
  granted_by: string;
  effective_from: Date;
  effective_to: Date | null;
}

const LIVE_ROLE_GRANT_MAX = 200;

const ROW_SELECT = {
  id: true,
  tenant_id: true,
  organization_id: true,
  principal_id: true,
  role: true,
  granted_by: true,
  effective_from: true,
  effective_to: true,
} as const;

function currentWindow(now: Date, includeScheduled = false) {
  return {
    // A grant fenced by status (feature 30 exit or revoke) is never current.
    status: 'ACTIVE',
    ...(includeScheduled ? {} : { effective_from: { lte: now } }),
    OR: [{ effective_to: null }, { effective_to: { gt: now } }],
  };
}

async function withoutRevoked(
  client: RoleGrantClient,
  rows: RoleGrantRow[],
  tenantId: string | null,
): Promise<RoleGrantRow[]> {
  if (rows.length === 0) return rows;
  const grantIds = rows.map((r) => r.id);
  // A PLATFORM grant (no tenant) is revoked by its own closed fact table;
  // a tenant grant by access_grant_revocations under its tenant predicate.
  const revoked = tenantId
    ? await client.access_grant_revocations.findMany({
        where: { tenant_id: tenantId, grant_id: { in: grantIds } },
        select: { grant_id: true },
        take: LIVE_ROLE_GRANT_MAX,
      })
    : await client.platform_grant_revocations.findMany({
        where: { grant_id: { in: grantIds } },
        select: { grant_id: true },
        take: LIVE_ROLE_GRANT_MAX,
      });
  const gone = new Set(revoked.map((r) => r.grant_id));
  return rows.filter((r) => !gone.has(r.id));
}

export interface LiveSchoolRoleGrantInput {
  tenantId: string;
  organizationId: string;
  roles: readonly FirstSchoolRole[];
  principalId?: string;
  now: Date;
  includeScheduled?: boolean;
}

/**
 * Current SCHOOL role grants at exactly one tenant + leaf school.
 * `includeScheduled` also returns not-yet-effective grants (used only by the
 * duplicate and duty-conflict refusals, never to authorize).
 */
export async function liveSchoolRoleGrants(
  client: RoleGrantClient,
  input: LiveSchoolRoleGrantInput,
): Promise<RoleGrantRow[]> {
  return (await liveSchoolRoleGrantRead(client, input)).rows;
}

/**
 * The same read with its completeness: `rows` are live (revocations are
 * filtered per page before the cap counts them), and `complete` is false
 * when the cap or the page budget was reached, so a narrow answer is not
 * "this principal holds no other such grant".
 */
export async function liveSchoolRoleGrantRead(
  client: RoleGrantClient,
  input: LiveSchoolRoleGrantInput,
): Promise<{ rows: RoleGrantRow[]; complete: boolean }> {
  if (!input.tenantId || !input.organizationId || input.roles.length === 0) {
    return { rows: [], complete: true };
  }
  return readLiveGrantPages({
    cap: LIVE_ROLE_GRANT_MAX,
    readPage: async (after) =>
      (await client.access_grants.findMany({
        where: {
          tenant_id: input.tenantId,
          organization_id: input.organizationId,
          scope_kind: 'SCHOOL',
          role: { in: [...input.roles] },
          ...(input.principalId ? { principal_id: input.principalId } : {}),
          ...currentWindow(input.now, input.includeScheduled),
          ...afterId(after),
        },
        select: ROW_SELECT,
        orderBy: { id: 'asc' },
        take: LIVE_ROLE_GRANT_MAX,
      })) as RoleGrantRow[],
    keepLive: (page) => withoutRevoked(client, page, input.tenantId),
  });
}

/**
 * Every current SCHOOL role grant one principal holds anywhere in one tenant
 * (INV-AUTHZ-154: the ceiling of an account is its highest grant at ANY school,
 * not only the actor's). Tenant and principal predicates are explicit; nothing
 * is read for another tenant. `complete` is false when the cap or page budget
 * was reached, so the caller must refuse rather than decide from a partial read.
 */
export async function liveTenantSchoolRoleGrantRead(
  client: RoleGrantClient,
  input: {
    tenantId: string;
    principalId: string;
    roles: readonly FirstSchoolRole[];
    now: Date;
  },
): Promise<{ rows: RoleGrantRow[]; complete: boolean }> {
  if (!input.tenantId || !input.principalId || input.roles.length === 0) {
    return { rows: [], complete: true };
  }
  return readLiveGrantPages({
    cap: LIVE_ROLE_GRANT_MAX,
    readPage: async (after) =>
      (await client.access_grants.findMany({
        where: {
          tenant_id: input.tenantId,
          scope_kind: 'SCHOOL',
          role: { in: [...input.roles] },
          principal_id: input.principalId,
          ...currentWindow(input.now),
          ...afterId(after),
        },
        select: ROW_SELECT,
        orderBy: { id: 'asc' },
        take: LIVE_ROLE_GRANT_MAX,
      })) as RoleGrantRow[],
    keepLive: (page) => withoutRevoked(client, page, input.tenantId),
  });
}

/**
 * A PLATFORM grant counts only while its principal's profile is live: present,
 * not archived and status 'active' (or the column default, NULL). A disabled,
 * suspended, archived or otherwise inactive operator profile never holds the
 * platform-operator role, never blocks the bootstrap and never counts as "the
 * other live operator" in the last-operator rule (grant-rewire review F5).
 */
export function isLiveOperatorProfile(
  profile:
    { status?: string | null; archived_at?: Date | null } | null | undefined,
): boolean {
  if (!profile || profile.archived_at) return false;
  return profile.status == null || profile.status === 'active';
}

async function withLiveOperatorProfiles(
  client: RoleGrantClient,
  rows: RoleGrantRow[],
): Promise<RoleGrantRow[]> {
  if (rows.length === 0) return rows;
  const ids = [...new Set(rows.map((r) => r.principal_id))];
  const profiles = await client.profiles.findMany({
    where: { id: { in: ids } },
    select: { id: true, status: true, archived_at: true },
    take: ids.length,
  });
  const live = new Set(profiles.filter(isLiveOperatorProfile).map((p) => p.id));
  return rows.filter((r) => live.has(r.principal_id));
}

/**
 * Current PLATFORM (control-plane) grants of one principal, rows only. An
 * empty list may mean the read was incomplete: only a caller that DENIES on
 * an empty list may use this; every other caller uses the Read twin.
 */
export async function livePlatformRoleGrants(
  client: RoleGrantClient,
  input: { principalId: string; now: Date },
): Promise<RoleGrantRow[]> {
  return (await livePlatformRoleGrantRead(client, input)).rows;
}

/**
 * INV-AUTHZ-355: the platform authority of a caller, the ONE rule for every
 * decision that admits or widens on a platform grant: a principal with no
 * tenant that holds a live operator grant. A school-bound or profile-less
 * principal holds none, whatever rows exist. Reads that only refuse or demand
 * more use livePlatformRoleGrantRead instead.
 */
export async function platformOperatorAuthorityRead(
  client: RoleGrantClient,
  input: { principalId: string; now: Date },
): Promise<{ rows: RoleGrantRow[]; complete: boolean }> {
  const none = { rows: [], complete: true };
  if (!input.principalId) return none;
  const profile = await client.profiles.findUnique({
    where: { id: input.principalId },
    select: { tenant_id: true },
  });
  if (!profile || profile.tenant_id !== null) return none;
  return livePlatformRoleGrantRead(client, input);
}

/** The yes/no form of platformOperatorAuthorityRead. */
export async function holdsLivePlatformOperator(
  client: RoleGrantClient,
  principalId: string,
  now: Date = new Date(),
): Promise<boolean> {
  const held = await platformOperatorAuthorityRead(client, {
    principalId,
    now,
  });
  return held.rows.length > 0;
}

/**
 * The same single-principal read with its completeness (INV-TRUTH-004):
 * `complete` is false when revoked rows used the page budget, so an empty
 * answer is then not "holds no platform grant".
 */
export async function livePlatformRoleGrantRead(
  client: RoleGrantClient,
  input: { principalId: string; now: Date },
): Promise<{ rows: RoleGrantRow[]; complete: boolean }> {
  return livePlatformGrantReadFor(client, 'platform_operator', input);
}

/**
 * ADR-007 Amendment 4 OD-RUNTIME-2: the principal's current release-owner
 * grants (role platform_release_owner, PLATFORM scope), with the same window,
 * status, revocation and profile-liveness rules as the operator read. A
 * release-owner row is never read as operator authority, nor the reverse.
 *
 * Ruling R2 (CTO-RELEASE-CONTROL-RUNTIME-002): ownership cannot be revived by
 * accident. A release-owner grant counts only while a platform-operator grant
 * of the same principal that was ALREADY in effect when the release-owner
 * grant took effect is still live (`effective_from` not later than the
 * owner grant's). Revoking that operator grant therefore ends the ownership
 * for good: reissuing the person's operator grant creates a newer row that
 * never anchors the older ownership; only a release owner can grant it anew.
 * A revoked release-owner row stays revoked (append-only revocation fact).
 */
export async function liveReleaseOwnerGrantRead(
  client: RoleGrantClient,
  input: { principalId: string; now: Date },
): Promise<{ rows: RoleGrantRow[]; complete: boolean }> {
  const owner = await livePlatformGrantReadFor(
    client,
    'platform_release_owner',
    input,
  );
  if (owner.rows.length === 0) return owner;
  // INV-AUTHZ-355: ownership is platform authority, anchored on it.
  const operator = await platformOperatorAuthorityRead(client, input);
  return {
    rows: owner.rows.filter((grant) =>
      operator.rows.some(
        (anchor) =>
          anchor.effective_from.getTime() <= grant.effective_from.getTime(),
      ),
    ),
    complete: owner.complete && operator.complete,
  };
}

async function livePlatformGrantReadFor(
  client: RoleGrantClient,
  role: 'platform_operator' | 'platform_release_owner',
  input: { principalId: string; now: Date },
): Promise<{ rows: RoleGrantRow[]; complete: boolean }> {
  if (!input.principalId) return { rows: [], complete: true };
  const read = await readLiveGrantPages({
    cap: LIVE_ROLE_GRANT_MAX,
    readPage: async (after) =>
      (await client.access_grants.findMany({
        where: {
          tenant_id: null,
          organization_id: null,
          scope_kind: 'PLATFORM',
          role,
          principal_id: input.principalId,
          ...currentWindow(input.now),
          ...afterId(after),
        },
        select: ROW_SELECT,
        orderBy: { id: 'asc' },
        take: LIVE_ROLE_GRANT_MAX,
      })) as RoleGrantRow[],
    keepLive: async (page) =>
      withLiveOperatorProfiles(
        client,
        await withoutRevoked(client, page, null),
      ),
  });
  return read;
}

/** Every current PLATFORM operator grant (any principal), revocations and profile liveness honoured. */
export async function liveOperatorGrants(
  client: RoleGrantClient,
  now: Date,
): Promise<RoleGrantRow[]> {
  const { rows } = await liveOperatorGrantRead(client, now);
  if (rows.length === 0) return rows;
  // INV-AUTHZ-355: an inert, school-bound holder is not another operator.
  const ids = [...new Set(rows.map((r) => r.principal_id))];
  const profiles = await client.profiles.findMany({
    where: { id: { in: ids }, tenant_id: null },
    select: { id: true },
    take: ids.length,
  });
  const tenantless = new Set(profiles.map((p) => p.id));
  return rows.filter((r) => tenantless.has(r.principal_id));
}

/**
 * The same read with its completeness: `complete` is false when the row cap
 * was reached (revocations and profile liveness are filtered after the cap),
 * so an empty answer is not "no live platform operator exists".
 */
export async function liveOperatorGrantRead(
  client: RoleGrantClient,
  now: Date,
): Promise<{ rows: RoleGrantRow[]; complete: boolean }> {
  return readLiveGrantPages({
    cap: LIVE_ROLE_GRANT_MAX,
    readPage: async (after) =>
      (await client.access_grants.findMany({
        where: {
          tenant_id: null,
          organization_id: null,
          scope_kind: 'PLATFORM',
          role: 'platform_operator',
          ...currentWindow(now),
          ...afterId(after),
        },
        select: ROW_SELECT,
        orderBy: { id: 'asc' },
        take: LIVE_ROLE_GRANT_MAX,
      })) as RoleGrantRow[],
    keepLive: async (page) =>
      withLiveOperatorProfiles(
        client,
        await withoutRevoked(client, page, null),
      ),
  });
}

/**
 * MFA policy input (OWNER-IDENTITY-001: TOTP for platform-operator and
 * school-administrator principals). True when the principal holds a CURRENT
 * platform-operator grant, or a CURRENT school-administrator grant at any
 * leaf school of exactly this tenant. Read from the grant store only; a
 * legacy user_roles label never answers it.
 */
export async function principalHoldsMfaRequiredRole(
  client: RoleGrantClient,
  tenantId: string | null,
  principalId: string,
  now: Date = new Date(),
): Promise<boolean> {
  if (!principalId) return false;
  const platform = await livePlatformRoleGrantRead(client, {
    principalId,
    now,
  });
  // An incomplete read cannot prove "holds no platform grant": MFA is required.
  if (platform.rows.length > 0 || !platform.complete) return true;
  if (!tenantId) return false;
  const read = await readLiveGrantPages({
    cap: LIVE_ROLE_GRANT_MAX,
    readPage: async (after) =>
      (await client.access_grants.findMany({
        where: {
          tenant_id: tenantId,
          scope_kind: 'SCHOOL',
          role: 'school_administrator',
          principal_id: principalId,
          ...currentWindow(now),
          ...afterId(after),
        },
        select: ROW_SELECT,
        orderBy: { id: 'asc' },
        take: LIVE_ROLE_GRANT_MAX,
      })) as RoleGrantRow[],
    keepLive: (page) => withoutRevoked(client, page, tenantId),
  });
  // A read that could not be completed cannot prove "no current
  // administrator grant": the MFA requirement fails closed.
  return read.rows.length > 0 || !read.complete;
}

export interface SchoolScope {
  tenantId: string;
  organizationId: string;
}

@Injectable()
export class RoleGrantResolver {
  constructor(private readonly prisma: PrismaService) {}

  /** P holds C at tenant T, leaf school S, at `now`. */
  async holdsInSchool(
    principalId: string,
    capability: string,
    scope: SchoolScope,
    now: Date = new Date(),
    client: RoleGrantClient = this.prisma,
  ): Promise<boolean> {
    const roles = rolesHolding(capability).filter(
      (r) => r !== 'platform_operator',
    );
    if (!principalId || roles.length === 0) return false;
    const rows = await liveSchoolRoleGrants(client, {
      ...scope,
      roles,
      principalId,
      now,
    });
    return rows.length > 0;
  }

  /** P holds platform-operator capability C at `now` (no tenant content). */
  async holdsOnPlatform(
    principalId: string,
    capability: string,
    now: Date = new Date(),
    client: RoleGrantClient = this.prisma,
  ): Promise<boolean> {
    if (!rolesHolding(capability).includes('platform_operator')) return false;
    return holdsLivePlatformOperator(client, principalId, now);
  }
}
