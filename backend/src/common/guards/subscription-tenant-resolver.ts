import { verifySupabaseToken } from '../../auth/supabase-token-verification.helper';
import { ServiceUnavailableException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';

/**
 * R15-03: resolve the tenant for the SubscriptionGuard paywall decision STRICTLY
 * from the authenticated principal — never from a client-controlled source.
 *
 * SubscriptionGuard is a GLOBAL APP_GUARD, so it runs BEFORE the controller-
 * scoped SupabaseGuard/RolesGuard. That means `request.user` (set by Passport)
 * and `request.tenantId` (set by RolesGuard) are still undefined at guard time.
 * The previous resolver fell through to `X-Tenant-ID` header / `?tenant_id` /
 * body — all client-controlled — so a tenant with an expired/cancelled/
 * suspended subscription could defeat the 402 paywall by presenting ANY active
 * tenant's id. That is a fail-open revenue-enforcement hole.
 *
 * Fix: verify the bearer JWT here (mirroring SupabaseStrategy / EventsGateway —
 * shared algorithm/key binding + audience + issuer) and resolve the tenant from the
 * `profiles` row keyed by the verified `sub`. No bearer token / invalid token /
 * no profile → undefined, which makes the guard skip the check and let the
 * request proceed to the real SupabaseGuard, which rejects unauthenticated
 * callers. The client can never choose the tenant whose subscription is checked.
 */
export async function resolveAuthenticatedTenantId(
  prisma: PrismaService,
  authorizationHeader: string | undefined,
): Promise<string | undefined> {
  if (typeof authorizationHeader !== 'string') return undefined;
  const match = /^Bearer\s+(.+)$/i.exec(authorizationHeader.trim());
  const token = match?.[1];
  if (!token) return undefined;

  let payload: Record<string, unknown>;
  try {
    payload = await verifySupabaseToken(token);
  } catch {
    return undefined;
  }

  if (payload.role !== 'authenticated') return undefined;
  const userId = payload.sub;
  if (typeof userId !== 'string' || !userId) return undefined;

  try {
    const profile = await prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    return profile?.tenant_id ?? undefined;
  } catch {
    throw new ServiceUnavailableException(
      'Unable to resolve subscription tenant',
    );
  }
}

export interface AuthenticatedBearerPrincipal {
  userId: string;
  sessionId: string | null;
}

/** Verify a bearer and return the identity claims used by global guards. */
export async function resolveAuthenticatedPrincipal(
  authorizationHeader: string | undefined,
): Promise<AuthenticatedBearerPrincipal | undefined> {
  if (typeof authorizationHeader !== 'string') return undefined;
  const match = /^Bearer\s+(.+)$/i.exec(authorizationHeader.trim());
  const token = match?.[1];
  if (!token) return undefined;

  let payload: Record<string, unknown>;
  try {
    payload = await verifySupabaseToken(token);
  } catch {
    return undefined;
  }

  if (payload.role !== 'authenticated') return undefined;
  const userId = payload.sub;
  if (typeof userId !== 'string' || !userId) return undefined;
  const rawSessionId = payload.session_id;
  return {
    userId,
    sessionId:
      typeof rawSessionId === 'string' && rawSessionId.length > 0
        ? rawSessionId
        : null,
  };
}

/**
 * Resolve the authenticated user id (JWT `sub`) STRICTLY from a verified bearer
 * token. Used by the throttle tracker so shared-NAT users are metered per-user.
 */
export async function resolveAuthenticatedUserId(
  authorizationHeader: string | undefined,
): Promise<string | undefined> {
  return (await resolveAuthenticatedPrincipal(authorizationHeader))?.userId;
}
