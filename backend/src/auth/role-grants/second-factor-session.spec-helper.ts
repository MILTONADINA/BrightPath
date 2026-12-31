/**
 * Test world helper: the signed-in session carries a proven second factor, read
 * the way the real guard chain reads it (one raw assurance query). Every other
 * raw query goes to `other`.
 */
import type { GrantWorld, Row } from './named-grant-route.spec-helper';

export const PROVEN_SESSION: Row = { sessionId: 'session-1' };

type Sql = { sql?: string; values?: unknown[] };

export function proveSecondFactor(
  world: GrantWorld,
  other: (query: Sql) => Row[] = () => [],
): void {
  world.db.$queryRaw = (query: Sql) =>
    Promise.resolve(
      query.sql?.includes('auth.mfa_factors')
        ? [
            {
              factor_id: 'factor-1',
              elevated_at: new Date(),
              principal_epoch: 0,
              has_verified_factor: true,
            },
          ]
        : other(query),
    );
}
