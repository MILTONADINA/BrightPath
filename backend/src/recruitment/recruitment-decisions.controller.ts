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
import { RecordRecruitmentDecisionDto } from './recruitment-decision.dto';
import { RecruitmentDecisionsService } from './recruitment-decisions.service';
import { RecruitmentDecisionViewDto } from './recruitment-application-response.dto';
import { RecruitmentReplay } from './recruitment-replay-view.helper';

/**
 * BPA-RECRUITMENT human decisions (staff, ADR-005 BFF session). Routes are
 * relative to /api/v1. Only a reviewer named on the requisition, and not
 * declared conflicted, can record a decision (FR-016, FR-017).
 */
@ApiTags('Recruitment')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('recruitment/applications')
@UseGuards(SupabaseGuard, RolesGuard, RecruitmentCapabilityGuard)
@RequireRecruitmentCapability('recruitment.decision.record')
@AdmitsSchoolGrant('recruitment.decision.record')
export class RecruitmentDecisionsController {
  constructor(private readonly service: RecruitmentDecisionsService) {}

  @Post(':id/decisions')
  @RecruitmentReplay('recruitment.decision.record', 'decision')
  @HttpCode(HttpStatus.CREATED)
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({
    summary:
      'Record one source-linked human decision on an application against the reviewed version (idempotent by intent_id; refuses stale, conflicted or concurrent decisions)',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiCreatedResponse({ type: RecruitmentDecisionViewDto })
  record(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: RecordRecruitmentDecisionDto,
    @Req() req: RoleScopedRequest,
  ): Promise<RecruitmentDecisionViewDto> {
    return this.service.record(recruitmentActorOf(req), id, body);
  }
}
