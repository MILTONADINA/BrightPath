import { createHash } from 'node:crypto';
import { Prisma } from '@prisma/client';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import { canonicalSchoolId, canonicalTenantId } from '../canonical-ids.helper';
import {
  conflictingRoles,
  type FirstSchoolRole,
  ROLE_GRANTORS,
  type SchoolRole,
} from './first-school-role.catalogue';
import {
  liveSchoolRoleGrantRead,
  liveSchoolRoleGrants,
  livePlatformRoleGrants,
  type RoleGrantClient,
  type RoleGrantRow,
} from './role-grant.resolver';
import type { RoleGrantViewDto } from './dto/role-grants.dto';

/**
 * Server-side rules shared by BP-GRANT-ISSUE-001, BP-GRANT-REVOKE-001 and
 * invitation acceptance (OWNER-GRANT-001). Every refusal happens before any
 * row is written.
 */

/** The caller as the grant rules see it: identity only, never a role label. */
export interface RoleGrantActor {
  tenantId: string;
  principalId: string;
  impersonated: boolean;
}

/** Client with the tables the grant write path touches. */
export type RoleGrantTx = RoleGrantClient &
  Pick<
    Prisma.TransactionClient,
    | 'access_grant_events'
    | 'access_duty_conflicts'
    | 'audit_logs'
    | 'organizations'
    | '$executeRaw'
  >;

export type RoleGrantGrantor = 'platform_operator' | 'school_administrator';

export function refuse(code: ErrorCode, message: string): never {
  throw new DomainException(code, message);
}

export function sha256(value: string): string {
  return createHash('sha256').update(value).digest('hex');
}

/** Canonical digest of the effect-defining request content (intent excluded). */
export function roleGrantDigest(
  kind: string,
  content: Record<string, unknown>,
): string {
  const keys = Object.keys(content).sort();
  return sha256(
    JSON.stringify([kind, keys.map((k) => [k, content[k] ?? null])]),
  );
}

/**
 * True when `actorId` may issue or revoke a grant of `role` at the school:
 * the platform operator through a live PLATFORM grant, a school administrator
 * through a live administrator grant at exactly this tenant and leaf school.
 */
export async function grantorAuthorized(
  client: RoleGrantClient,
  input: {
    actorId: string;
    role: FirstSchoolRole;
    tenantId: string;
    organizationId: string;
    sessionTenantId: string;
    now: Date;
  },
): Promise<RoleGrantGrantor | null> {
  for (const grantor of ROLE_GRANTORS[input.role]) {
    if (grantor === 'platform_operator') {
      const rows = await livePlatformRoleGrants(client, {
        principalId: input.actorId,
        now: input.now,
      });
      if (rows.length > 0) return 'platform_operator';
      continue;
    }
    // A school administrator acts only inside their own session tenant.
    if (input.tenantId !== input.sessionTenantId) continue;
    const rows = await liveSchoolRoleGrants(client, {
      tenantId: input.tenantId,
      organizationId: input.organizationId,
      roles: ['school_administrator'],
      principalId: input.actorId,
      now: input.now,
    });
    if (rows.length > 0) return 'school_administrator';
  }
  return null;
}

/** ADR-006: an active, unarchived leaf school of exactly this tenant. */
export async function assertLeafSchool(
  client: Pick<Prisma.TransactionClient, 'organizations'>,
  tenantId: string,
  organizationId: string,
): Promise<void> {
  const org = await client.organizations.findFirst({
    where: { id: organizationId, tenant_id: tenantId },
    select: { id: true, type: true, is_active: true, archived_at: true },
  });
  if (
    !org ||
    org.is_active === false ||
    org.archived_at ||
    org.type !== 'school'
  ) {
    refuse(ErrorCode.ACCESS_GRANT_NOT_FOUND, 'Not found');
  }
}

/** Serialises grant writes per school (duplicates, duty conflicts, last admin). */
export async function lockSchoolGrants(
  tx: Pick<Prisma.TransactionClient, '$executeRaw'>,
  tenantId: string,
  organizationId: string,
): Promise<void> {
  // One key for one school, whoever asks and however they spell it (FR-034).
  const key = `access-role-grants:${canonicalTenantId(tenantId)}:${canonicalSchoolId(organizationId)}`;
  await tx.$executeRaw(
    Prisma.sql`SELECT pg_advisory_xact_lock(hashtextextended(${key}, 0))`,
  );
}

/**
 * Refuses a grant the principal already holds (current or scheduled) and any
 * forbidden duty combination at the same school.
 */
export async function assertNoDuplicateOrDutyConflict(
  client: RoleGrantClient,
  input: {
    tenantId: string;
    organizationId: string;
    principalId: string;
    role: SchoolRole;
    now: Date;
  },
): Promise<void> {
  const { rows: held, complete } = await liveSchoolRoleGrantRead(client, {
    tenantId: input.tenantId,
    organizationId: input.organizationId,
    principalId: input.principalId,
    roles: [input.role, ...conflictingRoles(input.role)],
    now: input.now,
    includeScheduled: true,
  });
  // "No conflicting grant" is a set decision: a read that hit its row cap
  // (revocations are filtered after the cap) cannot prove it, so it refuses.
  if (!complete || held.some((g) => g.role !== input.role)) {
    refuse(
      ErrorCode.ACCESS_GRANT_DUTY_CONFLICT,
      'This combination of duties is not allowed',
    );
  }
  if (held.length > 0) {
    refuse(
      ErrorCode.ACCESS_GRANT_DUPLICATE,
      'An identical grant already exists',
    );
  }
}

export function isUniqueViolation(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === 'P2002'
  );
}

export function toRoleGrantView(
  row: RoleGrantRow,
  revokedAt: Date | null,
  replayed: boolean,
): RoleGrantViewDto {
  return {
    id: row.id,
    tenant_id: row.tenant_id,
    organization_id: row.organization_id,
    principal_id: row.principal_id,
    role: row.role as FirstSchoolRole,
    granted_by: row.granted_by,
    effective_from: row.effective_from.toISOString(),
    effective_to: row.effective_to ? row.effective_to.toISOString() : null,
    state: revokedAt ? 'REVOKED' : 'ACTIVE',
    revoked_at: revokedAt ? revokedAt.toISOString() : null,
    replayed,
  };
}

/**
 * OWNER-GRANT-001 / ADR-006: a school role is granted only to a principal that
 * already belongs to the same tenant. An unknown principal or one from another
 * tenant answers the same opaque not-found refusal as a wrong school.
 */
export async function assertGranteeInTenant(
  client: Pick<Prisma.TransactionClient, 'profiles'>,
  tenantId: string,
  principalId: string,
): Promise<void> {
  const member = await client.profiles.findFirst({
    where: { id: principalId, tenant_id: tenantId },
    select: { id: true },
  });
  if (!member) refuse(ErrorCode.ACCESS_GRANT_NOT_FOUND, 'Not found');
}
