import { ForbiddenException } from '@nestjs/common';
import { ErrorCode } from '../common/errors/error-codes';
import { assertScopeCoversOrganization } from '../common/organization-scope.helper';
import type { CapabilityScopedRequest } from './analytics-capability.guard';
import { capabilityAccessContext } from './analytics-capability-context.helper';
import type { SupportCueQueueQueryDto } from './dto/support-cue.dto';
import type { PrismaService } from '../prisma/prisma.service';
import { supportCueAudience } from './support-cue-audience.helper';
import type { SupportCuesService } from './support-cues.service';

/**
 * FR-005: one review-queue read shared by GET /analytics/support-cues (the
 * spec path) and GET /analytics/support-cues/review-queue (kept for existing
 * clients). The caller must cover the requested school; the service then
 * predicates tenant and school, re-checks the review capability for that
 * school and caps the page at 100. The rows and the total cover only the
 * caller's learners (supportCueAudience); a caller with none is refused.
 */
export function readSupportCueReviewQueue(
  cues: SupportCuesService,
  prisma: PrismaService,
  query: SupportCueQueueQueryDto,
  req: CapabilityScopedRequest,
) {
  const context = capabilityAccessContext(req);
  assertScopeCoversOrganization(
    context.organizationScope,
    query.organization_id,
    'that school',
  );
  // Not an async function: the school refusal above stays a synchronous throw.
  return supportCueAudience(
    prisma,
    context.tenantId,
    query.organization_id,
    req.user.sub,
  ).then((studentIds) => {
    if (studentIds === undefined) {
      throw new ForbiddenException({ code: ErrorCode.OPERATION_NOT_PERMITTED });
    }
    return cues.listReviewQueue(
      {
        tenantId: context.tenantId,
        organizationId: query.organization_id,
        studentIds: studentIds ?? undefined,
      },
      req.user.sub,
      query.cursor ?? null,
      query.limit ?? 50,
    );
  });
}
