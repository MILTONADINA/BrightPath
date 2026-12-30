import type { Response } from 'express';
import { AssignmentSubmissionsService } from './assignment-submissions.service';
import { SaveDraftDto } from './dto/save-draft.dto';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { requestActorId, requestTenantId } from '../common/request-identity';
import { replayAware } from './journey/lms-assignment-journey-http.helper';
import { CreateSubmissionDto } from './dto/create-submission.dto';
import * as legacy from './journey/legacy/lms-assignment-legacy.dto';

/** Handler bodies of AssignmentSubmissionsController, moved unchanged apart from the receiver. */
export function submit(
  submissions: AssignmentSubmissionsService,
  id: string,
  dto: CreateSubmissionDto,
  req: AuthenticatedRequest,
) {
  return submissions.create(id, requestTenantId(req), dto, requestActorId(req));
}

export function saveDraft(
  submissions: AssignmentSubmissionsService,
  id: string,
  dto: SaveDraftDto,
  req: AuthenticatedRequest,
) {
  return submissions.saveDraft(
    id,
    requestTenantId(req),
    dto,
    requestActorId(req),
  );
}

export function listForAssignment(
  submissions: AssignmentSubmissionsService,
  id: string,
  req: AuthenticatedRequest,
) {
  const tenantId = requestTenantId(req);
  const roles = req.authorizedRoles ?? req.userRoles ?? [];
  return submissions.listForAssignment(
    id,
    tenantId,
    requestActorId(req),
    roles,
  );
}

export async function grade(
  submissions: AssignmentSubmissionsService,
  id: string,
  dto: legacy.LmsAssignmentJourneyLegacyGradeDto,
  req: AuthenticatedRequest,
  res: Response,
) {
  const tenantId = requestTenantId(req);
  return replayAware(
    res,
    await submissions.grade(id, tenantId, dto, requestActorId(req)),
  );
}

export async function returnSubmission(
  submissions: AssignmentSubmissionsService,
  id: string,
  dto: legacy.LmsAssignmentJourneyLegacyReturnDto,
  req: AuthenticatedRequest,
  res: Response,
) {
  const tenantId = requestTenantId(req);
  const outcome = await submissions.returnToStudent(
    id,
    tenantId,
    dto,
    requestActorId(req),
  );
  return replayAware(res, outcome);
}

export function getStudentSubmission(
  submissions: AssignmentSubmissionsService,
  id: string,
  req: AuthenticatedRequest,
) {
  return submissions.getStudentSubmission(
    id,
    requestTenantId(req),
    requestActorId(req),
  );
}
