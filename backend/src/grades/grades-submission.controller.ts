import { Body, Controller, Param, ParseUUIDPipe, Post, UseGuards, Req } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiParam, ApiTags } from '@nestjs/swagger';
import { GradesSubmissionService } from './grades-submission.service';
import { SubmitAssessmentGradesDto } from './dto/submit-assessment-grades.dto';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { requireTenantId } from './grades-require-tenant.helper';
import { GRADE_UPSERT_ROLES } from './grades-access';

/** POST /grades/assessments/:id/submit (BP-GRADE-SUBMIT-001, CTO answer 3). */
@ApiTags('Grades')
@ApiBearerAuth('supabase-jwt')
@Controller('grades')
@UseGuards(SupabaseGuard, RolesGuard)
export class GradesSubmissionController {
  constructor(private readonly submissions: GradesSubmissionService) {}

  @Post('assessments/:id/submit')
  @Roles(...GRADE_UPSERT_ROLES)
  @ApiOperation({
    summary:
      "Submit an assessment's grade draft to its configured next review state (submitted). Never approves.",
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  submit(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: SubmitAssessmentGradesDto,
    @Req() req: RoleScopedRequest,
  ) {
    const tenantId = requireTenantId(req.user.tenant_id);
    return this.submissions.submitAssessment(id, tenantId, dto, {
      userId: req.user.sub,
      roles: req.authorizedRoles ?? req.userRoles,
    });
  }
}
