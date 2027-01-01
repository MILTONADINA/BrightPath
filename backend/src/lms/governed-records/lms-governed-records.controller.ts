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
import { RolesGuard } from '../../auth/roles.guard';
import { SkipRoles } from '../../auth/skip-roles.decorator';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { ProjectedResponse } from '../../common/validation/response-projection';
import type { GovernedRequest } from './lms-governed-authority';
import {
  LMS_GOVERNED_FAMILIES,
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

/**
 * Draft and publish. No route role decides: the lifecycle reads the named
 * capability or the named approver inside the writing transaction.
 */
@ApiTags('LMS Governed Records')
@ApiBearerAuth('supabase-jwt')
@ApiForbiddenResponse({ description: 'Named drafter or approver needed' })
@ApiNotFoundResponse({ description: 'Not found in this school' })
@ApiConflictResponse({ description: 'Not available, with a stable code' })
@Controller('lms/governed')
@UseGuards(SupabaseGuard, RolesGuard)
export class LmsGovernedRecordsController {
  constructor(private readonly records: LmsGovernedRecordsService) {}

  @Post('discussion-holds/drafts')
  @SkipRoles()
  @ApiOperation({ summary: 'Draft a discussion hold or its release' })
  @ProjectedResponse(LmsGovernedRecordViewDto, { created: true })
  async draftHold(
    @Req() req: GovernedRequest,
    @Body() dto: LmsHoldDraftDto,
  ): Promise<LmsGovernedRecordViewDto> {
    return this.records.draft(req, 'discussion-holds', dto);
  }

  @Post('discussion-retention/drafts')
  @SkipRoles()
  @ApiOperation({ summary: 'Draft a discussion retention plan version' })
  @ProjectedResponse(LmsGovernedRecordViewDto, { created: true })
  async draftPlan(
    @Req() req: GovernedRequest,
    @Body() dto: LmsRetentionPlanDraftDto,
  ): Promise<LmsGovernedRecordViewDto> {
    return this.records.draft(req, 'discussion-retention', dto);
  }

  @Post('offline-quiz-proofs/drafts')
  @SkipRoles()
  @ApiOperation({ summary: 'Draft an offline quiz proof receipt' })
  @ProjectedResponse(LmsGovernedRecordViewDto, { created: true })
  async draftProof(
    @Req() req: GovernedRequest,
    @Body() dto: LmsQuizProofDraftDto,
  ): Promise<LmsGovernedRecordViewDto> {
    return this.records.draft(req, 'offline-quiz-proofs', dto);
  }

  @Post(':family/drafts/:draftId/publication')
  @SkipRoles()
  @ApiOperation({ summary: "Publish another person's draft" })
  @ProjectedResponse(LmsGovernedRecordViewDto, { created: true })
  async publish(
    @Req() req: GovernedRequest,
    @Param('family', FAMILY) family: GovernedFamily,
    @Param('draftId', ParseUUIDPipe) draftId: string,
    @Body() dto: LmsGovernedPublishDto,
  ): Promise<LmsGovernedRecordViewDto> {
    return this.records.publish(req, family, draftId, dto);
  }
}
