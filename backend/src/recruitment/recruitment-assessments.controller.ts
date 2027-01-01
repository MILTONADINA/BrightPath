import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { AdmitsSchoolGrant } from '../auth/role-grants/school-grant-door.helper';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { SupabaseGuard } from '../auth/supabase.guard';
import { recruitmentActorOf } from './recruitment-actor.helper';
import {
  RecruitmentCapabilityGuard,
  RequireRecruitmentCapability,
} from './recruitment-capability.guard';
import {
  RecordRecruitmentAccommodationDto,
  RecordRecruitmentAssessmentDto,
} from './recruitment-assessment.dto';
import { RecruitmentAccommodationsService } from './recruitment-accommodations.service';
import { RecruitmentAssessmentsService } from './recruitment-assessments.service';
import {
  RecruitmentAccommodationReferenceDto,
  RecruitmentAssessmentViewDto,
} from './recruitment-application-response.dto';
import { RecruitmentReplay } from './recruitment-replay-view.helper';

/**
 * BPA-RECRUITMENT interview scorecards and accommodations (staff, ADR-005 BFF
 * session). Routes are relative to /api/v1. FR-005.
 */
@ApiTags('Recruitment')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('recruitment/applications')
@UseGuards(SupabaseGuard, RolesGuard, RecruitmentCapabilityGuard)
@RequireRecruitmentCapability('recruitment.interview.score')
@AdmitsSchoolGrant('recruitment.interview.score')
export class RecruitmentAssessmentsController {
  constructor(
    private readonly assessments: RecruitmentAssessmentsService,
    private readonly accommodations: RecruitmentAccommodationsService,
  ) {}

  @Post(':id/assessments')
  @RecruitmentReplay('recruitment.interview.score', 'assessment')
  @HttpCode(HttpStatus.CREATED)
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({
    summary:
      'Record one interviewer scorecard against the approved criterion revision (idempotent by intent_id, FR-005)',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiCreatedResponse({ type: RecruitmentAssessmentViewDto })
  recordAssessment(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: RecordRecruitmentAssessmentDto,
    @Req() req: RoleScopedRequest,
  ): Promise<RecruitmentAssessmentViewDto> {
    return this.assessments.record(recruitmentActorOf(req), id, body);
  }

  @Post(':id/accommodations')
  @RecruitmentReplay('recruitment.interview.score', 'accommodation')
  @HttpCode(HttpStatus.CREATED)
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({
    summary:
      'Record a reasonable interview accommodation in its own table, separate from scoring (idempotent by intent_id, FR-005)',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiCreatedResponse({ type: RecruitmentAccommodationReferenceDto })
  recordAccommodation(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: RecordRecruitmentAccommodationDto,
    @Req() req: RoleScopedRequest,
  ): Promise<RecruitmentAccommodationReferenceDto> {
    return this.accommodations.record(recruitmentActorOf(req), id, body);
  }
}
