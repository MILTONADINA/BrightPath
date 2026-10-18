import { UnauthorizedException } from '@nestjs/common';

interface CallerClaims {
  readonly user?: {
    readonly sub?: string | null;
    readonly tenant_id?: string | null;
  } | null;
}

/**
 * Fail closed with 401 when the verified caller identity is incomplete. A
 * missing `sub` or `tenant_id` must never be coerced to '' and forwarded to a
 * service: Prisma runs as service_role, so an empty predicate is not a scope.
 */
export function requireCallerUserId(req: CallerClaims): string {
  const userId = req.user?.sub;
  if (!userId) {
    throw new UnauthorizedException('Authenticated user required');
  }
  return userId;
}

export function requireCallerIdentity(req: CallerClaims): {
  userId: string;
  tenantId: string;
} {
  const userId = requireCallerUserId(req);
  const tenantId = req.user?.tenant_id;
  if (!tenantId) {
    throw new UnauthorizedException('Tenant context required');
  }
  return { userId, tenantId };
}
