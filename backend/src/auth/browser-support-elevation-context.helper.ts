import { ForbiddenException, UnauthorizedException } from '@nestjs/common';
import type { Request } from 'express';
import type { PrismaService } from '../prisma/prisma.service';
import type { BffPrincipal } from './bff-web-session.response';
import {
  resolveEffectiveImpersonation,
  shouldApplyImpersonation,
} from './impersonation-context.helper';
import {
  buildRequestAuthorizationSnapshot,
  carrySnapshot,
  principalLivenessFailure,
} from './request-authorization-snapshot.helper';
import { assertSnapshotTenantActive } from './tenant-active.guard';
import type { BrowserElevationRow } from './browser-support-elevation.service';

/** Elevation management and auth ceremonies ALWAYS execute as the original actor. */
function managementRequest(request: Request): boolean {
  const path = (request.originalUrl ?? request.url).split('?')[0];
  return (
    !shouldApplyImpersonation(request) ||
    /\/auth\/web-session(?:\/|$)/.test(path)
  );
}

export async function applyBrowserSupportElevation(
  db: PrismaService,
  principal: BffPrincipal,
  sessionId: string,
  request?: Request,
): Promise<BffPrincipal> {
  if (!request) return principal; // Login/refresh lifecycle is never a target identity.
  // A page-supplied credential is NEVER accepted on the cookie channel, even on management routes.
  if (request.headers['x-impersonation-token'] !== undefined)
    throw new ForbiddenException(
      'Browser support credentials are not accepted',
    );
  const rows = await db.$queryRaw<BrowserElevationRow[]>`
    SELECT * FROM public.bff_read_support_elevation(${sessionId}::uuid,${principal.userId}::uuid)`;
  if (!rows[0] || managementRequest(request)) return principal;
  const context = await resolveEffectiveImpersonation(
    db,
    principal.userId,
    `impersonation_${rows[0].id}`,
    request,
    sessionId,
  );
  const snapshot = await buildRequestAuthorizationSnapshot(db, {
    subjectId: context.effectiveUserId,
    sessionId: null,
  });
  if (
    snapshot.principalTenantId !== context.tenantId ||
    principalLivenessFailure(snapshot)
  )
    throw new UnauthorizedException('Support target unavailable');
  const target = {
    ...principal,
    sub: context.effectiveUserId,
    userId: context.effectiveUserId,
    email: context.email ?? principal.email,
    tenant_id: context.tenantId,
    tenant_lifecycle: assertSnapshotTenantActive(snapshot)?.lifecycle,
    actorSub: principal.userId,
    impersonationSessionId: context.sessionId,
    mustChangePassword: snapshot.profile.mustChangePassword,
  };
  // Never carry the actor's roles/tenant snapshot as target authority (FR-014).
  carrySnapshot(target, snapshot);
  return target;
}
