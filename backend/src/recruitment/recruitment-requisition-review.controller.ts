import {
  Controller,
  Get,
  Param,
  ParseIntPipe,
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
  ApiQuery,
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
import { RecruitmentRequisitionReviewService } from './recruitment-requisition-review.service';
import {
  RecruitmentRequisitionChecklistDto,
  RecruitmentRequisitionReviewStatusDto,
} from './recruitment-requisition-response.dto';

/**
 * BPA-RECRUITMENT requisition review reads (FR-007, FR-009). Routes are
 * relative to /api/v1. Read-only; they never publish or edit.
 */
@ApiTags('Recruitment')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('recruitment/requisitions')
@UseGuards(SupabaseGuard, RolesGuard, RecruitmentCapabilityGuard)
@RequireRecruitmentCapability('recruitment.requisition.publish')
@AdmitsSchoolGrant('recruitment.requisition.publish')
export class RecruitmentRequisitionReviewController {
  constructor(private readonly service: RecruitmentRequisitionReviewService) {}

  @Get(':id/checklist')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({
    summary:
      'Completeness checklist of a requisition version: every missing part, and whether it can be published (FR-007)',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOkResponse({ type: RecruitmentRequisitionChecklistDto })
  checklist(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: RoleScopedRequest,
  ): Promise<RecruitmentRequisitionChecklistDto> {
    return this.service.checklist(recruitmentActorOf(req), id);
  }

  @Get(':id/review-status')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({
    summary:
      'Whether a review of an earlier draft revision is still valid; an edit invalidates it (FR-009)',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiQuery({ name: 'reviewed_revision', type: Number, minimum: 1 })
  @ApiOkResponse({ type: RecruitmentRequisitionReviewStatusDto })
  reviewStatus(
    @Param('id', ParseUUIDPipe) id: string,
    @Query('reviewed_revision', ParseIntPipe) reviewedRevision: number,
    @Req() req: RoleScopedRequest,
  ): Promise<RecruitmentRequisitionReviewStatusDto> {
    return this.service.reviewStatus(
      recruitmentActorOf(req),
      id,
      reviewedRevision,
    );
  }
}
