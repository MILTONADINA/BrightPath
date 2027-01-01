import { Controller, Get, Query, Req, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { AdmitsSchoolGrant } from '../auth/role-grants/school-grant-door.helper';
import { Roles } from '../auth/roles.decorator';
import { RoleScopedRequest, RolesGuard } from '../auth/roles.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import { recruitmentActorOf } from './recruitment-actor.helper';
import {
  RecruitmentCapabilityGuard,
  RequireRecruitmentCapability,
} from './recruitment-capability.guard';
import {
  RecruitmentStaffCandidatePageDto,
  RecruitmentStaffCandidateQueryDto,
} from './recruitment-staff-candidate.dto';
import { RecruitmentStaffCandidatesService } from './recruitment-staff-candidates.service';

/** Feature 32: the picker of reviewers and declared conflicts. */
@ApiTags('Recruitment')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('recruitment/staff-candidates')
@UseGuards(SupabaseGuard, RolesGuard, RecruitmentCapabilityGuard)
@RequireRecruitmentCapability('recruitment.requisition.publish')
@AdmitsSchoolGrant('recruitment.requisition.publish')
export class RecruitmentStaffCandidatesController {
  constructor(private readonly service: RecruitmentStaffCandidatesService) {}

  @Get()
  @Roles()
  @ApiOperation({ summary: "List one school's staff by name" })
  @ApiOkResponse({ type: RecruitmentStaffCandidatePageDto })
  list(
    @Query() query: RecruitmentStaffCandidateQueryDto,
    @Req() req: RoleScopedRequest,
  ): Promise<RecruitmentStaffCandidatePageDto> {
    return this.service.list(recruitmentActorOf(req), query);
  }
}
