import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import type { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { AuthorityFieldPolicy } from '../common/security-content/authority-field.guard';
import { ProjectedResponse } from '../common/validation/response-projection';
import { PrismaService } from '../prisma/prisma.service';
import {
  CreateParticipationDefinitionDraftDto,
  ParticipationDefinitionEvidenceDto,
  ParticipationDefinitionPageQueryDto,
  ParticipationDefinitionSchoolQueryDto,
} from './dto/participation-definition.dto';
import {
  ParticipationDefinitionDraftCreatedView,
  ParticipationDefinitionDraftPageView,
  ParticipationDefinitionPublishedView,
  ParticipationDefinitionVersionPageView,
} from './dto/participation-definition-response.dto';
import { ParticipationDefinitionLifecycleService } from './participation-definition-lifecycle.service';
import {
  definitionContext,
  toDefinitionInput,
  toDraftView,
  toEvidence,
} from './participation-definition-request.helper';

/**
 * Feature 63 FR-017. No role admits these routes: the service asks whether the
 * school has named the caller. The global release guards refuse them in a
 * release runtime until they are catalogued.
 */
@ApiTags('Analytics')
@ApiBearerAuth('supabase-jwt')
@Controller('analytics/participation')
@UseGuards(SupabaseGuard)
export class ParticipationDefinitionController {
  constructor(
    private readonly lifecycle: ParticipationDefinitionLifecycleService,
    private readonly prisma: PrismaService,
  ) {}

  private context(req: AuthenticatedRequest, schoolId: string) {
    return definitionContext(this.prisma, req, schoolId);
  }

  @Post('definition-drafts')
  @AuthorityFieldPolicy({ reviewedExemptions: [] })
  @ApiOperation({ summary: 'Draft a participation indicator definition' })
  @ProjectedResponse(ParticipationDefinitionDraftCreatedView, {
    created: true,
  })
  @ApiResponse({ status: 403, description: 'No named approver, or not one' })
  @ApiResponse({ status: 404, description: 'School not found' })
  @ApiResponse({ status: 409, description: 'Intent or base conflict' })
  async draft(
    @Query() query: ParticipationDefinitionSchoolQueryDto,
    @Body() dto: CreateParticipationDefinitionDraftDto,
    @Req() req: AuthenticatedRequest,
  ) {
    const { scope, actorId } = await this.context(req, query.schoolId);
    return this.lifecycle.draft(scope, actorId, toDefinitionInput(dto));
  }

  @Post('definition-drafts/:draftId/publication')
  @AuthorityFieldPolicy({ reviewedExemptions: [] })
  @ApiOperation({ summary: 'Publish a draft as a new immutable version' })
  @ProjectedResponse(ParticipationDefinitionPublishedView, { created: true })
  @ApiResponse({ status: 403, description: 'Not an approver, or the drafter' })
  @ApiResponse({ status: 404, description: 'School or draft not found' })
  @ApiResponse({ status: 409, description: 'Intent or base conflict' })
  @ApiResponse({ status: 422, description: 'Effective start already passed' })
  async publish(
    @Param('draftId', ParseUUIDPipe) draftId: string,
    @Query() query: ParticipationDefinitionSchoolQueryDto,
    @Body() dto: ParticipationDefinitionEvidenceDto,
    @Req() req: AuthenticatedRequest,
  ) {
    const { scope, actorId } = await this.context(req, query.schoolId);
    return this.lifecycle.publish(
      scope,
      actorId,
      draftId.toLowerCase(),
      dto.intent_id,
      toEvidence(dto),
      new Date(),
    );
  }

  @Get('definition-drafts')
  @ApiOperation({ summary: 'List drafts of one school (approvers only)' })
  @ProjectedResponse(ParticipationDefinitionDraftPageView)
  @ApiResponse({ status: 403, description: 'No named approver, or not one' })
  async listDrafts(
    @Query() query: ParticipationDefinitionPageQueryDto,
    @Req() req: AuthenticatedRequest,
  ) {
    const { scope, actorId } = await this.context(req, query.schoolId);
    const page = await this.lifecycle.listDrafts(scope, actorId, query);
    return {
      pagination: 'LIVE_KEYSET' as const,
      ...page,
      data: page.data.map(toDraftView),
    };
  }

  @Get('definition-versions')
  @ApiOperation({ summary: 'List published versions of one school' })
  @ProjectedResponse(ParticipationDefinitionVersionPageView)
  @ApiResponse({ status: 403, description: 'No named approver, or not one' })
  async listVersions(
    @Query() query: ParticipationDefinitionPageQueryDto,
    @Req() req: AuthenticatedRequest,
  ) {
    const { scope, actorId } = await this.context(req, query.schoolId);
    const page = await this.lifecycle.listVersions(scope, actorId, query);
    return { pagination: 'LIVE_KEYSET' as const, ...page };
  }
}
