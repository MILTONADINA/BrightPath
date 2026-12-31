/** INV-TENANCY-099: the two reads of the platform performance screen (J056). */
import { liveOperatorReads } from '../../auth/live-operator.spec-helper';
import { verifyOperatorRoster } from '../../auth/role-grants/authority-operator-roster.helper';
import {
  memoryRosterMark,
  rosterFixture,
} from '../../auth/role-grants/authority-source.spec-helper';
import { AuthoritySourceResolver } from '../../auth/role-grants/authority-source.resolver';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { PlatformPerformanceDutyGuard } from '../../platform-performance/platform-performance-duty.guard';
import {
  ADMIN_A,
  PRINCIPAL_A1,
  TENANT_A,
} from '../../tenancy-lifecycle/testing/two-tenant.fixture';
import { routeContext } from '../testing/app-module-routes.spec-helper';
import {
  outcome,
  requireGuard,
  SESSION_ID,
  sessionRequest,
  type Extra,
  type Prover,
} from './G3.3.row-kit.spec-helper';

const OPERATOR: Extra = {
  user: { sub: PRINCIPAL_A1, tenant_id: null, sessionId: SESSION_ID },
};
const SCHOOL_ACCOUNT: Extra = {
  user: { sub: ADMIN_A, tenant_id: TENANT_A, sessionId: SESSION_ID },
};

/** The live operator's store reads, with the profile lookup the duty makes. */
function operatorStore() {
  const reads = liveOperatorReads(PRINCIPAL_A1);
  return {
    ...reads,
    profiles: {
      ...reads.profiles,
      findFirst: ({ where }: { where: { id: string } }) =>
        Promise.resolve(where.id === PRINCIPAL_A1 ? { id: where.id } : null),
    },
  };
}

/**
 * The platform performance duty (feature 55 AC-J056-3): a signed roster entry
 * naming it plus the live platform operator grant, read by the real guard.
 */
export const proveOperatorDutyRead: Prover = async (route) => {
  requireGuard(route, SupabaseGuard);
  requireGuard(route, PlatformPerformanceDutyGuard);
  const DUTY = 'ops.platform_performance.read';
  const now = Date.now();
  const rostered = async (capability: string) => {
    const roster = rosterFixture({
      issuedAt: new Date(now - 60_000),
      expiresAt: new Date(now + 3_600_000),
      rawEntries: [
        {
          person_id: PRINCIPAL_A1,
          capabilities: [capability],
          effective_from: new Date(now - 60_000).toISOString(),
          expires_at: new Date(now + 3_600_000).toISOString(),
          revoked: false,
        },
      ],
    }).current();
    const marks = memoryRosterMark();
    const verified = verifyOperatorRoster(roster, new Date());
    if (!verified) throw new Error('the fixture roster must verify');
    await marks.raise(verified, {} as never);
    return new PlatformPerformanceDutyGuard(
      new AuthoritySourceResolver(
        operatorStore() as never,
        undefined,
        undefined,
        undefined,
        { current: () => Promise.resolve(roster) },
        marks,
      ),
    );
  };
  const decide = async (capability: string, extra: Extra) => {
    const guard = await rostered(capability);
    return outcome(() =>
      guard.canActivate(routeContext(route, sessionRequest(route, extra))),
    );
  };
  return {
    actual: {
      positive: await decide(DUTY, OPERATOR),
      otherDuty: await decide('profile.claims.check', OPERATOR),
      schoolAccount: await decide(DUTY, SCHOOL_ACCOUNT),
    },
    expected: { positive: 'ADMIT', otherDuty: '403', schoolAccount: '403' },
  };
};
