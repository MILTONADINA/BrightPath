import { ForbiddenException } from '@nestjs/common';
import type { Request } from 'express';
import type { PrismaService } from '../prisma/prisma.service';
import type { BffPrincipal } from './bff-web-session.response';
import { shouldApplyImpersonation } from './impersonation-context.helper';
import { supportAccessRefused } from './support-access-refusal.helper';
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
  // INV-AUTHZ-351: a live support elevation is never applied in this release.
  throw supportAccessRefused();
}
