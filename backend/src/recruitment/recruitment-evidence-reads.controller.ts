import {
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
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
import {
  RecruitmentAcceptanceEvidencePageDto,
  RecruitmentDecisionPageDto,
} from './recruitment-evidence-reads.dto';
import { RecruitmentEvidenceReadsService } from './recruitment-evidence-reads.service';
import { RecruitmentPageQueryDto } from './recruitment-page.dto';

/**
 * BPA-RECRUITMENT picker reads (staff). Each is admitted by the capability of
 * the act that consumes the pick. Routes are relative to /api/v1.
 */
@ApiTags('Recruitment')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('recruitment')
@UseGuards(SupabaseGuard, RolesGuard, RecruitmentCapabilityGuard)
export class RecruitmentEvidenceReadsController {
  constructor(private readonly service: RecruitmentEvidenceReadsService) {}

  @Get('applications/:id/decisions')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @RequireRecruitmentCapability('recruitment.application.review')
  @AdmitsSchoolGrant('recruitment.application.review')
  @ApiOperation({
    summary:
      'List the decisions recorded on an application (keyset, at most 100)',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOkResponse({ type: RecruitmentDecisionPageDto })
  decisions(
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: RecruitmentPageQueryDto,
    @Req() req: RoleScopedRequest,
  ): Promise<RecruitmentDecisionPageDto> {
    return this.service.decisions(recruitmentActorOf(req), id, query);
  }

  @Get('offers/:id/acceptance-evidence')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @RequireRecruitmentCapability('recruitment.offer.issue')
  @AdmitsSchoolGrant('recruitment.offer.issue')
  @ApiOperation({
    summary:
      'List the delivered deliveries of an offer that an acceptance may cite (keyset, at most 100)',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOkResponse({ type: RecruitmentAcceptanceEvidencePageDto })
  acceptanceEvidence(
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: RecruitmentPageQueryDto,
    @Req() req: RoleScopedRequest,
  ): Promise<RecruitmentAcceptanceEvidencePageDto> {
    return this.service.acceptanceEvidence(recruitmentActorOf(req), id, query);
  }
}
