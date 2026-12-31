import { Controller, Get, Query, Request, UseGuards } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiServiceUnavailableResponse,
  ApiTags,
} from '@nestjs/swagger';
import { requireTenantId } from '../common/require-tenant-id';
import { ProjectedResponse } from '../common/validation/response-projection';
import { RolesGuard } from '../auth/roles.guard';
import { SkipRoles } from '../auth/skip-roles.decorator';
import {
  SchoolCapability,
  SchoolCapabilityGuard,
} from '../auth/role-grants/school-capability.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import { AcademicCatalogueOperation } from './academic-catalogue-operation.decorator';
import { AcademicCatalogueOperationGuard } from './academic-catalogue-operation.guard';
import { AssessmentAssignmentsService } from './assessment-assignments.service';
import {
  assessmentReadActor,
  DEFINITION_LIST_CAPABILITIES,
} from './assessment-read-actor.helper';
import type { AcademicRequest } from './academic-structure.helper';
import {
  AcademicStructureAssignmentHolderPageDto,
  AcademicStructureAssignmentHoldersQueryDto,
  AcademicStructureAssignmentListQueryDto,
  AcademicStructureAssignmentPageDto,
  AcademicStructureSchoolAssignmentPageDto,
} from './dto/academic-assessment-assignments.dto';

/** Holder reads: the policy publisher or the definer of the school leaf (any one suffices). */
const HOLDER_READ_CAPABILITIES = [
  'BP-ASSESSMENT-POLICY-001',
  'BP-ASSESSMENT-DEFINE-001',
] as const;

/**
 * BP-ASSESSMENT-DEFINE-001 US-02.2 read routes, relative to /api/v1: the caller's live
 * subject/cohort assignments (definition pickers) and the live holders of one assignment
 * (responsible-actor picker). Keyset pages, limit <= 100; tenant + school leaf predicates.
 */
@ApiTags('Academic Structure')
@ApiBearerAuth('supabase-jwt')
@ApiForbiddenResponse({ description: 'No capability for this school' })
@ApiNotFoundResponse({
  description: 'Unknown, foreign or out-of-scope record (identical body)',
})
@ApiBadRequestResponse({ description: 'Invalid cursor, limit or id' })
@ApiServiceUnavailableResponse({
  description:
    'RELEASE_AUTHORITY_UNAVAILABLE: not admitted by the release profile',
})
@Controller('academic')
@UseGuards(AcademicCatalogueOperationGuard, SupabaseGuard, RolesGuard)
export class AcademicAssessmentAssignmentsController {
  constructor(private readonly assignments: AssessmentAssignmentsService) {}

  @Get('assessment-assignments')
  @AcademicCatalogueOperation('academic.assessment_assignment.list_mine')
  // BP-GRADE-DRAFT-001 grade entry: a teacher grant never carries the definition capability, so
  // the route declares both (as GET /academic/assessments does). Never a role label. The read is
  // filtered to the caller's own teacher_id whichever grant admits.
  @SkipRoles()
  @UseGuards(SchoolCapabilityGuard)
  @SchoolCapability(...DEFINITION_LIST_CAPABILITIES)
  @ApiOperation({
    summary: "The caller's live subject/cohort assignments in one school",
  })
  @ApiOkResponse({ type: AcademicStructureAssignmentPageDto })
  mine(
    @Request() req: AcademicRequest,
    @Query() query: AcademicStructureAssignmentListQueryDto,
  ) {
    return this.assignments.mine(
      query,
      req.organizationScope,
      requireTenantId(req.user.tenant_id),
      assessmentReadActor(req),
    );
  }

  @Get('assessment-assignments/school')
  @AcademicCatalogueOperation('academic.assessment_assignment.list_school')
  // Admission is the catalogue grant (OWNER-GRANT-001), never a role label: only the school
  // administrator holds BP-ASSESSMENT-DEFINE-001 (first-school-role.catalogue.ts).
  @SkipRoles()
  @UseGuards(SchoolCapabilityGuard)
  @SchoolCapability('BP-ASSESSMENT-DEFINE-001')
  @ApiOperation({
    summary:
      'Every live subject/cohort assignment of one school, with its holder (administrator definition pickers)',
  })
  @ProjectedResponse(AcademicStructureSchoolAssignmentPageDto)
  school(
    @Request() req: AcademicRequest,
    @Query() query: AcademicStructureAssignmentListQueryDto,
  ) {
    return this.assignments.school(
      query,
      req.organizationScope,
      requireTenantId(req.user.tenant_id),
    );
  }

  @Get('assessment-assignments/holders')
  @AcademicCatalogueOperation('academic.assessment_assignment.list_holders')
  // Grant-admitted (OWNER-GRANT-001): the responsible-actor picker of the definition form,
  // held by the policy or definition capability (first-school-role.catalogue.ts).
  @SkipRoles()
  @UseGuards(SchoolCapabilityGuard)
  @SchoolCapability(...HOLDER_READ_CAPABILITIES)
  @ApiOperation({
    summary:
      'Live holders of one subject/cohort/period assignment (responsible actors)',
  })
  @ApiOkResponse({ type: AcademicStructureAssignmentHolderPageDto })
  holders(
    @Request() req: AcademicRequest,
    @Query() query: AcademicStructureAssignmentHoldersQueryDto,
  ) {
    return this.assignments.holders(
      query,
      req.organizationScope,
      requireTenantId(req.user.tenant_id),
      assessmentReadActor(req),
    );
  }
}
