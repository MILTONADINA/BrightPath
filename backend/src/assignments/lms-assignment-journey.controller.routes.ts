import type { Response } from 'express';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { requestActorId, requestTenantId } from '../common/request-identity';
import {
  idempotencyHeader,
  noStore,
  replayAware,
} from './journey/lms-assignment-journey-http.helper';
import { LmsAssignmentPublicationService } from './journey/lms-assignment-publication.service';
import { LmsAssignmentLatenessReviewService } from './journey/lms-assignment-lateness-review.service';
import { LmsAssignmentDeliveryRetry } from './journey/lms-assignment-delivery-retry.helper';
import * as dtos from './dto/lms-assignment-journey.dto';

/** Handler bodies of LmsAssignmentJourneyController, moved unchanged apart from the receiver. */
export async function publish(
  publications: LmsAssignmentPublicationService,
  id: string,
  dto: dtos.LmsAssignmentJourneyPublishDto,
  req: AuthenticatedRequest,
  res: Response,
) {
  const outcome = await publications.publish(
    requestTenantId(req),
    requestActorId(req),
    id,
    dto,
    idempotencyHeader(req.headers ?? {}),
  );
  return replayAware(res, outcome);
}

export function deliveries(
  publications: LmsAssignmentPublicationService,
  id: string,
  publicationId: string,
  query: dtos.LmsAssignmentJourneyPageQueryDto,
  req: AuthenticatedRequest,
  res: Response,
) {
  noStore(res);
  return publications.listDeliveries(
    requestTenantId(req),
    requestActorId(req),
    id,
    publicationId,
    query,
  );
}

export function retryDelivery(
  deliveryRetry: LmsAssignmentDeliveryRetry,
  id: string,
  publicationId: string,
  deliveryId: string,
  dto: dtos.LmsAssignmentJourneyRetryDeliveryDto,
  req: AuthenticatedRequest,
  res: Response,
) {
  noStore(res);
  const ids = { assignmentId: id, publicationId, deliveryId };
  return deliveryRetry.retry(
    requestTenantId(req),
    requestActorId(req),
    ids,
    dto,
  );
}

export async function reviewLateness(
  lateness: LmsAssignmentLatenessReviewService,
  attemptId: string,
  dto: dtos.LmsAssignmentJourneyLatenessReviewDto,
  req: AuthenticatedRequest,
  res: Response,
) {
  const outcome = await lateness.review(
    requestTenantId(req),
    requestActorId(req),
    attemptId,
    dto,
  );
  return replayAware(res, outcome);
}
