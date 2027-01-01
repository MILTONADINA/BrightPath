import {
  Body,
  Controller,
  Get,
  Param,
  ParseEnumPipe,
  ParseUUIDPipe,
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
import type { AuthenticatedRequest } from '../../../auth/authenticated-request.interface';
import { RolesGuard } from '../../../auth/roles.guard';
import { SkipRoles } from '../../../auth/skip-roles.decorator';
import { SupabaseGuard } from '../../../auth/supabase.guard';
import { ProjectedResponse } from '../../../common/validation/response-projection';
import { LmsGovernedDraftGuard } from '../../governed-records/lms-governed-publication.guard';
import { LMS_APPROVER_FAMILIES } from '../../lms-approver-families';
import { LmsLifecycleScope } from '../../lms-lifecycle-scope.service';
import { PUBLISHABLE_GOVERNANCE_FAMILIES } from '../lms-policy.dto';
import {
  LmsPolicyDraftDto,
  LmsPolicyDraftListQueryDto,
  LmsPolicyDraftPageDto,
  LmsPolicyDraftViewDto,
  LmsPolicyReturnDto,
} from './lms-policy-draft.dto';
import {
  LmsPolicyDrafts,
  type DraftFamily,
} from './lms-policy-drafts.service';
import {
  LmsPolicyApproverGuard,
  provenRefusal,
} from './lms-policy-approver.guard';

const FAMILY = new ParseEnumPipe(PUBLISHABLE_GOVERNANCE_FAMILIES);

/** Draft a governed version and return one with a reason. */
@ApiTags('LMS Governance')
@ApiBearerAuth('supabase-jwt')
@ApiForbiddenResponse({ description: 'Staff drafter or named approver needed' })
@ApiNotFoundResponse({ description: 'Not found in this school' })
@ApiConflictResponse({ description: 'Not available, with a stable code' })
@Controller('lms/policy/:family')
@UseGuards(SupabaseGuard, RolesGuard)
export class LmsPolicyDraftsController {
  constructor(
    private readonly scope: LmsLifecycleScope,
    private readonly drafts: LmsPolicyDrafts,
  ) {}

  @Get('drafts')
  @SkipRoles()
  @ApiOperation({ summary: "One's own drafts, or the draft waiting for one" })
  @ProjectedResponse(LmsPolicyDraftPageDto)
  async list(
    @Req() req: AuthenticatedRequest,
    @Param('family', FAMILY) family: DraftFamily,
    @Query() query: LmsPolicyDraftListQueryDto,
  ): Promise<LmsPolicyDraftPageDto> {
    if (query.view === 'mine') {
      const author = await this.scope.teachingActor(req, query.schoolId);
      return this.drafts.mine(author, family, query.before);
    }
    const approver = await this.scope.governanceReader(
      req,
      query.schoolId,
      LMS_APPROVER_FAMILIES[family],
    );
    return this.drafts.waiting(approver, family);
  }

  @Post('drafts')
  @UseGuards(LmsGovernedDraftGuard)
  @SkipRoles()
  @ApiOperation({ summary: 'Store a draft for the named approver' })
  @ProjectedResponse(LmsPolicyDraftViewDto, { created: true })
  async draft(
    @Req() req: AuthenticatedRequest,
    @Param('family', FAMILY) family: DraftFamily,
    @Body() dto: LmsPolicyDraftDto,
  ): Promise<LmsPolicyDraftViewDto> {
    const { schoolId, ...input } = dto;
    return provenRefusal(async () => {
      const actor = await this.scope.teachingActor(req, schoolId);
      return this.drafts.draft(actor, family, input);
    });
  }

  @Post('drafts/:draftId/return')
  @UseGuards(LmsPolicyApproverGuard)
  @SkipRoles()
  @ApiOperation({ summary: "Return another person's draft with a reason" })
  @ProjectedResponse(LmsPolicyDraftViewDto, { created: true })
  async sendBack(
    @Req() req: AuthenticatedRequest,
    @Param('family', FAMILY) family: DraftFamily,
    @Param('draftId', ParseUUIDPipe) draftId: string,
    @Body() dto: LmsPolicyReturnDto,
  ): Promise<LmsPolicyDraftViewDto> {
    const { schoolId, ...input } = dto;
    return provenRefusal(async () => {
      const actor = await this.scope.resolve(req, schoolId);
      return this.drafts.sendBack(
        actor,
        family,
        draftId,
        input,
        req.user?.sessionId,
      );
    });
  }
}
