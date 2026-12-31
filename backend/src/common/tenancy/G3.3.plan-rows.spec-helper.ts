/**
 * INV-TENANCY-099: rows of the platform plan and billing period routes
 * (feature 93 PLC-1). The authority is a live platform-operator grant alone.
 */
import {
  ADMIN,
  grantPrisma,
  grantStoreFake,
  OPERATOR,
  seedOperator,
  STAFF,
} from '../../auth/role-grants/role-grants.spec-helper';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { PlatformOperatorGrantGuard } from '../../platform/platform-operator-grant.guard';
import { routeContext } from '../testing/app-module-routes.spec-helper';
import {
  fromModule,
  outcome,
  requireGuard,
  sessionRequest,
  type Prover,
} from './G3.3.row-kit.spec-helper';

export const provePlanOperator: Prover = async (route) => {
  requireGuard(route, SupabaseGuard);
  requireGuard(route, PlatformOperatorGrantGuard);
  const db = grantStoreFake();
  const grant = seedOperator(db);
  // A school account holding a PLATFORM grant is still refused (INV-AUTHZ-355).
  seedOperator(db, { principal_id: ADMIN });
  const guard = await fromModule(PlatformOperatorGrantGuard, grantPrisma(db));
  const ask = (sub: string) =>
    outcome(() =>
      guard.canActivate(
        routeContext(
          route,
          sessionRequest(route, { user: { sub, tenant_id: null } }),
        ),
      ),
    );
  const actual: Record<string, string> = {
    liveGrant: await ask(OPERATOR),
    noGrant: await ask(STAFF),
    schoolAccount: await ask(ADMIN),
  };
  db.platform_grant_revocations.rows.push({ grant_id: grant.id });
  actual.afterRevocation = await ask(OPERATOR);
  return {
    actual,
    expected: {
      liveGrant: 'ADMIT',
      noGrant: '403',
      schoolAccount: '403',
      afterRevocation: '403',
    },
  };
};
