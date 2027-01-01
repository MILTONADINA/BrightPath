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
import {
  DisputeRecruitmentCheckDto,
  RecordRecruitmentCheckDto,
  ResolveRecruitmentCheckDisputeDto,
} from './recruitment-check.dto';
import { RecruitmentChecksService } from './recruitment-checks.service';
import {
  RecruitmentCheckPageDto,
  RecruitmentCheckViewDto,
} from './recruitment-application-response.dto';
import { RecruitmentReplay } from './recruitment-replay-view.helper';

/**
 * BPA-RECRUITMENT reference, background and safeguarding checks (FR-006).
 * Routes are relative to /api/v1. Restricted audience: the check-management
 * capability is required, separate from reviewing an application.
 */
@ApiTags('Recruitment')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('recruitment/applications')
@UseGuards(SupabaseGuard, RolesGuard, RecruitmentCapabilityGuard)
@RequireRecruitmentCapability('recruitment.check.manage')
@AdmitsSchoolGrant('recruitment.check.manage')
export class RecruitmentChecksController {
  constructor(private readonly service: RecruitmentChecksService) {}

  @Post(':id/checks')
  @RecruitmentReplay('recruitment.check.manage', 'check')
  @HttpCode(HttpStatus.CREATED)
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({
    summary:
      'Record a reference, background or safeguarding check; a legal basis is required (idempotent by intent_id)',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiCreatedResponse({ type: RecruitmentCheckViewDto })
  record(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: RecordRecruitmentCheckDto,
    @Req() req: RoleScopedRequest,
  ): Promise<RecruitmentCheckViewDto> {
    return this.service.record(recruitmentActorOf(req), id, body);
  }

  @Get(':id/checks')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({
    summary:
      'List the checks of an application (restricted audience, keyset, at most 100)',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOkResponse({ type: RecruitmentCheckPageDto })
  list(
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: RecruitmentPageQueryDto,
    @Req() req: RoleScopedRequest,
  ): Promise<RecruitmentCheckPageDto> {
    return this.service.list(recruitmentActorOf(req), id, query);
  }

  @Post(':id/checks/:checkId/disputes')
  @RecruitmentReplay('recruitment.check.manage', 'check')
  @HttpCode(HttpStatus.CREATED)
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({
    summary:
      'Open a dispute on a check source; a disputed source is excluded from decisions (idempotent by intent_id)',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiParam({ name: 'checkId', format: 'uuid' })
  @ApiCreatedResponse({ type: RecruitmentCheckViewDto })
  dispute(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('checkId', ParseUUIDPipe) checkId: string,
    @Body() body: DisputeRecruitmentCheckDto,
    @Req() req: RoleScopedRequest,
  ): Promise<RecruitmentCheckViewDto> {
    return this.service.dispute(recruitmentActorOf(req), id, checkId, body);
  }

  @Post(':id/checks/:checkId/dispute-resolutions')
  @RecruitmentReplay('recruitment.check.manage', 'check')
  @HttpCode(HttpStatus.CREATED)
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({
    summary:
      'Resolve an open dispute: allow the source back into decisions or uphold the exclusion (idempotent by intent_id)',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiParam({ name: 'checkId', format: 'uuid' })
  @ApiCreatedResponse({ type: RecruitmentCheckViewDto })
  resolve(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('checkId', ParseUUIDPipe) checkId: string,
    @Body() body: ResolveRecruitmentCheckDisputeDto,
    @Req() req: RoleScopedRequest,
  ): Promise<RecruitmentCheckViewDto> {
    return this.service.resolve(recruitmentActorOf(req), id, checkId, body);
  }
}
