import { attachSnapshot } from '../../auth-ceremonies/authorization-snapshot.helper';
import { StoredSchoolCapabilityGuard } from '../../auth/role-grants/stored-school-capability.guard';
import {
  ADMIN,
  SCHOOL_A,
  STAFF,
  TENANT_A,
  TENANT_B,
  grantStoreFake,
  seedGrant,
} from '../../auth/role-grants/role-grants.spec-helper';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { routeContext } from '../testing/app-module-routes.spec-helper';
import {
  fromModule,
  outcome,
  requireGuard,
  type Prover,
} from './G3.3.row-kit.spec-helper';

/** J196: a named school grant with a second factor, nothing else, admits. */
export const proveProviderDuty: Prover = async (route) => {
  requireGuard(route, SupabaseGuard);
  requireGuard(route, StoredSchoolCapabilityGuard);
  const db = grantStoreFake();
  const guard = await fromModule(StoredSchoolCapabilityGuard, db);
  const decide = async (
    tenantId = TENANT_A,
    actorSub?: string,
    sessionProven = true,
  ) => {
    const req = {
      user: { sub: STAFF, tenant_id: tenantId, actorSub },
    } as { organizationScope?: { organizationIds: string[] } };
    const snapshot = {
      kind: 'request' as const,
      subjectId: STAFF,
      tenantId,
      leafSchoolId: SCHOOL_A,
      userActive: true,
      tenantActive: true,
      subscriptionActive: true,
      assurance: 'aal2' as const,
      revoked: false,
      capabilities: new Set<string>(),
      takenAt: new Date().toISOString(),
      mfa: { sessionProven },
    };
    attachSnapshot(req, snapshot);
    return outcome(
      () => guard.canActivate(routeContext(route, req)),
      () => `ADMIT:${req.organizationScope?.organizationIds.join(',')}`,
    );
  };
  const base = {
    principal_id: STAFF,
    effective_from: new Date(0),
    purposes: [],
  };
  seedGrant(db, { ...base, role: 'teacher' });
  const absent = await decide();
  const duty = /publication|revocation/.test(route.binding)
    ? 'publish'
    : 'draft';
  const grant = seedGrant(db, {
    ...base,
    role: null,
    delegable: false,
    operations: [`finance.governance.provider.${duty}`],
  });
  const positive = await decide();
  // The refusal may carry a step-up code; the status is what is proven.
  const noFactor = (await decide(TENANT_A, undefined, false)).split(' ')[0];
  const foreign = await decide(TENANT_B);
  const impersonated = await decide(TENANT_A, ADMIN);
  db.access_grant_revocations.rows.push({
    tenant_id: TENANT_A,
    grant_id: grant.id,
  });
  return {
    actual: {
      absent,
      positive,
      noFactor,
      foreign,
      impersonated,
      revoked: await decide(),
    },
    expected: {
      absent: '403',
      positive: `ADMIT:${SCHOOL_A}`,
      noFactor: '403',
      foreign: '403',
      impersonated: '403',
      revoked: '403',
    },
  };
};
