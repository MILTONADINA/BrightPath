import type { ExecutionContext } from '@nestjs/common';
import type { Request } from 'express';
import type { ReplayView } from '../../common/interceptors/idempotency.interceptor';
import { WORK_LEAVE_CAPABILITIES as CAP } from '../../common/capabilities/work-and-leave.capabilities';
import {
  assertRecordInScope,
  findSelfStaff,
  notFound,
  requireGrant,
} from './work-leave-access.helper';
import { actorOf } from './work-leave-deps.provider';
import { StoredWorkLeaveGrantSource } from './work-leave-stored-grants';

/** No context is no person: the stored answer is withheld. */
function requestOf(context: ExecutionContext | undefined): Request {
  if (!context) throw notFound();
  return context.switchToHttp().getRequest<Request>();
}

/** A stored answer passes the live read its route passed (J097). The stored row
 * and its effect stay; a refusal only withholds the answer. */
const bodyOf = (cached: unknown) => {
  const body = cached as { success?: unknown; data?: unknown };
  return ('success' in body && 'data' in body ? body.data : cached) as {
    id?: string;
    leave_request_id?: string;
  };
};

export const decisionReplayView: ReplayView = async (
  prisma,
  tenantId,
  cached,
  context,
) => {
  const request = requestOf(context);
  const actor = actorOf(request);
  const deps = {
    prisma,
    audit: { logAwait: () => Promise.resolve() } as never,
    grants: new StoredWorkLeaveGrantSource(prisma),
  };
  const scope = await requireGrant(deps, actor, CAP.LEAVE_DECIDE);
  const row = await prisma.leave_requests.findFirst({
    where: { id: bodyOf(cached).leave_request_id, tenant_id: tenantId },
    select: { organization_id: true },
  });
  if (!row) throw notFound();
  assertRecordInScope(scope, row.organization_id);
  return cached;
};

export const ownRequestReplayView: ReplayView = async (
  prisma,
  tenantId,
  cached,
  context,
) => {
  const request = requestOf(context);
  const staff = await findSelfStaff(prisma, actorOf(request));
  const row = await prisma.leave_requests.findFirst({
    where: { id: bodyOf(cached).id, tenant_id: tenantId, staff_id: staff.id },
    select: { id: true },
  });
  if (!row) throw notFound();
  return cached;
};
