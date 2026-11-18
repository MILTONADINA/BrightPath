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
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { SupabaseGuard } from '../auth/supabase.guard';
import { AcademicCatalogueOperation } from './academic-catalogue-operation.decorator';
import { AcademicCatalogueOperationGuard } from './academic-catalogue-operation.guard';
import { AssessmentAssignmentsService } from './assessment-assignments.service';
import { assessmentReadActor } from './assessment-read-actor.helper';
import {
  ACADEMIC_DEFINE_ROLES,
  ACADEMIC_POLICY_ROLES,
  type AcademicRequest,
} from './academic-structure.helper';
import {
  AcademicStructureAssignmentHolderPageDto,
  AcademicStructureAssignmentHoldersQueryDto,
  AcademicStructureAssignmentListQueryDto,
  AcademicStructureAssignmentPageDto,
} from './dto/academic-assessment-assignments.dto';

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
  description: 'RELEASE_AUTHORITY_UNAVAILABLE: not admitted by the release profile',
})
@Controller('academic')
@UseGuards(AcademicCatalogueOperationGuard, SupabaseGuard, RolesGuard)
export class AcademicAssessmentAssignmentsController {
  constructor(private readonly assignments: AssessmentAssignmentsService) {}

  @Get('assessment-assignments')
  @AcademicCatalogueOperation('academic.assessment_assignment.list_mine')
  @Roles(...ACADEMIC_DEFINE_ROLES)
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

  @Get('assessment-assignments/holders')
  @AcademicCatalogueOperation('academic.assessment_assignment.list_holders')
  @Roles(...ACADEMIC_POLICY_ROLES, ...ACADEMIC_DEFINE_ROLES)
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
