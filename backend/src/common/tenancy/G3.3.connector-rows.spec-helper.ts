import { attachSnapshot } from '../../auth-ceremonies/authorization-snapshot.helper';
import {
  ADMIN,
  OPERATOR,
  SCHOOL_A,
  STAFF,
  TENANT_A,
  TENANT_B,
  grantStoreFake,
  seedGrant,
  seedOperator,
} from '../../auth/role-grants/role-grants.spec-helper';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { PlatformOperatorGrantGuard } from '../../platform/platform-operator-grant.guard';
import { routeContext } from '../testing/app-module-routes.spec-helper';
import {
  fromModule,
  outcome,
  requireGuard,
  type Prover,
} from './G3.3.row-kit.spec-helper';

export const proveWebhookOperator: Prover = async (route) => {
  requireGuard(route, SupabaseGuard);
  requireGuard(route, PlatformOperatorGrantGuard);
  const db = grantStoreFake();
  const guard = await fromModule(PlatformOperatorGrantGuard, db);
  const decide = (tenant_id: string | null = null, actorSub?: string) =>
    outcome(() =>
      guard.canActivate(
        routeContext(route, { user: { sub: OPERATOR, tenant_id, actorSub } }),
      ),
    );
  const absent = await decide();
  const grant = seedOperator(db, { effective_from: new Date(0) });
  const positive = await decide();
  const tenant = await decide(TENANT_A);
  const impersonated = await decide(null, ADMIN);
  db.platform_grant_revocations.rows.push({ grant_id: grant.id });
  return {
    actual: { absent, positive, tenant, impersonated, revoked: await decide() },
    expected: {
      absent: '403',
      positive: 'ADMIT',
      tenant: '403',
      impersonated: '403',
      revoked: '403',
    },
  };
};
