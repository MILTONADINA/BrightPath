import { UnauthorizedException } from '@nestjs/common';
import type { Request } from 'express';
import type { PrismaService } from '../prisma/prisma.service';
import { assertSupportElevationNotExpired } from './security-principal-threat.helper';
import { APP_ROLES, normalizeRole } from './app-roles';
import { UNAVAILABLE_TARGET_STATUSES } from './impersonation-authority.helper';
import { withoutUnprovenPlatformLabels } from './platform-operator-authority.helper';
import type { RoleGrantClient } from './role-grants/role-grant.resolver';

const TOKEN_PATTERN =
  /^impersonation_([0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12})$/i;

const INACTIVE_SESSION_MESSAGE =
  'Impersonation session is inactive or its target is unavailable';

export interface EffectiveImpersonationContext {
  actorUserId: string;
  effectiveUserId: string;
  tenantId: string;
  sessionId: string;
  email?: string;
}

interface ActorGrantRow {
  role: string;
  tenant_id: string | null;
  organization_id: string | null;
}

function firstHeader(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

export function impersonationTokenFromRequest(
  request: Request | undefined,
): string | undefined {
  if (!request) return undefined;
  return firstHeader(request.headers?.['x-impersonation-token'])?.trim();
}

/** Management routes must continue executing as the original support actor. */
export function shouldApplyImpersonation(
  request: Request | undefined,
): boolean {
  const path = request?.originalUrl ?? request?.url ?? '';
  return !path.includes('/auth/impersonation/');
}

/**
 * INV-SEC-059: the impersonating actor must still hold, on THIS request, an
 * impersonation-authorizing role that covers the target. This mirrors the start
 * authority in resolveImpersonationAuthority: a tenant admin/owner row for the
 * session's tenant (school-scoped rows must cover the target school), or a
 * tenant-less, organization-less platform_admin row. A session outlives neither
 * the admin's demotion nor a reassignment away from the target's school.
 */
async function assertActorStillAuthorized(
  prisma: Pick<PrismaService, '$queryRaw'> & RoleGrantClient,
  actorUserId: string,
  tenantId: string,
  targetOrganization: string | null,
): Promise<void> {
  const stored = await prisma.$queryRaw<ActorGrantRow[]>`
    SELECT role, tenant_id, organization_id FROM user_roles
    WHERE user_id = ${actorUserId}::uuid
      AND (tenant_id = ${tenantId}::uuid OR tenant_id IS NULL)
  `;
  // INV-AUTHZ-350: a platform label counts only while its grant is live.
  const grants = await withoutUnprovenPlatformLabels(
    prisma,
    actorUserId,
    stored,
  );
  const authorized = grants.some((grant) => {
    const role = normalizeRole(grant.role);
    const covers =
      grant.organization_id == null ||
      grant.organization_id === targetOrganization;
    const adminLike = role === APP_ROLES.ADMIN || role === APP_ROLES.OWNER;
    if (grant.tenant_id === tenantId) return adminLike && covers;
    // Same rows the start path accepts: a NULL-tenant admin/owner row (tenant path)
    // or a tenant-less, organization-less platform_admin row (global path).
    return (
      grant.tenant_id == null &&
      ((adminLike && covers) ||
        (role === APP_ROLES.PLATFORM_ADMIN && grant.organization_id == null))
    );
  });
  if (!authorized) {
    throw new UnauthorizedException(INACTIVE_SESSION_MESSAGE);
  }
}

/** Resolve the opaque server-stored credential and audit every effective call. */
export async function resolveEffectiveImpersonation(
  prisma: Pick<PrismaService, '$queryRaw' | '$executeRaw'> & RoleGrantClient,
  actorUserId: string,
  token: string,
  request?: Request,
  webSessionId?: string,
): Promise<EffectiveImpersonationContext> {
  const sessionId = TOKEN_PATTERN.exec(token)?.[1];
  if (!sessionId)
    throw new UnauthorizedException('Invalid impersonation token');
  const rows = await prisma.$queryRaw<
    Array<{
      target_user_id: string;
      tenant_id: string;
      email: string | null;
      status: string | null;
      target_organization_id: string | null;
      started_at: Date | null;
      expires_at: Date | null;
    }>
  >`
    SELECT il.target_user_id, il.tenant_id, target.email, target.status,
           COALESCE(target.organization_id, target.school_id) AS target_organization_id,
           il.started_at, il.expires_at
    FROM impersonation_logs il
    JOIN profiles target
      ON target.id = il.target_user_id
     AND target.tenant_id = il.tenant_id
    WHERE il.id = ${sessionId}::uuid
      AND il.admin_id = ${actorUserId}::uuid
      AND il.ended_at IS NULL
      AND ((${webSessionId ?? null}::uuid IS NULL AND NOT il.web_only)
        OR (il.web_only AND il.web_session_id = ${webSessionId ?? null}::uuid))
    LIMIT 1
  `;
  const row = rows[0];
  if (!row || UNAVAILABLE_TARGET_STATUSES.includes(row.status ?? '')) {
    throw new UnauthorizedException(INACTIVE_SESSION_MESSAGE);
  }
  // Feature 82 FR-011: expired or NULL expiry -> 403 SUPPORT_ELEVATION_EXPIRED
  // (a NULL expiry is never non-expiring), evaluated on server time.
  assertSupportElevationNotExpired(row, new Date());
  await assertActorStillAuthorized(
    prisma,
    actorUserId,
    row.tenant_id,
    row.target_organization_id,
  );
  await prisma.$executeRaw`
    INSERT INTO audit_logs
      (user_id, action, resource_type, resource_id, changes, status, tenant_id, created_at)
    VALUES (
      ${actorUserId}::uuid,
      'impersonation.request',
      'impersonation',
      ${sessionId}::uuid,
      ${JSON.stringify({
        targetUserId: row.target_user_id,
        method: request?.method ?? null,
        path: request?.originalUrl ?? request?.url ?? null,
      })}::jsonb,
      'success',
      ${row.tenant_id}::uuid,
      NOW()
    )
  `;
  return {
    actorUserId,
    effectiveUserId: row.target_user_id,
    tenantId: row.tenant_id,
    sessionId,
    email: row.email ?? undefined,
  };
}
