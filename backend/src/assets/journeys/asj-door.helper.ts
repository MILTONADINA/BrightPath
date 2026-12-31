import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { isUUID } from 'class-validator';
import {
  isImpersonatedRequest,
  requestGrantPrincipalId,
} from '../../common/request-identity';
import { requireTenantId } from '../../common/require-tenant-id';
import { ErrorCode } from '../../common/errors/error-codes';
import {
  holdsCapability,
  type CapabilityHoldingClient,
} from '../../auth/role-grants/school-capability-holding.helper';
import type { AssetJourneyCapability } from '../../common/capabilities/asset-stock-journeys.capabilities';
import { sessionSecondFactor } from './asj-second-factor';

type DoorRequest = Parameters<typeof sessionSecondFactor>[0] &
  Parameters<typeof requestGrantPrincipalId>[0] & {
    method?: string;
    user?: { tenant_id?: string | null };
    body?: { organizationId?: unknown };
    query?: { organizationId?: unknown };
  };

/**
 * The door of one journey operation. It runs before the pipes and before the
 * idempotency interceptor, so a refusal (the step-up refusal included) leaves no
 * intent behind. A support session is never admitted.
 */
export async function admitAssetJourney(
  prisma: CapabilityHoldingClient,
  door: AssetJourneyCapability | 'RECIPIENT',
  request: DoorRequest,
): Promise<boolean> {
  if (isImpersonatedRequest(request)) {
    throw new ForbiddenException({ code: ErrorCode.OPERATION_NOT_PERMITTED });
  }
  const tenantId = requireTenantId(request.user?.tenant_id);
  const actorId = requestGrantPrincipalId(request);
  if (door === 'RECIPIENT') return true;
  // The same place the handler reads the school from: query on a read.
  const school = (request.method === 'GET' ? request.query : request.body)
    ?.organizationId;
  const held =
    typeof school === 'string' &&
    isUUID(school) &&
    (await holdsCapability(
      tenantId,
      school,
      door,
      actorId,
      new Date(),
      prisma,
      sessionSecondFactor(request),
    ));
  // No grant, another school and an unknown school answer alike.
  if (!held) {
    throw new NotFoundException({ code: ErrorCode.RESOURCE_NOT_FOUND });
  }
  return true;
}
