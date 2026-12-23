import { Body, Controller, Post, Req, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiConflictResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import type { AuthenticatedRequest } from '../../auth/authenticated-request.interface';
import { RolesGuard } from '../../auth/roles.guard';
import { SkipRoles } from '../../auth/skip-roles.decorator';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { ProjectedResponse } from '../../common/validation/response-projection';
import { LmsLifecycleScope } from '../lms-lifecycle-scope.service';
import { LmsVersionReceiptDto } from '../lms-lifecycle.dto';
import { LmsAccessDraftService } from './access-draft.service';
import {
  LmsAccessPolicyPublishDto,
  LmsAccommodationDecisionDto,
  LmsGuardianDecisionDto,
} from './lms-access.dto';

/**
 * The requester's half of the two-person step. `requestedBy` must be the person
 * signed in; a named approver then decides exactly what was drafted.
 */
@ApiTags('LMS Access')
@ApiBearerAuth('supabase-jwt')
@ApiForbiddenResponse({ description: 'Only the requester may store a draft' })
@ApiNotFoundResponse({ description: 'Not found in this school' })
@ApiConflictResponse({ description: 'Not available, with a stable code' })
@Controller('lms/access')
@UseGuards(SupabaseGuard, RolesGuard)
export class LmsAccessDraftsController {
  constructor(
    private readonly scope: LmsLifecycleScope,
    private readonly drafts: LmsAccessDraftService,
  ) {}

  @Post('policy-drafts')
  @SkipRoles()
  @ApiOperation({ summary: 'Draft an access policy version for approval' })
  @ProjectedResponse(LmsVersionReceiptDto, { created: true })
  async draftPolicy(
    @Req() req: AuthenticatedRequest,
    @Body() dto: LmsAccessPolicyPublishDto,
  ): Promise<LmsVersionReceiptDto> {
    const { schoolId, ...input } = dto;
    return this.drafts.policy(await this.requester(req, schoolId), input);
  }

  @Post('guardian-decision-drafts')
  @SkipRoles()
  @ApiOperation({ summary: 'Draft a guardian material decision for approval' })
  @ProjectedResponse(LmsVersionReceiptDto, { created: true })
  async draftGuardian(
    @Req() req: AuthenticatedRequest,
    @Body() dto: LmsGuardianDecisionDto,
  ): Promise<LmsVersionReceiptDto> {
    const { schoolId, ...input } = dto;
    return this.drafts.guardian(await this.requester(req, schoolId), input);
  }

  @Post('accommodation-decision-drafts')
  @SkipRoles()
  @ApiOperation({
    summary: 'Draft a learner accommodation decision for approval',
  })
  @ProjectedResponse(LmsVersionReceiptDto, { created: true })
  async draftAccommodation(
    @Req() req: AuthenticatedRequest,
    @Body() dto: LmsAccommodationDecisionDto,
  ): Promise<LmsVersionReceiptDto> {
    const { schoolId, ...input } = dto;
    return this.drafts.accommodation(
      await this.requester(req, schoolId),
      input,
    );
  }

  private async requester(req: AuthenticatedRequest, schoolId: string) {
    const actor = await this.scope.resolve(req, schoolId);
    return {
      tenantId: actor.tenantId,
      organizationId: schoolId,
      userId: actor.personId,
    };
  }
}
