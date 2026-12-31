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

/** FR-033 writes and FR-034 reads use the actual compiled handler metadata. */
export const proveRetainedReport: Prover = async (route) => {
  requireGuard(route, StoredSchoolCapabilityGuard);
  const read = route.binding.startsWith('GET ');
  if (read) requireGuard(route, RetainedReportDataGuard);
  const w = grantWorld();
  const stored = await fromModule(StoredSchoolCapabilityGuard, w.db);
  const data = await fromModule(RetainedReportDataGuard, w.db);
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
        return !read || data.canActivate(ctx);
      },
      () => `ADMIT:${req.organizationScope?.organizationIds.join(',')}`,
    );
  };
  const absent = await decide();
  const capability = read ? 'reports.retained.read' : 'finance.export.generate';
  w.named(capability, { organization_id: SIBLING });
  const sibling = await decide();
  const grant = w.named(capability);
  const beforeData = await decide();
  if (read) w.named('finance.export.retrieve');
  const positive = await decide();
  const foreign = await decide(OTHER_TENANT);
  const support = await decide(TENANT, 'support');
  w.revoke(grant);
  const revoked = await decide();
  return {
    actual: {
      absent,
      sibling,
      beforeData,
      positive,
      foreign,
      support,
      revoked,
    },
    expected: {
      absent: '403',
      sibling: '403',
      beforeData: read ? '403' : `ADMIT:${SCHOOL}`,
      positive: `ADMIT:${SCHOOL}`,
      foreign: '403',
      support: '403',
      revoked: '403',
    },
  };
};
