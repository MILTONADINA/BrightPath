import type { CanActivate, ExecutionContext } from '@nestjs/common';
import type { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import {
  sessionGuard,
  type PolicyPerson,
} from '../learner-membership/testing/progression-policy-world';

/**
 * The session guard plus the provider's elevation rows: the read made inside
 * the writing transaction (STRUCT-SUBJ-010) is answered from `proven`, so a
 * test can end a proof while the write waits for its lock.
 */
export function elevationReads(
  prisma: object,
  people: ReadonlyMap<string, PolicyPerson>,
) {
  const proven = new Set<string>();
  const base = sessionGuard(people, Date.now() + 60_000);
  const guard: CanActivate = {
    canActivate(context: ExecutionContext) {
      if (!base.canActivate(context)) return false;
      const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
      const who = people.get(String(request.headers?.['x-test-person']));
      const until = who?.proofUntil === undefined ? Infinity : who.proofUntil;
      const sessionId = `${who?.id}:${who?.session ?? 'session-1'}`;
      Object.assign(request.user as object, { sessionId });
      if (until !== null && until > Date.now()) proven.add(sessionId);
      return true;
    },
  };
  const fake = prisma as { $queryRaw: (q?: unknown) => Promise<unknown> };
  const inner = fake.$queryRaw.bind(fake);
  fake.$queryRaw = (query?: unknown) => {
    const sql = query as { strings?: string[]; values?: unknown[] };
    if (!sql?.strings?.join('').includes('auth_mfa_elevations'))
      return inner(query);
    return Promise.resolve(
      proven.has(String(sql.values?.[1]))
        ? [{ factor_id: 'f', elevated_at: new Date(), principal_epoch: 1 }]
        : [],
    );
  };
  return { guard, proven };
}
