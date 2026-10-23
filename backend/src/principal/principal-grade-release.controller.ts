import {
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiParam,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { PrincipalGradeReleaseService } from './principal-grade-release.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { ApiAssessmentUnavailable } from '../assessments/assessment-delete-responses.decorator';

const PRINCIPAL_ROLES = [
  UserRole.PRINCIPAL,
  UserRole.DEPUTY_PRINCIPAL,
  UserRole.TVET_PRINCIPAL,
  UserRole.ADMIN,
  UserRole.ORG_ADMIN,
  UserRole.PLATFORM_ADMIN,
  UserRole.DEPUTY_ACADEMICS,
] as const;

/** Principal grade-release page: current term, its assessments and grade stats. */
@ApiTags('Principal')
@ApiBearerAuth('supabase-jwt')
@ApiAssessmentUnavailable()
@Controller('principal')
@UseGuards(SupabaseGuard, RolesGuard)
export class PrincipalGradeReleaseController {
  constructor(private readonly service: PrincipalGradeReleaseService) {}

  @Get('grade-release/current-term')
  @Roles(...PRINCIPAL_ROLES)
  @ApiOperation({ summary: 'Current term for grade release (or null)' })
  currentTerm(@Req() req: RoleScopedRequest) {
    return this.service.currentTerm(req.user.sub, req.organizationScope);
  }

  @Get('grade-release/terms/:termId/assessments')
  @Roles(...PRINCIPAL_ROLES)
  @ApiOperation({ summary: 'Assessments for a term, for release' })
  @ApiParam({ name: 'termId', format: 'uuid' })
  termAssessments(
    @Param('termId', ParseUUIDPipe) termId: string,
    @Req() req: RoleScopedRequest,
  ) {
    return this.service.termAssessments(
      req.user.sub,
      termId,
      req.organizationScope,
    );
  }

  @Get('grade-release/terms/:termId/grade-stats')
  @Roles(...PRINCIPAL_ROLES)
  @ApiOperation({ summary: 'Entered-grade counts per assessment for a term' })
  @ApiParam({ name: 'termId', format: 'uuid' })
  gradeStats(
    @Param('termId', ParseUUIDPipe) termId: string,
    @Req() req: RoleScopedRequest,
  ) {
    return this.service.gradeStats(req.user.sub, termId, req.organizationScope);
  }

  @Get('students/active-count')
  @Roles(...PRINCIPAL_ROLES)
  @ApiOperation({ summary: 'Active student count for the tenant' })
  activeStudentCount(@Req() req: RoleScopedRequest) {
    return this.service.activeStudentCount(req.user.sub, req.organizationScope);
  }
}
