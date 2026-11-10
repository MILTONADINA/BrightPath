import {
  BadRequestException,
  Body,
  Controller,
  Headers,
  Param,
  ParseUUIDPipe,
  Post,
  UseGuards,
  Req,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiHeader,
  ApiOperation,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';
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
  @ApiHeader({
    name: 'Idempotency-Key',
    required: true,
    description:
      'Must equal intent_id. The global idempotency layer collapses a replay with the same key and body to the first committed response.',
  })
  submit(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: SubmitAssessmentGradesDto,
    @Headers('idempotency-key') idempotencyKey: string | undefined,
    @Req() req: RoleScopedRequest,
  ) {
    // The explicit intent is the interceptor's key: refuse a mismatch rather than
    // run a submit the idempotency layer would not deduplicate.
    if (idempotencyKey !== dto.intent_id) {
      throw new BadRequestException({
        code: 'GRADE.SUBMIT_INTENT_MISMATCH',
        message: 'The Idempotency-Key header must equal intent_id.',
      });
    }
    const tenantId = requireTenantId(req.user.tenant_id);
    return this.submissions.submitAssessment(id, tenantId, dto, {
      userId: req.user.sub,
      roles: req.authorizedRoles ?? req.userRoles,
    });
  }
}
