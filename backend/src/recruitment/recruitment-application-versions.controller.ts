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
  ApiForbiddenResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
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
export class RecruitmentApplicationVersionsController {
  constructor(
    private readonly versions: RecruitmentApplicationVersionsService,
    private readonly review: RecruitmentApplicationReviewService,
  ) {}

  @Post(':id/corrections')
  @HttpCode(HttpStatus.CREATED)
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({
    summary:
      'Append a corrected application version over the version seen; the superseded version is retained (idempotent by intent_id)',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  correct(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: CorrectRecruitmentApplicationDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.versions.correct(recruitmentActorOf(req), id, body);
  }

  @Post(':id/withdrawals')
  @HttpCode(HttpStatus.CREATED)
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({
    summary:
      'Record that the applicant withdrew: processing stops, nothing is deleted (idempotent by intent_id)',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  withdraw(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: WithdrawRecruitmentApplicationDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.versions.withdraw(recruitmentActorOf(req), id, body);
  }

  @Get(':id/packet')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({
    summary:
      'Reviewer packet: permitted fields only, with the evidence digest a decision must quote',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  packet(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: RoleScopedRequest,
  ) {
    return this.review.packet(recruitmentActorOf(req), id);
  }

  @Get(':id/completeness')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({
    summary:
      'Factual completeness against the school policy; reports missing fields only and never ranks or decides',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  completeness(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: RoleScopedRequest,
  ) {
    return this.review.completeness(recruitmentActorOf(req), id);
  }
}
