import {
  Controller,
  Get,
  Query,
  UseGuards,
  Req,
  ParseUUIDPipe,
  BadRequestException,
} from '@nestjs/common';
import { isUUID } from 'class-validator';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiQuery,
  ApiBearerAuth,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import { GradesAssessmentReadsService } from './grades-assessment-reads.service';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { requireTenantId } from '../common/require-tenant-id';
import { ApiAssessmentUnavailable } from '../assessments/assessment-delete-responses.decorator';

/**
 * Batch grade reads backing the teacher analytics + grade-entry completion
 * surfaces. Static routes only (by-assessments, counts) — no :id param routes
 * live on this controller, so they never shadow /grades/:studentId etc. Tenant
 * is always resolved from the JWT, never a request field.
 */
@ApiTags('Grades')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@ApiAssessmentUnavailable()
@Controller('grades')
@UseGuards(SupabaseGuard, RolesGuard)
export class GradesAssessmentReadsController {
  constructor(private readonly service: GradesAssessmentReadsService) {}

  @Get('by-assessments')
  @Roles(
    UserRole.TEACHER,
    UserRole.ADMIN,
    UserRole.SCHOOL_ADMIN,
    UserRole.PRINCIPAL,
    UserRole.HOD,
  )
  @ApiOperation({ summary: 'Scores for a comma-separated set of assessments' })
  @ApiQuery({ name: 'assessmentIds', required: false })
  @ApiResponse({ status: 200, description: 'Scores per assessment' })
  gradesByAssessments(
    @Query('assessmentIds') assessmentIds: string | undefined,
    @Req() req: AuthenticatedRequest,
  ) {
    const ids = (assessmentIds ?? '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    // grades.assessment_id is uuid; a non-UUID token 22P02s → 500 in the IN
    // filter. Reject up front with a 400 (matches the counts sibling's pipe).
    if (ids.some((id) => !isUUID(id)))
      throw new BadRequestException('assessmentIds must be UUIDs');
    return this.service.gradesByAssessments(
      requireTenantId(req.user.tenant_id),
      ids,
      {
        userId: req.user.sub,
        roles: req.authorizedRoles ?? req.userRoles ?? [],
      },
    );
  }

  @Get('counts')
  @Roles(
    UserRole.TEACHER,
    UserRole.ADMIN,
    UserRole.SCHOOL_ADMIN,
    UserRole.PRINCIPAL,
    UserRole.HOD,
  )
  @ApiOperation({
    summary: 'Grade counts per assessment for a class + subject',
  })
  @ApiResponse({ status: 200, description: 'assessment_id → grade count' })
  gradeCountsByAssessment(
    @Query('classSectionId', ParseUUIDPipe) classSectionId: string,
    @Query('subjectId', ParseUUIDPipe) subjectId: string,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.service.gradeCountsByAssessment(
      requireTenantId(req.user.tenant_id),
      classSectionId,
      subjectId,
      {
        userId: req.user.sub,
        roles: req.authorizedRoles ?? req.userRoles ?? [],
      },
    );
  }
}
