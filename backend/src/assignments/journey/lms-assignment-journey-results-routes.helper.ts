import type { Response } from 'express';
import { AuthenticatedRequest } from '../../auth/authenticated-request.interface';
import { requestActorId, requestTenantId } from '../../common/request-identity';
import { noStore, replayAware } from './lms-assignment-journey-http.helper';
import { LmsAssignmentResultService } from './lms-assignment-result.service';
import { LmsAssignmentGraderList } from './lms-assignment-grader-list.helper';
import {
  LmsAssignmentJourneyGraderAttemptPageDto,
  LmsAssignmentJourneyGraderAttemptQueryDto,
  LmsAssignmentJourneyPageQueryDto,
  LmsAssignmentJourneyRecordResultDto,
} from '../dto/lms-assignment-journey.dto';

export function attempts(
  graderList: LmsAssignmentGraderList,
  id: string,
  query: LmsAssignmentJourneyGraderAttemptQueryDto,
  req: AuthenticatedRequest,
  res: Response,
): Promise<LmsAssignmentJourneyGraderAttemptPageDto> {
  noStore(res);
  return graderList.list(requestTenantId(req), requestActorId(req), id, query);
}

export async function record(
  results: LmsAssignmentResultService,
  attemptId: string,
  dto: LmsAssignmentJourneyRecordResultDto,
  req: AuthenticatedRequest,
  res: Response,
) {
  const outcome = await results.record(
    requestTenantId(req),
    requestActorId(req),
    attemptId,
    dto,
  );
  return replayAware(res, outcome);
}

export function history(
  results: LmsAssignmentResultService,
  attemptId: string,
  query: LmsAssignmentJourneyPageQueryDto,
  req: AuthenticatedRequest,
  res: Response,
) {
  noStore(res);
  return results.history(
    requestTenantId(req),
    requestActorId(req),
    attemptId,
    query,
  );
}
