import { UnauthorizedException } from '@nestjs/common';
import type { Request } from 'express';
import type { PrismaService } from '../prisma/prisma.service';

const TOKEN_PATTERN =
  /^impersonation_([0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12})$/i;

export interface EffectiveImpersonationContext {
  actorUserId: string;
  effectiveUserId: string;
  tenantId: string;
  sessionId: string;
  email?: string;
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

/** Resolve the opaque server-stored credential and audit every effective call. */
export async function resolveEffectiveImpersonation(
  prisma: Pick<PrismaService, '$queryRaw' | '$executeRaw'>,
  actorUserId: string,
  token: string,
  request?: Request,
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
    }>
  >`
    SELECT il.target_user_id, il.tenant_id, target.email, target.status
    FROM impersonation_logs il
    JOIN profiles target
      ON target.id = il.target_user_id
     AND target.tenant_id = il.tenant_id
    WHERE il.id = ${sessionId}::uuid
      AND il.admin_id = ${actorUserId}::uuid
      AND il.ended_at IS NULL
      AND (il.expires_at IS NULL OR il.expires_at > NOW())
    LIMIT 1
  `;
  const row = rows[0];
  if (
    !row ||
    ['suspended', 'archived', 'disabled'].includes(row.status ?? '')
  ) {
    throw new UnauthorizedException(
      'Impersonation session is inactive or its target is unavailable',
    );
  }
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
