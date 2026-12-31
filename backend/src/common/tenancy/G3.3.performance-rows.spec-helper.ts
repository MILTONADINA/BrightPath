/** INV-TENANCY-099: the two reads of the platform performance screen (J056). */
import { liveOperatorReads } from '../../auth/live-operator.spec-helper';
import { table } from '../../auth/role-grants/role-grants.spec-helper';
import { RolesGuard } from '../../auth/roles.guard';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { PlatformOperatorGrantGuard } from '../../platform/platform-operator-grant.guard';
import {
  ADMIN_A,
  PRINCIPAL_A1,
  TENANT_A,
} from '../../tenancy-lifecycle/testing/two-tenant.fixture';
import { routeContext } from '../testing/app-module-routes.spec-helper';
import {
  fromModule,
  liveSnapshotPrisma,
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

/** A live user_roles world for the real RolesGuard: platform or tenant row. */
function labelWorld(tenantId: string | null) {
  const rows: Record<string, unknown>[] = [];
  const prisma = liveSnapshotPrisma(TENANT_A, {
    user_roles: table(rows, []),
    profiles: {
      findUnique: () =>
        Promise.resolve({
          tenant_id: tenantId,
          organization_id: null,
          status: 'active',
          updated_at: null,
          must_change_password: false,
        }),
    },
    organizations: {
      findFirst: () => Promise.resolve(null),
      findMany: () => Promise.resolve([]),
    },
    schools: table([], []),
    ...(tenantId === null ? liveOperatorReads(PRINCIPAL_A1) : {}),
  });
  rows.push({
    user_id: PRINCIPAL_A1,
    tenant_id: tenantId,
    role: tenantId === null ? 'platform_admin' : 'admin',
    organization_id: null,
  });
  return { rows, prisma };
}

/** The live platform operator grant alone (INV-AUTHZ-044). */
export const proveOperatorGrantRead: Prover = async (route) => {
  requireGuard(route, SupabaseGuard);
  requireGuard(route, PlatformOperatorGrantGuard);
  const world = () => {
    const reads = liveOperatorReads(PRINCIPAL_A1);
    return fromModule(PlatformOperatorGrantGuard, reads);
  };
  const guard = await world();
  const decide = (extra: Extra) =>
    outcome(() =>
      guard.canActivate(routeContext(route, sessionRequest(route, extra))),
    );
  return {
    actual: {
      positive: await decide(OPERATOR),
      schoolAccount: await decide(SCHOOL_ACCOUNT),
    },
    expected: { positive: 'ADMIT', schoolAccount: '403' },
  };
};

/**
 * RolesGuard(PLATFORM_ADMIN): the database size read of the same screen. The
 * label gate has no support-session refusal of its own; none is pinned here.
 */
export const proveOperatorLabelRead: Prover = async (route) => {
  requireGuard(route, RolesGuard);
  const platform = labelWorld(null);
  const school = labelWorld(TENANT_A);
  const decide = async (world: ReturnType<typeof labelWorld>, extra: Extra) => {
    const roles = await fromModule(RolesGuard, world.prisma);
    return outcome(() =>
      roles.canActivate(routeContext(route, sessionRequest(route, extra))),
    );
  };
  const actual: Record<string, string> = {
    positive: await decide(platform, OPERATOR),
    tenantAdministrator: await decide(school, SCHOOL_ACCOUNT),
  };
  platform.rows.splice(0, platform.rows.length);
  actual.roleRevoked = await decide(platform, OPERATOR);
  return {
    actual,
    expected: {
      positive: 'ADMIT',
      tenantAdministrator: '403',
      roleRevoked: '403',
    },
  };
};
