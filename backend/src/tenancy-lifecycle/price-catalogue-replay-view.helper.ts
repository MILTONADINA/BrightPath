import { ForbiddenException } from '@nestjs/common';
import type { ReplayView } from '../common/interceptors/idempotency.interceptor';
import { requestGrantPrincipalId } from '../common/request-identity';
import { loadPriceCatalogueVersion } from './price-catalogue-read.helper';

/**
 * A stored answer is given only to a person who still holds the live grant the
 * guards of this route read, and it is the record as it is now.
 */
export const priceCatalogueReplayView: ReplayView = async (
  prisma,
  _tenantId,
  cached,
  request,
) => {
  const actor = requestGrantPrincipalId(request);
  const body = cached as { data?: unknown };
  const answer = (body.data ?? body) as { id?: string };
  const live = await prisma.$queryRaw<{ live: boolean }[]>`
    SELECT EXISTS (SELECT FROM public.access_grants WHERE principal_id = ${actor}::uuid
      AND scope_kind = 'PLATFORM' AND status = 'ACTIVE' AND effective_from <= now()
      AND (effective_to IS NULL OR effective_to > now())) AS live`;
  if (!live[0]?.live || !answer.id)
    throw new ForbiddenException('LIFECYCLE.OPERATION.NOT_GRANTED');
  const current = await loadPriceCatalogueVersion(prisma, answer.id);
  return body.data ? { ...body, data: current } : current;
};
