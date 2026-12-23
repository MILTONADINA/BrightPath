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
import { LmsAccessPolicyService } from './access-policy.service';
import { LmsAccommodationGrantService } from './accommodation-grant.service';
import { LmsGuardianGrantService } from './guardian-grant.service';
import { LmsAccessDrafts } from './lms-access-drafts.service';
import {
  accommodationProposal,
  guardianProposal,
  policyProposal,
} from './lms-access-proposals.helper';
import {
  LmsAccessPolicyPublishDto,
  LmsAccessReceiptDto,
  LmsAccommodationDecisionDto,
  LmsAccommodationReceiptDto,
  LmsGuardianAccessDto,
  LmsGuardianDecisionDto,
  LmsGuardianReadQueryDto,
} from './lms-access.dto';

/**
 * Publish, approve and revoke in two signed-in steps (FR-009.c); authority to
 * publish is the school-named grant, not a role.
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
    private readonly drafts: LmsAccessDrafts,
  ) {}

  @Post('policies')
  @SkipRoles()
  @ApiOperation({ summary: 'Draft, or publish a drafted, access policy' })
  @ProjectedResponse(LmsAccessReceiptDto, { created: true })
  async publishPolicy(
    @Req() req: AuthenticatedRequest,
    @Body() dto: LmsAccessPolicyPublishDto,
  ): Promise<LmsAccessReceiptDto> {
    const { schoolId, draftId, ...input } = dto;
    const actor = await this.actor(req, schoolId);
    return this.drafts.twoPerson(
      actor,
      policyProposal(input),
      draftId,
      (requestedBy) => this.policies.publish(actor, { ...input, requestedBy }),
    );
  }

  @Post('guardian-decisions')
  @SkipRoles()
  @ApiOperation({ summary: 'Draft, or decide a drafted, guardian grant' })
  @ProjectedResponse(LmsAccessReceiptDto, { created: true })
  async decideGuardian(
    @Req() req: AuthenticatedRequest,
    @Body() dto: LmsGuardianDecisionDto,
  ): Promise<LmsAccessReceiptDto> {
    const { schoolId, draftId, ...input } = dto;
    const actor = await this.actor(req, schoolId);
    return this.drafts.twoPerson(
      actor,
      guardianProposal(input),
      draftId,
      (requestedBy) => this.guardians.decide(actor, { ...input, requestedBy }),
    );
  }

  @Post('accommodation-decisions')
  @SkipRoles()
  @ApiOperation({ summary: 'Draft, or decide a drafted, accommodation' })
  @ProjectedResponse(LmsAccommodationReceiptDto, { created: true })
  async decideAccommodation(
    @Req() req: AuthenticatedRequest,
    @Body() dto: LmsAccommodationDecisionDto,
  ): Promise<LmsAccommodationReceiptDto> {
    const { schoolId, draftId, ...input } = dto;
    const actor = await this.actor(req, schoolId);
    return this.drafts.twoPerson(
      actor,
      accommodationProposal(input),
      draftId,
      (requestedBy) =>
        this.accommodations.decide(actor, { ...input, requestedBy }),
    );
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

  private async actor(req: AuthenticatedRequest, schoolId: string) {
    const actor = await this.scope.resolve(req, schoolId);
    return {
      tenantId: actor.tenantId,
      organizationId: schoolId,
      userId: actor.personId,
    };
  }
}
