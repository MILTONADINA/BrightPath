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
import { ProjectedResponse } from '../common/validation/response-projection';
import { recruitmentActorOf } from './recruitment-actor.helper';
import { RequireRecruitmentCapability } from './recruitment-capability.guard';
import {
  AlsoAdmitRecruitmentCapability,
  RecruitmentReadCapabilityGuard,
} from './recruitment-read-capability.guard';
import {
  RecruitmentDecisionPageDto,
  RecruitmentPickerQueryDto,
} from './recruitment-picker.dto';
import { RecruitmentPickerService } from './recruitment-picker.service';

/** FR-022: a decision is chosen from the application's decisions. */
@ApiTags('Recruitment')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('recruitment/applications')
@UseGuards(SupabaseGuard, RolesGuard, RecruitmentReadCapabilityGuard)
@RequireRecruitmentCapability('recruitment.application.review')
@AlsoAdmitRecruitmentCapability('recruitment.decision.record')
@AdmitsSchoolGrant(
  'recruitment.application.review',
  'recruitment.decision.record',
)
export class RecruitmentDecisionReadsController {
  constructor(private readonly service: RecruitmentPickerService) {}

  @Get(':id/decisions')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({
    summary: 'List the decisions of one application (keyset, 100 max)',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ProjectedResponse(RecruitmentDecisionPageDto)
  list(
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: RecruitmentPickerQueryDto,
    @Req() req: RoleScopedRequest,
  ): Promise<RecruitmentDecisionPageDto> {
    return this.service.decisions(recruitmentActorOf(req), id, query);
  }
}
