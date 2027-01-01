import { ForbiddenException } from '@nestjs/common';
import type { Request } from 'express';
import type { ApproverFamily } from '../../approver-grants/approver-families';
import { NamedApproverService } from '../../approver-grants/named-approver.service';
import type { ReplayView } from '../../common/interceptors/idempotency.interceptor';
import type { AuthenticatedRequest } from '../../auth/authenticated-request.interface';

/**
 * A stored answer passes the same live read: the person still holds a conduct
 * nomination of one of these families at the school of the request.
 */
export function conductReplayView(
  ...families: readonly ApproverFamily[]
): ReplayView {
  return async (prisma, _tenantId, cached, context) => {
    const denied = () =>
      Object.assign(
        new ForbiddenException({ code: 'CONDUCT.AUTHORITY.DENIED' }),
        { provenNoEffect: true as const },
      );
    // Without the repeating request there is no live read, so no stored answer.
    if (!context) throw denied();
    const req = context
      .switchToHttp()
      .getRequest<Request & AuthenticatedRequest>();
    const school = String(
      req.params.organizationId ??
        (req.body as { organization_id?: string }).organization_id ??
        '',
    );
    const named = new NamedApproverService(prisma, req);
    for (const family of families)
      if (await named.isNamedApprover(school, family, String(req.user?.sub)))
        return cached;
    throw denied();
  };
}
