import {
  ExecutionContext,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { requireRequestSnapshot } from '../auth/request-authorization-snapshot.helper';
import type { SchoolCapabilityRequest } from '../auth/role-grants/school-capability.guard';
import type { ReplayView } from '../common/interceptors/idempotency.interceptor';
import { schoolGrantActor } from '../common/school-grant-actor.helper';
import { RETAINED_READ_KIND } from './retained-report-data.guard';
import { retentionState, ruleSchool, ruleView } from './retention-rule.helper';
import { retainedReportView } from './sync-retained-report.service';

function scope(tenant: string | undefined, context?: ExecutionContext) {
  const req = context?.switchToHttp().getRequest<SchoolCapabilityRequest>();
  if (!req) throw new ForbiddenException();
  const actor = schoolGrantActor(req);
  if (actor.tenantId !== tenant) throw new ForbiddenException();
  const school = ruleSchool(actor, requireRequestSnapshot(req).leafSchoolId);
  return { actor, school, at: { tenant_id: tenant, organization_id: school } };
}

// ResponseInterceptor runs inside idempotency; replace its entire data field.
function project(view: ReplayView): ReplayView {
  return async (db, tenant, cached, context) => {
    if (cached && typeof cached === 'object' && 'data' in cached) {
      const data = await view(db, tenant, cached.data, context);
      return { ...cached, data };
    }
    return view(db, tenant, cached, context);
  };
}

export const reportReplay = project(async (db, tenant, cached, context) => {
  const { actor, at } = scope(tenant, context);
  const id = (cached as { reportId?: unknown } | null)?.reportId;
  if (typeof id !== 'string') throw new NotFoundException();
  const row = await db.sync_retained_reports.findFirst({
    where: {
      ...at,
      id,
      principal_id: actor.userId,
      report_kind: RETAINED_READ_KIND,
    },
  });
  if (!row) throw new NotFoundException();
  return retainedReportView(row, new Date());
});

export const ruleReplay = project(async (db, tenant, cached, context) => {
  const { actor, at } = scope(tenant, context);
  const id = (cached as { id?: unknown } | null)?.id;
  if (typeof id !== 'string') throw new NotFoundException();
  const row = await db.sync_retention_rules.findFirst({
    where: {
      ...at,
      id,
      OR: [{ drafted_by: actor.userId }, { approved_by: actor.userId }],
    },
  });
  if (!row) throw new NotFoundException();
  return ruleView(row);
});

export const stateReplay = project(async (db, tenant, _cached, context) => {
  const { actor, school } = scope(tenant, context);
  return retentionState(db, actor, school);
});
