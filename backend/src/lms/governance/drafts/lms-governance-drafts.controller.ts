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
import { PUBLISHABLE_GOVERNANCE_FAMILIES } from '../lms-governance.dto';
import {
  LmsGovernanceDraftDto,
  LmsGovernanceDraftListQueryDto,
  LmsGovernanceDraftPageDto,
  LmsGovernanceDraftViewDto,
  LmsGovernanceReturnDto,
} from './lms-governance-draft.dto';
import {
  LmsGovernanceDrafts,
  type DraftFamily,
} from './lms-governance-drafts.service';
import {
  LmsGovernanceApproverGuard,
  provenRefusal,
} from './lms-governance-approver.guard';

const FAMILY = new ParseEnumPipe(PUBLISHABLE_GOVERNANCE_FAMILIES);

/** Draft a governed version and return one with a reason. */
@ApiTags('LMS Governance')
@ApiBearerAuth('supabase-jwt')
@ApiForbiddenResponse({ description: 'Staff drafter or named approver needed' })
@ApiNotFoundResponse({ description: 'Not found in this school' })
@ApiConflictResponse({ description: 'Not available, with a stable code' })
@Controller('lms/governance/:family')
@UseGuards(SupabaseGuard, RolesGuard)
export class LmsGovernanceDraftsController {
  constructor(
    private readonly scope: LmsLifecycleScope,
    private readonly drafts: LmsGovernanceDrafts,
  ) {}

  @Get('drafts')
  @SkipRoles()
  @ApiOperation({ summary: "One's own drafts, or the draft waiting for one" })
  @ProjectedResponse(LmsGovernanceDraftPageDto)
  async list(
    @Req() req: AuthenticatedRequest,
    @Param('family', FAMILY) family: DraftFamily,
    @Query() query: LmsGovernanceDraftListQueryDto,
  ): Promise<LmsGovernanceDraftPageDto> {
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
  @ProjectedResponse(LmsGovernanceDraftViewDto, { created: true })
  async draft(
    @Req() req: AuthenticatedRequest,
    @Param('family', FAMILY) family: DraftFamily,
    @Body() dto: LmsGovernanceDraftDto,
  ): Promise<LmsGovernanceDraftViewDto> {
    const { schoolId, ...input } = dto;
    return provenRefusal(async () => {
      const actor = await this.scope.teachingActor(req, schoolId);
      return this.drafts.draft(actor, family, input);
    });
  }

  @Post('drafts/:draftId/return')
  @UseGuards(LmsGovernanceApproverGuard)
  @SkipRoles()
  @ApiOperation({ summary: "Return another person's draft with a reason" })
  @ProjectedResponse(LmsGovernanceDraftViewDto, { created: true })
  async sendBack(
    @Req() req: AuthenticatedRequest,
    @Param('family', FAMILY) family: DraftFamily,
    @Param('draftId', ParseUUIDPipe) draftId: string,
    @Body() dto: LmsGovernanceReturnDto,
  ): Promise<LmsGovernanceDraftViewDto> {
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
