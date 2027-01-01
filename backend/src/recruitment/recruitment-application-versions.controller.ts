import {
  Body,
  Controller,
  Get,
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
  ApiOkResponse,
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
  CorrectRecruitmentApplicationDto,
  WithdrawRecruitmentApplicationDto,
} from './recruitment-application.dto';
import { RecruitmentApplicationReviewService } from './recruitment-application-review.service';
import { RecruitmentApplicationVersionsService } from './recruitment-application-versions.service';
import {
  RecruitmentCapabilityGuard,
  RequireRecruitmentCapability,
} from './recruitment-capability.guard';
import {
  RecruitmentApplicationCompletenessDto,
  RecruitmentApplicationPacketDto,
  RecruitmentApplicationViewDto,
} from './recruitment-application-response.dto';
import { RecruitmentReplay } from './recruitment-replay-view.helper';

/**
 * BPA-RECRUITMENT application versions and review reads (staff-recorded; the
 * applicant surface is P3). Routes are relative to /api/v1.
 */
@ApiTags('Recruitment')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('recruitment/applications')
@UseGuards(SupabaseGuard, RolesGuard, RecruitmentCapabilityGuard)
@RequireRecruitmentCapability('recruitment.application.review')
@AdmitsSchoolGrant('recruitment.application.review')
export class RecruitmentApplicationVersionsController {
  constructor(
    private readonly versions: RecruitmentApplicationVersionsService,
    private readonly review: RecruitmentApplicationReviewService,
  ) {}

  @Post(':id/corrections')
  @RecruitmentReplay('recruitment.application.review', 'application')
  @HttpCode(HttpStatus.CREATED)
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({
    summary:
      'Append a corrected application version over the version seen; the superseded version is retained (idempotent by intent_id)',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiCreatedResponse({ type: RecruitmentApplicationViewDto })
  correct(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: CorrectRecruitmentApplicationDto,
    @Req() req: RoleScopedRequest,
  ): Promise<RecruitmentApplicationViewDto> {
    return this.versions.correct(recruitmentActorOf(req), id, body);
  }

  @Post(':id/withdrawals')
  @RecruitmentReplay('recruitment.application.review', 'application')
  @HttpCode(HttpStatus.CREATED)
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({
    summary:
      'Record that the applicant withdrew: processing stops, nothing is deleted (idempotent by intent_id)',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiCreatedResponse({ type: RecruitmentApplicationViewDto })
  withdraw(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: WithdrawRecruitmentApplicationDto,
    @Req() req: RoleScopedRequest,
  ): Promise<RecruitmentApplicationViewDto> {
    return this.versions.withdraw(recruitmentActorOf(req), id, body);
  }

  @Get(':id/packet')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({
    summary:
      'Reviewer packet: permitted fields only, with the evidence digest a decision must quote',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOkResponse({ type: RecruitmentApplicationPacketDto })
  packet(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: RoleScopedRequest,
  ): Promise<RecruitmentApplicationPacketDto> {
    return this.review.packet(recruitmentActorOf(req), id);
  }

  @Get(':id/completeness')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({
    summary:
      'Factual completeness against the school policy; reports missing fields only and never ranks or decides',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOkResponse({ type: RecruitmentApplicationCompletenessDto })
  completeness(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: RoleScopedRequest,
  ): Promise<RecruitmentApplicationCompletenessDto> {
    return this.review.completeness(recruitmentActorOf(req), id);
  }
}
