import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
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
  RecruitmentCapabilityGuard,
  RequireRecruitmentCapability,
} from './recruitment-capability.guard';
import { RecruitmentPageQueryDto } from './recruitment-page.dto';
import { RecordRecruitmentAppealDto } from './recruitment-appeal.dto';
import { RecruitmentAppealsService } from './recruitment-appeals.service';
import {
  RecruitmentAppealPageDto,
  RecruitmentAppealViewDto,
} from './recruitment-application-response.dto';
import { RecruitmentReplay } from './recruitment-replay-view.helper';

/**
 * BPA-RECRUITMENT appeals and correction requests on a decision (FR-018),
 * recorded by staff for the applicant (the applicant surface is P3). Routes are
 * relative to /api/v1. The decision and its evidence are retained.
 */
@ApiTags('Recruitment')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('recruitment/decisions')
@UseGuards(SupabaseGuard, RolesGuard, RecruitmentCapabilityGuard)
@RequireRecruitmentCapability('recruitment.application.review')
@AdmitsSchoolGrant('recruitment.application.review')
export class RecruitmentAppealsController {
  constructor(private readonly service: RecruitmentAppealsService) {}

  @Post(':id/appeals')
  @RecruitmentReplay('recruitment.application.review', 'appeal')
  @HttpCode(HttpStatus.CREATED)
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({
    summary:
      'Record an appeal or correction request beside a decision; the original decision and evidence are retained (idempotent by intent_id)',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiCreatedResponse({ type: RecruitmentAppealViewDto })
  record(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: RecordRecruitmentAppealDto,
    @Req() req: RoleScopedRequest,
  ): Promise<RecruitmentAppealViewDto> {
    return this.service.record(recruitmentActorOf(req), id, body);
  }

  @Get(':id/appeals')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({
    summary: 'List the appeals recorded on a decision (keyset, at most 100)',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOkResponse({ type: RecruitmentAppealPageDto })
  list(
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: RecruitmentPageQueryDto,
    @Req() req: RoleScopedRequest,
  ): Promise<RecruitmentAppealPageDto> {
    return this.service.list(recruitmentActorOf(req), id, query);
  }
}
