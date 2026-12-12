/**
 * SEC-073 (round 1b AE-02) / INV-SEC-124: the principal-wide request ceiling
 * refuses with the ordinary 429 envelope, and the refusal also leaves ONE
 * server-authoritative, tenant-scoped `security_audit_events` row per window.
 * The row names the principal only through its own `user_id` column (an
 * operator-readable record in the product's store), never through the
 * response, a log line or the metadata, which carries only the budget numbers.
 */
import { createHash } from 'node:crypto';
import { ThrottlerException, type ThrottlerStorage } from '@nestjs/throttler';
import type { PrismaService } from '../../prisma/prisma.service';
import { requestAuthorizationSnapshot } from '../../auth/request-authorization-snapshot.helper';

export const PRINCIPAL_BUDGET_EVENT_TYPE = 'principal_budget_exceeded';
export const PRINCIPAL_BUDGET_THROTTLER = 'principal-budget-signal';

/** The 429 raised by the principal-wide bucket (same status, code and body). */
export class PrincipalBudgetException extends ThrottlerException {}

/** Verified principal of a refused request; kept off the exception and body. */
const REFUSED_PRINCIPALS = new WeakMap<object, string>();

export function markPrincipalBudgetRefusal(req: object, sub: string): void {
  REFUSED_PRINCIPALS.set(req, sub);
}

type SignalRequest = {
  user?: {
    sub?: unknown;
    tenant_id?: unknown;
    actorSub?: unknown;
    impersonationSessionId?: unknown;
  } | null;
};

export async function recordPrincipalBudgetRefusal(
  deps: { storage: ThrottlerStorage; prisma: PrismaService },
  req: SignalRequest,
  budget: { limit: number; ttl: number },
): Promise<void> {
  const sub = REFUSED_PRINCIPALS.get(req);
  if (sub === undefined) return;
  const key = createHash('sha256')
    .update(`${PRINCIPAL_BUDGET_THROTTLER}-${sub}`)
    .digest('hex');
  // One event per window: the first refusal writes, the rest only count.
  const fired = await deps.storage.increment(
    key,
    budget.ttl,
    1,
    budget.ttl,
    PRINCIPAL_BUDGET_THROTTLER,
  );
  if (fired.totalHits !== 1) return;
  // The tenant is server-derived: the strategy's req.user, or else THE
  // request's authorization snapshot (the one principal-resolution boundary
  // every guard shares, INV-TENANCY-001), never a lookup of our own. The
  // snapshot must belong to the refused principal.
  // req.user.tenant_id is the tenant of req.user.sub, so it is the refused
  // principal's tenant only when that principal acts as itself. A support
  // impersonation session is metered on its REAL actor (actorSub) while
  // req.user.tenant_id is the TARGET's tenant: never record the actor there.
  const user = req.user;
  const actsAsItself =
    !!user &&
    user.sub === sub &&
    !user.actorSub &&
    !user.impersonationSessionId;
  const claimed = actsAsItself ? user.tenant_id : undefined;
  let tenantId: string | null | undefined =
    typeof claimed === 'string' && claimed.length > 0 ? claimed : undefined;
  if (tenantId === undefined) {
    const snapshot = await requestAuthorizationSnapshot(deps.prisma, req);
    tenantId =
      snapshot && snapshot.subjectId === sub
        ? snapshot.principalTenantId
        : null;
  }
  if (!tenantId) return;
  await deps.prisma.security_audit_events.create({
    data: {
      tenant_id: tenantId,
      user_id: sub,
      event_type: PRINCIPAL_BUDGET_EVENT_TYPE,
      severity: 'medium',
      description: `One principal exhausted its all-routes request budget (${budget.limit} per ${budget.ttl / 1000} seconds).`,
      metadata: { limit: budget.limit, window_seconds: budget.ttl / 1000 },
      assertion_class: 'SERVER_AUTHORITATIVE',
    },
  });
}
