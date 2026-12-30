import { requireActorId } from '../common/require-actor-id';
import { requireTenantId } from '../common/require-tenant-id';
import type * as dtos from './dto/lms-quiz-journey.dto';
import type { LmsQuizJourneyRequest } from './lms-quiz-journey.helper';
import type { LmsQuizJourneyPublishService } from './lms-quiz-journey-publish.service';
import type { LmsQuizJourneyReadService } from './lms-quiz-journey-read.service';
import type { LmsQuizJourneyStaffService } from './lms-quiz-journey-staff.service';

/** Handler bodies of LmsQuizJourneyController: each is the controller's former call, unchanged. */
export function listQuizzes(
  reads: LmsQuizJourneyReadService,
  req: LmsQuizJourneyRequest,
  query: dtos.LmsQuizJourneyListQueryDto,
) {
  return reads.listQuizzes(
    requireActorId(req.user.sub),
    query,
    req.organizationScope,
    requireTenantId(req.user.tenant_id),
  );
}

export function listAttempts(
  reads: LmsQuizJourneyReadService,
  req: LmsQuizJourneyRequest,
  id: string,
  query: dtos.LmsQuizJourneyAttemptListQueryDto,
) {
  return reads.listAttempts(
    requireActorId(req.user.sub),
    id,
    query,
    req.organizationScope,
    requireTenantId(req.user.tenant_id),
  );
}

export function publish(
  publishing: LmsQuizJourneyPublishService,
  req: LmsQuizJourneyRequest,
  id: string,
  dto: dtos.LmsQuizJourneyPublishDto,
) {
  return publishing.publish(
    requireActorId(req.user.sub),
    id,
    dto,
    req.organizationScope,
    requireTenantId(req.user.tenant_id),
  );
}

export function extend(
  staff: LmsQuizJourneyStaffService,
  req: LmsQuizJourneyRequest,
  id: string,
  dto: dtos.LmsQuizJourneyExtensionDto,
) {
  return staff.extend(
    requireActorId(req.user.sub),
    id,
    dto,
    req.organizationScope,
    requireTenantId(req.user.tenant_id),
  );
}

export function reconcile(
  staff: LmsQuizJourneyStaffService,
  req: LmsQuizJourneyRequest,
  id: string,
  dto: dtos.LmsQuizJourneyReconcileDto,
) {
  return staff.reconcile(
    requireActorId(req.user.sub),
    id,
    dto,
    req.organizationScope,
    requireTenantId(req.user.tenant_id),
  );
}
