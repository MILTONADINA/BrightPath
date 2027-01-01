import { ForbiddenException } from '@nestjs/common';
import type { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { commGrantOrganizationId } from '../communication/comm-send-permission.guard';
import type { ReplayView } from '../common/interceptors/idempotency.interceptor';
import { assertSendGrantStillHeld } from './report-card-email-authz.helper';

/** features/feature-09 FR-024: a stored send answer passes the same live read. */
export const reportCardReplayView: ReplayView = async (
  prisma,
  tenantId,
  cached,
  request,
) => {
  const req = request as unknown as AuthenticatedRequest & RoleScopedRequest;
  const schoolId = commGrantOrganizationId(req.organizationScope);
  if (!tenantId || !schoolId)
    throw new ForbiddenException('COMM_CAPABILITY_NOT_GRANTED');
  await assertSendGrantStillHeld(prisma, tenantId, req.user.sub, {
    schoolId,
    byNamedGrant: true,
    sessionId: req.user.sessionId ?? null,
  });
  return cached;
};
