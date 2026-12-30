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
import type { RoleScopedRequest } from '../auth/roles.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { SupabaseGuard } from '../auth/supabase.guard';
import { recruitmentActorOf } from './recruitment-actor.helper';
import { RequireRecruitmentCapability } from './recruitment-capability.guard';
import {
  AlsoAdmitRecruitmentCapability,
  RecruitmentReadCapabilityGuard,
} from './recruitment-read-capability.guard';
import {
  RecruitmentListRequisitionsQueryDto,
  RecruitmentRequisitionPageDto,
} from './recruitment-requisition-reads.dto';
import { RecruitmentRequisitionReadsService } from './recruitment-requisition-reads.service';

/**
 * BPA-RECRUITMENT requisition list (US-32.1). Routes are relative to /api/v1.
 * Read-only; admitted by `recruitment.application.review` or
 * `recruitment.requisition.publish`, both denied until a grant source exists.
 */
@ApiTags('Recruitment')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('recruitment/requisitions')
@UseGuards(SupabaseGuard, RolesGuard, RecruitmentReadCapabilityGuard)
@RequireRecruitmentCapability('recruitment.application.review')
@AlsoAdmitRecruitmentCapability('recruitment.requisition.publish')
@AdmitsSchoolGrant(
  'recruitment.application.review',
  'recruitment.requisition.publish',
)
export class RecruitmentRequisitionReadsController {
  constructor(private readonly service: RecruitmentRequisitionReadsService) {}

  @Get()
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({
    summary:
      'List requisition versions in scope with status, draft revision and completeness checklist (keyset, at most 100)',
  })
  @ApiOkResponse({ type: RecruitmentRequisitionPageDto })
  list(
    @Query() query: RecruitmentListRequisitionsQueryDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.service.list(recruitmentActorOf(req), query);
  }
}
