import { assertScopeCoversOrganization } from '../common/organization-scope.helper';
import type { CapabilityScopedRequest } from './analytics-capability.guard';
import { capabilityAccessContext } from './analytics-capability-context.helper';
import type { SupportCueQueueQueryDto } from './dto/support-cue.dto';
import type { SupportCuesService } from './support-cues.service';

/**
 * FR-005: one review-queue read shared by GET /analytics/support-cues (the
 * spec path) and GET /analytics/support-cues/review-queue (kept for existing
 * clients). The caller must cover the requested school; the service then
 * predicates tenant and school, re-checks the review capability for that
 * school and caps the page at 100.
 */
export function readSupportCueReviewQueue(
  cues: SupportCuesService,
  query: SupportCueQueueQueryDto,
  req: CapabilityScopedRequest,
) {
  const context = capabilityAccessContext(req);
  assertScopeCoversOrganization(
    context.organizationScope,
    query.organization_id,
    'that school',
  );
  return cues.listReviewQueue(
    { tenantId: context.tenantId, organizationId: query.organization_id },
    req.user.sub,
    query.cursor ?? null,
    query.limit ?? 50,
  );
}
