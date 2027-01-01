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
  ApiNotFoundResponse,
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
  RecruitmentApplicationInboxPageDto,
  RecruitmentApplicationInboxQueryDto,
} from './recruitment-application-inbox.dto';
import { RecruitmentApplicationInboxService } from './recruitment-application-inbox.service';
import { RequireRecruitmentCapability } from './recruitment-capability.guard';
import { RecruitmentReadCapabilityGuard } from './recruitment-read-capability.guard';

/**
 * BPA-RECRUITMENT application inbox (US-32.2, staff side). Routes are relative
 * to /api/v1. Read-only; admitted by `recruitment.application.review`, which is
 * denied until a grant source exists (OWNER-GRANT-001).
 */
@ApiTags('Recruitment')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({
  description:
    'Capability not granted, or the reviewer is declared conflicted (RECRUITMENT.REQUISITION.ACTOR_CONFLICTED)',
})
@Controller('recruitment/requisitions')
@UseGuards(SupabaseGuard, RolesGuard, RecruitmentReadCapabilityGuard)
@RequireRecruitmentCapability('recruitment.application.review')
@AdmitsSchoolGrant('recruitment.application.review')
export class RecruitmentApplicationInboxController {
  constructor(private readonly service: RecruitmentApplicationInboxService) {}

  @Get(':id/applications')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({
    summary:
      'List the applications of one requisition with factual completeness only (keyset, at most 100; no score, rank or recommendation)',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOkResponse({ type: RecruitmentApplicationInboxPageDto })
  @ApiNotFoundResponse({
    description: 'Requisition not found in the actor scope',
  })
  list(
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: RecruitmentApplicationInboxQueryDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.service.list(recruitmentActorOf(req), id, query);
  }
}
