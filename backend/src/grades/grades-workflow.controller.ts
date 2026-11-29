import {
  Controller,
  Post,
  Patch,
  Body,
  Param,
  UseGuards,
  Req,
  ParseUUIDPipe,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiParam,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { GradesService } from './grades.service';
import { GradesOwnershipService } from './grades-ownership.service';
import { SetupGradingSystemsDto } from './dto/setup-grading-systems.dto';
import { PublishBulkGradesDto } from './dto/publish-bulk-grades.dto';
import { PublishAssessmentsDto } from './dto/publish-assessments.dto';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { requireTenantId } from './grades-require-tenant.helper';
import { authorizedAssessmentRoles } from './grades-assessment-route-caller.helper';
import { assertTenantWideOrganizationScope } from '../common/organization-scope.helper';
import { gradeVerifierPrincipalId } from '../hod/hod-grade-verify-capability.helper';

/**
 * Grades Workflow Controller
 * Handles publishing, grading systems, and reports.
 */
@ApiTags('Grades')
@ApiBearerAuth('supabase-jwt')
@Controller('grades')
@UseGuards(SupabaseGuard, RolesGuard)
export class GradesWorkflowController {
  constructor(
    private readonly gradesService: GradesService,
    private readonly ownership: GradesOwnershipService,
  ) {}

  // ============ PUBLISHING & WORKFLOW ============

  @Post(':id/publish')
  @Roles(
    UserRole.TEACHER,
    UserRole.ADMIN,
    UserRole.SCHOOL_ADMIN,
    UserRole.PRINCIPAL,
    UserRole.HOD,
  )
  @ApiOperation({
    summary: 'Publish a grade (make visible to students/parents)',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  async publish(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: RoleScopedRequest,
  ) {
    const tenantId = requireTenantId(req.user.tenant_id);
    const principalId = gradeVerifierPrincipalId(req);
    await this.ownership.assertCanPublish([id], tenantId, principalId);
    await this.ownership.assertCanMutate(
      id,
      tenantId,
      principalId,
      req.authorizedRoles ?? req.userRoles,
    );
    return this.gradesService.publish(id, tenantId, principalId);
  }

  @Post('publish-bulk')
  @Roles(
    UserRole.TEACHER,
    UserRole.ADMIN,
    UserRole.SCHOOL_ADMIN,
    UserRole.PRINCIPAL,
    UserRole.HOD,
  )
  @ApiOperation({ summary: 'Bulk publish multiple grades' })
  async publishBulk(
    @Body() dto: PublishBulkGradesDto,
    @Req() req: RoleScopedRequest,
  ) {
    const tenantId = requireTenantId(req.user.tenant_id);
    const principalId = gradeVerifierPrincipalId(req);
    await this.ownership.assertCanPublish(dto.ids, tenantId, principalId);
    await this.ownership.assertCanMutateMany(
      dto.ids,
      tenantId,
      principalId,
      req.authorizedRoles ?? req.userRoles,
    );
    return this.gradesService.publishBulk(dto.ids, tenantId, principalId);
  }

  @Patch('assessments/publish')
  @Roles(
    UserRole.ADMIN,
    UserRole.SCHOOL_ADMIN,
    UserRole.PRINCIPAL,
    UserRole.EXAM_OFFICER,
    UserRole.DEPUTY_ACADEMICS,
  )
  @ApiOperation({ summary: 'Publish every grade for the given assessments' })
  publishByAssessments(
    @Body() dto: PublishAssessmentsDto,
    @Req() req: RoleScopedRequest,
  ) {
    const tenantId = requireTenantId(req.user.tenant_id);
    // Stamps verified_by and releases: APPROVE + PUBLISH in the service.
    return this.gradesService.publishByAssessments(
      dto.assessmentIds,
      tenantId,
      gradeVerifierPrincipalId(req),
      authorizedAssessmentRoles(req),
    );
  }

  // ============ GRADING SYSTEMS ============

  @Post('grading-systems')
  @Roles(UserRole.ADMIN, UserRole.SCHOOL_ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({
    summary: 'Set up grading systems for a tenant (percentage, letter, points)',
  })
  @ApiResponse({ status: 201, description: 'Grading systems configured' })
  setupGradingSystems(
    @Body() dto: SetupGradingSystemsDto,
    @Req() req: RoleScopedRequest,
  ) {
    assertTenantWideOrganizationScope(
      req.organizationScope,
      'Tenant-wide authority is required to configure grading systems',
    );
    const tenantId = requireTenantId(req.user.tenant_id);
    return this.gradesService.setupGradingSystems(dto, tenantId, req.user.sub);
  }
}
