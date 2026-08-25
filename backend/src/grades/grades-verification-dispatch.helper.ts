import { GradesService } from './grades.service';
import { GradesAssessmentDetailService } from './grades-assessment-detail.service';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import {
  ApproveGradeDto,
  VoidAssessmentDto,
  BulkGradeEntryDto,
} from './dto/grades-misc.dto';
import {
  assessmentRouteCaller,
  authorizedAssessmentRoles,
} from './grades-assessment-route-caller.helper';

/**
 * Request→service argument shaping for the grade-verification routes.
 * Extracted from GradesVerificationController so that file stays inside the
 * controller line budget. The route decorators, paths, @Roles lists and DTOs
 * deliberately stay on the controller — those ARE its contract.
 *
 * The `req.user.tenant_id || ''` fallback travels with each call verbatim: the
 * backend's Prisma client connects as service_role and BYPASSES RLS, so the
 * tenant id forwarded from here is the only isolation downstream. Collapsing a
 * missing tenant to '' keeps it a value that matches no tenant; passing
 * `undefined` instead would let Prisma drop the `tenant_id` filter entirely.
 */

/** POST assessments/:id/verify-hod */
export function dispatchVerifyAsHOD(
  gradesService: GradesService,
  id: string,
  body: ApproveGradeDto,
  req: AuthenticatedRequest,
) {
  return gradesService.verifyAssessmentAsHOD(
    id,
    body.approved,
    body.notes || '',
    req.user.sub,
    req.user.tenant_id || '',
    authorizedAssessmentRoles(req),
  );
}

/** POST assessments/:id/verify-exam-officer */
export function dispatchVerifyAsExamOfficer(
  gradesService: GradesService,
  id: string,
  body: ApproveGradeDto,
  req: AuthenticatedRequest,
) {
  return gradesService.verifyAssessmentAsExamOfficer(
    id,
    body.approved,
    body.notes || '',
    req.user.sub,
    req.user.tenant_id || '',
    authorizedAssessmentRoles(req),
  );
}

/** POST assessments/:id/release */
export function dispatchReleaseGrades(
  gradesService: GradesService,
  id: string,
  req: AuthenticatedRequest,
) {
  return gradesService.releaseGrades(
    id,
    req.user.tenant_id || '',
    req.user.sub,
    authorizedAssessmentRoles(req),
  );
}

/** POST assessments/:id/reject */
export function dispatchRejectAssessment(
  gradesService: GradesService,
  id: string,
  body: VoidAssessmentDto,
  req: AuthenticatedRequest,
) {
  return gradesService.rejectAssessment(
    id,
    body.reason,
    req.user.tenant_id || '',
    req.user.sub,
    authorizedAssessmentRoles(req),
  );
}

/** POST assessments/:id/import */
export function dispatchImportGrades(
  gradesService: GradesService,
  id: string,
  body: BulkGradeEntryDto,
  req: AuthenticatedRequest,
) {
  return gradesService.importGrades(
    id,
    body.grades,
    req.user.tenant_id || '',
    req.user.sub,
    authorizedAssessmentRoles(req),
  );
}

/** GET assessments/:id/detail */
export function dispatchAssessmentDetail(
  assessmentDetail: GradesAssessmentDetailService,
  id: string,
  req: AuthenticatedRequest,
) {
  return assessmentDetail.getAssessmentDetailWithStats(
    id,
    req.user.tenant_id || '',
    assessmentRouteCaller(req),
  );
}
