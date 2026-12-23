import {
  Body,
  Controller,
  Get,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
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
import { LmsAccessPolicyService } from './access-policy.service';
import { LmsAccommodationGrantService } from './accommodation-grant.service';
import { LmsGuardianGrantService } from './guardian-grant.service';
import {
  LmsAccessPolicyPublishDto,
  LmsAccommodationDecisionDto,
  LmsAccommodationViewDto,
  LmsGuardianAccessDto,
  LmsGuardianDecisionDto,
  LmsGuardianReadQueryDto,
} from './lms-access.dto';

/**
 * Draft, publish, approve and revoke. The requester stores a draft; authority to
 * decide it is the school-named grant, not a role.
 */
@ApiTags('LMS Access')
@ApiBearerAuth('supabase-jwt')
@ApiForbiddenResponse({ description: 'Named approver required' })
@ApiNotFoundResponse({ description: 'Not found in this school' })
@ApiConflictResponse({ description: 'Not available, with a stable code' })
@Controller('lms/access')
@UseGuards(SupabaseGuard, RolesGuard)
export class LmsAccessController {
  constructor(
    private readonly scope: LmsLifecycleScope,
    private readonly policies: LmsAccessPolicyService,
    private readonly guardians: LmsGuardianGrantService,
    private readonly accommodations: LmsAccommodationGrantService,
    private readonly drafts: LmsAccessDraftService,
  ) {}

  @Post('policies')
  @SkipRoles()
  @ApiOperation({ summary: 'Draft or publish an access policy version' })
  @ProjectedResponse(LmsVersionReceiptDto, { created: true })
  async publishPolicy(
    @Req() req: AuthenticatedRequest,
    @Body() dto: LmsAccessPolicyPublishDto,
  ): Promise<LmsVersionReceiptDto> {
    const { schoolId, stage, ...input } = dto;
    const actor = await this.drafted(req, schoolId, dto.requestedBy);
    if (stage) return this.drafts.policy(actor, input);
    return this.policies.publish(actor, input);
  }

  @Post('guardian-decisions')
  @SkipRoles()
  @ApiOperation({
    summary: 'Draft, approve or revoke a guardian material grant',
  })
  @ProjectedResponse(LmsVersionReceiptDto, { created: true })
  async decideGuardian(
    @Req() req: AuthenticatedRequest,
    @Body() dto: LmsGuardianDecisionDto,
  ): Promise<LmsVersionReceiptDto> {
    const { schoolId, stage, ...input } = dto;
    const actor = await this.drafted(req, schoolId, dto.requestedBy);
    if (stage) return this.drafts.guardian(actor, input);
    return this.guardians.decide(actor, input);
  }

  @Post('accommodation-decisions')
  @SkipRoles()
  @ApiOperation({ summary: 'Draft, approve or revoke a learner accommodation' })
  @ProjectedResponse(LmsAccommodationViewDto, { created: true })
  async decideAccommodation(
    @Req() req: AuthenticatedRequest,
    @Body() dto: LmsAccommodationDecisionDto,
  ): Promise<LmsAccommodationViewDto> {
    const { schoolId, stage, ...input } = dto;
    const actor = await this.drafted(req, schoolId, dto.requestedBy);
    if (!stage) return this.accommodations.decide(actor, input);
    const draft = await this.drafts.accommodation(actor, input);
    return { ...draft, accommodationRef: null };
  }

  @Get('guardian-access')
  @SkipRoles()
  @ApiOperation({ summary: "The signed-in guardian's own current grant" })
  @ProjectedResponse(LmsGuardianAccessDto)
  async guardianAccess(
    @Req() req: AuthenticatedRequest,
    @Query() query: LmsGuardianReadQueryDto,
  ): Promise<LmsGuardianAccessDto> {
    const { schoolId, ...target } = query;
    const actor = await this.scope.resolve(req, schoolId);
    return this.guardians.authorize(
      {
        tenantId: actor.tenantId,
        organizationId: schoolId,
        userId: actor.personId,
      },
      target,
    );
  }

  private async drafted(
    req: AuthenticatedRequest,
    schoolId: string,
    requestedBy: string,
  ) {
    const actor = await this.scope.resolve(req, schoolId);
    await this.scope.requirePerson(actor.tenantId, requestedBy);
    return {
      tenantId: actor.tenantId,
      organizationId: schoolId,
      userId: actor.personId,
    };
  }
}
