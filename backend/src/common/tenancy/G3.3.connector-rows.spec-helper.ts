import { attachSnapshot } from '../../auth-ceremonies/authorization-snapshot.helper';
import {
  ADMIN,
  OPERATOR,
  SCHOOL_A,
  SCHOOL_A2,
  STAFF,
  TENANT_A,
  TENANT_B,
  grantStoreFake,
  seedGrant,
  seedOperator,
} from '../../auth/role-grants/role-grants.spec-helper';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { ProviderDecisionGuard } from '../../finance/provider-decisions.guard';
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

export const proveProviderDuty: Prover = async (route) => {
  requireGuard(route, SupabaseGuard);
  requireGuard(route, ProviderDecisionGuard);
  const db = grantStoreFake();
  const guard = await fromModule(ProviderDecisionGuard, db);
  const decide = (
    leafSchoolId = SCHOOL_A,
    tenantId = TENANT_A,
    actorSub?: string,
  ) => {
    const req = { user: { sub: STAFF, tenant_id: tenantId, actorSub } };
    const snapshot = {
      kind: 'request',
      subjectId: STAFF,
      tenantId,
      leafSchoolId,
      userActive: true,
      tenantActive: true,
      subscriptionActive: true,
      assurance: 'aal2' as const,
      revoked: false,
      capabilities: new Set<string>(),
      takenAt: new Date().toISOString(),
      mfa: { sessionProven: true },
    };
    attachSnapshot(req, snapshot);
    return outcome(() => guard.canActivate(routeContext(route, req)));
  };
  const base = {
    principal_id: STAFF,
    effective_from: new Date(0),
    purposes: [],
  };
  seedGrant(db, { ...base, role: 'teacher' });
  const absent = await decide();
  const duty = route.binding.endsWith('/publications') ? 'publish' : 'draft';
  const grant = seedGrant(db, {
    ...base,
    role: null,
    delegable: false,
    operations: [`finance.governance.provider.${duty}`],
  });
  const positive = await decide();
  const sibling = await decide(SCHOOL_A2);
  const foreign = await decide(SCHOOL_A, TENANT_B);
  const impersonated = await decide(SCHOOL_A, TENANT_A, ADMIN);
  db.access_grant_revocations.rows.push({
    tenant_id: TENANT_A,
    grant_id: grant.id,
  });
  return {
    actual: {
      absent,
      positive,
      sibling,
      foreign,
      impersonated,
      revoked: await decide(),
    },
    expected: {
      absent: '403',
      positive: 'ADMIT',
      sibling: '403',
      foreign: '403',
      impersonated: '403',
      revoked: '403',
    },
  };
};
