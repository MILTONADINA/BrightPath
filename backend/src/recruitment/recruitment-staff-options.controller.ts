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
import {
  RecruitmentCapabilityGuard,
  RequireRecruitmentCapability,
} from './recruitment-capability.guard';
import {
  RecruitmentStaffOptionPageDto,
  RecruitmentPickerQueryDto,
} from './recruitment-picker.dto';
import { RecruitmentPickerService } from './recruitment-picker.service';

/** FR-020: the staff a requisition's reviewers are chosen from. */
@ApiTags('Recruitment')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('recruitment/schools/:organizationId/staff-options')
@UseGuards(SupabaseGuard, RolesGuard, RecruitmentCapabilityGuard)
@RequireRecruitmentCapability('recruitment.requisition.publish')
@AdmitsSchoolGrant('recruitment.requisition.publish')
export class RecruitmentStaffOptionsController {
  constructor(private readonly service: RecruitmentPickerService) {}

  @Get()
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({
    summary: 'List the current staff of one school by name (keyset, 100 max)',
  })
  @ApiParam({ name: 'organizationId', format: 'uuid' })
  @ProjectedResponse(RecruitmentStaffOptionPageDto)
  list(
    @Param('organizationId', ParseUUIDPipe) organizationId: string,
    @Query() query: RecruitmentPickerQueryDto,
    @Req() req: RoleScopedRequest,
  ): Promise<RecruitmentStaffOptionPageDto> {
    return this.service.staffOptions(
      recruitmentActorOf(req),
      organizationId,
      query,
    );
  }
}
