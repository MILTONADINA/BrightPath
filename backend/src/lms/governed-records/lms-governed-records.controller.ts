import {
  Body,
  Controller,
  Param,
  ParseEnumPipe,
  ParseUUIDPipe,
  Post,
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
import { RecentReauthGuard } from '../../auth/recent-reauth.guard';
import {
  LmsGovernedDraftGuard,
  LmsGovernedPublicationGuard,
} from './lms-governed-publication.guard';
import { SkipRoles } from '../../auth/skip-roles.decorator';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { ProjectedResponse } from '../../common/validation/response-projection';
import { LmsLifecycleScope } from '../lms-lifecycle-scope.service';
import {
  LMS_GOVERNED_FAMILIES,
  type GovernedDraftInput,
  type GovernedFamily,
} from './lms-governed-records.contract';
import {
  LmsGovernedPublishDto,
  LmsGovernedRecordViewDto,
  LmsHoldDraftDto,
  LmsQuizProofDraftDto,
  LmsRetentionPlanDraftDto,
} from './lms-governed-records.dto';
import { LmsGovernedRecordsService } from './lms-governed-records.service';

const FAMILY = new ParseEnumPipe(LMS_GOVERNED_FAMILIES);

/** Draft and publish; authority is checked by the lifecycle, not a route role. */
@ApiTags('LMS Governed Records')
@ApiBearerAuth('supabase-jwt')
@ApiForbiddenResponse({ description: 'Staff drafter or named approver needed' })
@ApiNotFoundResponse({ description: 'Not found in this school' })
@ApiConflictResponse({ description: 'Not available, with a stable code' })
@Controller('lms/governed')
@UseGuards(SupabaseGuard, RolesGuard)
export class LmsGovernedRecordsController {
  constructor(
    private readonly scope: LmsLifecycleScope,
    private readonly records: LmsGovernedRecordsService,
  ) {}

  @Post('discussion-holds/drafts')
  @UseGuards(LmsGovernedDraftGuard)
  @SkipRoles()
  @ApiOperation({ summary: 'Draft a discussion hold or its release' })
  @ProjectedResponse(LmsGovernedRecordViewDto, { created: true })
  async draftHold(
    @Req() req: AuthenticatedRequest,
    @Body() dto: LmsHoldDraftDto,
  ): Promise<LmsGovernedRecordViewDto> {
    const { contributionId, holdRef } = dto;
    return this.draft(req, 'discussion-holds', dto, {
      contributionId,
      holdRef,
    });
  }

  @Post('discussion-retention/drafts')
  @UseGuards(LmsGovernedDraftGuard)
  @SkipRoles()
  @ApiOperation({ summary: 'Draft a discussion retention plan version' })
  @ProjectedResponse(LmsGovernedRecordViewDto, { created: true })
  async draftPlan(
    @Req() req: AuthenticatedRequest,
    @Body() dto: LmsRetentionPlanDraftDto,
  ): Promise<LmsGovernedRecordViewDto> {
    const { planKey, policyRef, items } = dto;
    return this.draft(req, 'discussion-retention', dto, {
      planKey,
      policyRef,
      items,
    });
  }

  @Post('offline-quiz-proofs/drafts')
  @UseGuards(LmsGovernedDraftGuard)
  @SkipRoles()
  @ApiOperation({ summary: 'Draft an offline quiz proof receipt' })
  @ProjectedResponse(LmsGovernedRecordViewDto, { created: true })
  async draftProof(
    @Req() req: AuthenticatedRequest,
    @Body() dto: LmsQuizProofDraftDto,
  ): Promise<LmsGovernedRecordViewDto> {
    const { profileId, proofKind, receiptRef } = dto;
    return this.draft(req, 'offline-quiz-proofs', dto, {
      profileId,
      proofKind,
      receiptRef,
    });
  }

  @Post(':family/drafts/:draftId/publication')
  @UseGuards(LmsGovernedPublicationGuard, RecentReauthGuard)
  @SkipRoles()
  @ApiOperation({ summary: "Publish another person's draft" })
  @ProjectedResponse(LmsGovernedRecordViewDto, { created: true })
  async publish(
    @Req() req: AuthenticatedRequest,
    @Param('family', FAMILY) family: GovernedFamily,
    @Param('draftId', ParseUUIDPipe) draftId: string,
    @Body() dto: LmsGovernedPublishDto,
  ): Promise<LmsGovernedRecordViewDto> {
    const { schoolId, ...input } = dto;
    const actor = await this.scope.resolve(req, schoolId);
    return this.records.publish(actor, family, draftId, input);
  }

  private async draft(
    req: AuthenticatedRequest,
    family: GovernedFamily,
    dto: Omit<GovernedDraftInput, 'payload'> & { schoolId: string },
    payload: Record<string, unknown>,
  ) {
    const actor = await this.scope.teachingActor(req, dto.schoolId);
    const { intentId, baseVersion, action, reason, evidenceRef } = dto;
    return this.records.draft(actor, family, {
      intentId,
      baseVersion,
      action,
      reason,
      evidenceRef,
      payload,
    });
  }
}
