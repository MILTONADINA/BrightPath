import { attachSnapshot } from '../../auth-ceremonies/authorization-snapshot.helper';
import {
  grantWorld,
  OTHER_TENANT,
  PERSON,
  SCHOOL,
  SIBLING,
  TENANT,
} from '../../auth/role-grants/named-grant-route.spec-helper';
import { StoredSchoolCapabilityGuard } from '../../auth/role-grants/stored-school-capability.guard';
import { RetainedReportDataGuard } from '../../sync/retained-report-data.guard';
import { routeContext } from '../testing/app-module-routes.spec-helper';
import {
  fromModule,
  outcome,
  requireGuard,
  type Prover,
} from './G3.3.row-kit.spec-helper';

/**
 * J203 / BM-345: the rule lane and the create lane run on the stored grant
 * alone, with no role label. The create lane keeps the FR-005 data guard.
 */
export const proveRetentionRules: Prover = async (route) => {
  requireGuard(route, StoredSchoolCapabilityGuard);
  const isCreate = route.binding.includes('retained-reports');
  if (isCreate) requireGuard(route, RetainedReportDataGuard);
  const w = grantWorld();
  const stored = await fromModule(StoredSchoolCapabilityGuard, w.db);
  const data = isCreate
    ? await fromModule(RetainedReportDataGuard, w.db)
    : null;
  const capability = isCreate
    ? 'reports.retained.read'
    : /\/(draft|terminate)$/.test(route.binding)
      ? 'reports.retention.draft'
      : 'reports.retention.publish';
  const decide = (tenant = TENANT, actorSub?: string) => {
    const req: {
      user: object;
      organizationScope?: { organizationIds: string[] };
    } = {
      user: { sub: PERSON, tenant_id: tenant, actorSub },
    };
    const snapshot = {
      kind: 'request',
      subjectId: PERSON,
      tenantId: tenant,
      leafSchoolId: SCHOOL,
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
    const ctx = routeContext(route, req);
    return outcome(
      async () => {
        if (!(await stored.canActivate(ctx))) return false;
        return data ? data.canActivate(ctx) : true;
      },
      () => `ADMIT:${req.organizationScope?.organizationIds.join(',')}`,
    );
  };
  const absent = await decide();
  const siblingGrant = w.named(capability, { organization_id: SIBLING });
  const sibling = await decide();
  w.revoke(siblingGrant);
  const grant = w.named(capability, { organization_id: SCHOOL });
  if (isCreate) w.named('finance.export.retrieve');
  const positive = await decide();
  const foreign = await decide(OTHER_TENANT);
  const support = await decide(TENANT, 'support');
  w.revoke(grant);
  const revoked = await decide();
  return {
    actual: { absent, sibling, positive, foreign, support, revoked },
    expected: {
      absent: '403',
      sibling: '403',
      positive: `ADMIT:${SCHOOL}`,
      foreign: '403',
      support: '403',
      revoked: '403',
    },
  };
};
