import {
  Controller,
  Get,
  Post,
  Body,
  Query,
  UseGuards,
  Req,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { GradesGradingScaleService } from './grades-grading-scale.service';
import { GradeScaleBandDto } from './dto/grade-scale-band.dto';
import { GradeScaleEffectiveQueryDto } from './dto/grade-scale-effective-query.dto';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { requireTenantId } from './grades-require-tenant.helper';
import { assertTenantWideOrganizationScope } from '../common/organization-scope.helper';

/**
 * GradesGradingScaleController — exposes the tenant letter-grade scale at the
 * legacy top-level paths the portal uses (GET /grading/scale, POST
 * /grade-scale-settings). tenant_id is always derived from the caller's JWT.
 */
@ApiTags('Grades')
@ApiBearerAuth('supabase-jwt')
@Controller()
@UseGuards(SupabaseGuard, RolesGuard)
export class GradesGradingScaleController {
  constructor(private readonly service: GradesGradingScaleService) {}

  @Get('grading/scale')
  @Roles(
    UserRole.ADMIN,
    UserRole.SCHOOL_ADMIN,
    UserRole.PRINCIPAL,
    UserRole.TEACHER,
    UserRole.HOD,
  )
  @ApiOperation({ summary: 'Get the tenant letter-grade scale bands' })
  @ApiResponse({ status: 200, description: 'Grade scale bands' })
  getScale(@Req() req: RoleScopedRequest) {
    return this.service.getScale(requireTenantId(req.user?.tenant_id));
  }

  /**
   * The effective ladder — the bands the server itself stamps letters with.
   *
   * Deliberately readable by STUDENT and PARENT, unlike the editor read above:
   * without it the student and parent grade pages had no source for a band
   * label and each carried a private 12-band ladder ("A-", "B+", "C-"…) that
   * no school configured, so one screen showed the stored letter for an
   * assessment and an invented letter for the subject average of the same
   * marks. It exposes only the school's own published band table (label,
   * bounds, points), tenant-scoped from the JWT.
   */
  @Get('grading/scale/effective')
  @Roles(
    UserRole.ADMIN,
    UserRole.SCHOOL_ADMIN,
    UserRole.PRINCIPAL,
    UserRole.TEACHER,
    UserRole.CLASS_TEACHER,
    UserRole.HOD,
    UserRole.EXAM_OFFICER,
    UserRole.STUDENT,
    UserRole.PARENT,
  )
  @ApiOperation({
    summary: 'Get the grade bands the server stamps letters with',
  })
  @ApiResponse({ status: 200, description: 'Effective grade scale bands' })
  async getEffectiveScale(
    @Req() req: RoleScopedRequest,
    @Query() query: GradeScaleEffectiveQueryDto,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    const organizationId = await this.service.resolveEffectiveScaleSchool(
      tenantId,
      req,
      query.student_id,
    );
    return this.service.getEffectiveScale(tenantId, organizationId);
  }

  @Post('grade-scale-settings')
  @Roles(UserRole.ADMIN, UserRole.SCHOOL_ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Upsert a single grade band into the scale' })
  @ApiResponse({ status: 201, description: 'Grade band saved' })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  upsertBand(@Body() dto: GradeScaleBandDto, @Req() req: RoleScopedRequest) {
    assertTenantWideOrganizationScope(
      req.organizationScope,
      'Tenant-wide authority is required to configure the grade scale',
    );
    return this.service.upsertBand(dto, requireTenantId(req.user?.tenant_id));
  }
}
