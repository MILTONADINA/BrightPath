import {
  Body,
  Controller,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiConflictResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import {
  SchoolCapability,
  SchoolCapabilityGuard,
  type SchoolCapabilityRequest,
} from '../auth/role-grants/school-capability.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import { requestActorId, requestTenantId } from '../common/request-identity';
import { ProjectedResponse } from '../common/validation/response-projection';
import { LearnerOnboardService } from './learner-onboard.service';
import { LearnerOnboardDto } from './dto/learner-onboard.dto';
import { LearnerOnboardResultDto } from './dto/learner-onboard-result.dto';

/**
 * POST /schools/{organizationId}/learner-onboarding (BP-LEARNER-ONBOARD-001, LB-06-F01
 * Path 1): one learner, typed by the school administrator, validated then committed.
 * Admission is the catalogue grant (OWNER-GRANT-001), never a role label; tenant and
 * actor come from the session. The school is the path parameter, which
 * SchoolCapabilityGuard refuses unless it is a granted leaf (and the service checks it
 * again); the body carries no authority field (feature 53 FR-004).
 */
@ApiTags('Enrolment')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('schools/:organizationId/learner-onboarding')
@UseGuards(SupabaseGuard, SchoolCapabilityGuard)
export class LearnerOnboardController {
  constructor(private readonly service: LearnerOnboardService) {}

  @Post()
  @HttpCode(200)
  @SchoolCapability('BP-LEARNER-ONBOARD-001')
  @ApiOperation({
    summary:
      'Validate or commit one learner onboarding: create or reconcile by school learner number, then enrol (idempotent by intent_id)',
  })
  @ProjectedResponse(LearnerOnboardResultDto)
  @ApiConflictResponse({
    description:
      'Coded refusal: LEARNER_ONBOARD_NUMBER_CONFLICT, LEARNER_ONBOARD_STATUS_NOT_ENROLLABLE, LEARNER_ONBOARD_INTENT_REUSED, ENROLMENT_PREREQUISITE_NOT_CONFIGURED, ENROLMENT_PREREQUISITE_KIND_NOT_CONFIGURED, ENROLMENT_DUPLICATE_ACTIVE, ENROLMENT_COHORT_NOT_CURRENT, ENROLMENT_COHORT_FULL or ENROLMENT_CONFLICT',
  })
  @ApiNotFoundResponse({
    description: 'Cohort version not found at this school',
  })
  @ApiBadRequestResponse({
    description:
      'VALIDATION.* envelope: a format error or a field outside the minimum data set',
  })
  onboard(
    @Param('organizationId', ParseUUIDPipe) organizationId: string,
    @Body() dto: LearnerOnboardDto,
    @Req() req: SchoolCapabilityRequest,
  ) {
    return this.service.onboard(
      requestTenantId(req),
      requestActorId(req),
      req.schoolCapabilityGrants ?? [],
      organizationId,
      dto,
    );
  }
}
