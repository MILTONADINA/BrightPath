import { verifyRequestBearer } from '../../auth/supabase-token-verification.helper';
import {
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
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
 * Fix: verify the bearer JWT here (through the one per-request verifier shared with
 * SupabaseStrategy and the other global guards — algorithm/key binding,
 * audience, issuer) and resolve the tenant from the
 * `profiles` row keyed by the verified `sub`. No bearer → undefined (the guard skips the
 * check and the real SupabaseGuard rejects unauthenticated callers). A bearer
 * that cannot be verified (bad token or JWKS outage) is refused with 401 — it
 * must never skip the paywall. The client can never choose the tenant whose subscription is checked.
 */
type BearerRequest = { headers?: unknown };

export async function resolveAuthenticatedTenantId(
  prisma: PrismaService,
  request: BearerRequest,
): Promise<string | undefined> {
  const principal = await resolveAuthenticatedPrincipal(request);
  if (principal.status === 'absent') return undefined;
  if (principal.status === 'unverifiable') throw unverifiable();
  try {
    const profile = await prisma.profiles.findUnique({
      where: { id: principal.userId },
      select: { tenant_id: true },
    });
    return profile?.tenant_id ?? undefined;
  } catch {
    throw new ServiceUnavailableException(
      'Unable to resolve subscription tenant',
    );
  }
}

export type AuthenticatedBearerPrincipal =
  | { status: 'absent' }
  | { status: 'unverifiable' }
  | { status: 'verified'; userId: string; sessionId: string | null };

export function unverifiable(): UnauthorizedException {
  return new UnauthorizedException('Invalid provider session');
}

/**
 * Identity claims for global guards, from the request's single memoized
 * verification. `absent` (no Bearer) is distinct from `unverifiable` (Bearer
 * present but refused, including JWKS outages); policy guards must deny the
 * latter.
 */
export async function resolveAuthenticatedPrincipal(
  request: BearerRequest,
): Promise<AuthenticatedBearerPrincipal> {
  const outcome = await verifyRequestBearer(request);
  if (outcome.status !== 'verified') return { status: outcome.status };
  const payload = outcome.payload;
  const userId: unknown = payload.sub;
  if (payload.role !== 'authenticated' || typeof userId !== 'string' || !userId)
    return { status: 'unverifiable' };
  const rawSessionId: unknown = payload.session_id;
  return {
    status: 'verified',
    userId,
    sessionId:
      typeof rawSessionId === 'string' && rawSessionId.length > 0
        ? rawSessionId
        : null,
  };
}

/** Throttle tracker input: verified `sub` or undefined (never throws). */
export async function resolveAuthenticatedUserId(
  request: BearerRequest,
): Promise<string | undefined> {
  const principal = await resolveAuthenticatedPrincipal(request);
  return principal.status === 'verified' ? principal.userId : undefined;
}
