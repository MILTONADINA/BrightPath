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
import { requireTenantId } from '../common/require-tenant-id';
import { type GradeAssessmentDetailReadRequest } from './grades-assessment-detail-read.guard';

/**
 * Request→service argument shaping for the grade-verification routes.
 * Extracted from GradesVerificationController so that file stays inside the
 * controller line budget. The route decorators, paths, @Roles lists and DTOs
 * deliberately stay on the controller — those ARE its contract.
 *
 * Each call checks the tenant with requireTenantId (403 when absent): the
 * backend's Prisma client connects as service_role and BYPASSES RLS, so the
 * tenant id forwarded from here is the only isolation downstream. A missing
 * tenant is refused here and never forwarded as '' or undefined.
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
    requireTenantId(req.user.tenant_id),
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
    requireTenantId(req.user.tenant_id),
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
    requireTenantId(req.user.tenant_id),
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
    requireTenantId(req.user.tenant_id),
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
    requireTenantId(req.user.tenant_id),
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
  // INV-AUTHZ-046: set only when the additive detail guard admitted a live
  // publication-duty grant; the caller's read is then bound to those schools.
  const grantedSchoolIds = (
    req as AuthenticatedRequest & GradeAssessmentDetailReadRequest
  ).gradesAssessmentDetailGrantSchools;
  return assessmentDetail.getAssessmentDetailWithStats(
    id,
    requireTenantId(req.user.tenant_id),
    assessmentRouteCaller(req, grantedSchoolIds),
  );
}
