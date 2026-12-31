import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import {
  AnalyticsCapabilityGuard,
  CapabilityScopedRequest,
  RequiresCapability,
} from './analytics-capability.guard';
import { assertScopeCoversOrganization } from '../common/organization-scope.helper';
import { PrismaService } from '../prisma/prisma.service';
import { capabilityAccessContext } from './analytics-capability-context.helper';
import {
  ReviewSupportCueDto,
  SupportCueQueueQueryDto,
} from './dto/support-cue.dto';
import {
  LmsAnalyticsSupportCueQueuePageDto,
  LmsAnalyticsSupportCueReviewResultDto,
} from './dto/support-cue-response.dto';
import { normaliseReviewNote } from './support-cue-review-intent.helper';
import { supportCueAudience } from './support-cue-audience.helper';
import { readSupportCueReviewQueue } from './support-cues-review-queue.helper';
import { SupportCuesService } from './support-cues.service';

/**
 * FR-005: the human review queue and review outcomes for support cues. Each
 * cue is read tenant-scoped first and the caller must hold authority in its
 * school before any state change.
 */
@ApiTags('Analytics')
@ApiBearerAuth('supabase-jwt')
@Controller('analytics/support-cues')
@UseGuards(SupabaseGuard, AnalyticsCapabilityGuard)
export class SupportCuesReviewController {
  constructor(
    private readonly cues: SupportCuesService,
    private readonly prisma: PrismaService,
  ) {}

  @Get()
  @RequiresCapability('analytics.support_cue.review')
  @ApiOperation({ summary: 'Support cue review queue (spec path, <= 100)' })
  @ApiOkResponse({ type: LmsAnalyticsSupportCueQueuePageDto })
  @ApiResponse({ status: 403, description: 'Caller not scoped to the school' })
  listQueue(
    @Query() query: SupportCueQueueQueryDto,
    @Req() req: CapabilityScopedRequest,
  ) {
    return readSupportCueReviewQueue(this.cues, this.prisma, query, req);
  }

  @Get('review-queue')
  @RequiresCapability('analytics.support_cue.review')
  @ApiOperation({ summary: 'Open support cues awaiting human review (<= 100)' })
  @ApiOkResponse({ type: LmsAnalyticsSupportCueQueuePageDto })
  @ApiResponse({ status: 403, description: 'Caller not scoped to the school' })
  reviewQueue(
    @Query() query: SupportCueQueueQueryDto,
    @Req() req: CapabilityScopedRequest,
  ) {
    return readSupportCueReviewQueue(this.cues, this.prisma, query, req);
  }

  @Post(':cueId/review')
  @HttpCode(HttpStatus.OK)
  @RequiresCapability('analytics.support_cue.review')
  @ApiOperation({ summary: 'Record a human review outcome for a support cue' })
  @ApiParam({ name: 'cueId', format: 'uuid' })
  @ApiOkResponse({
    type: LmsAnalyticsSupportCueReviewResultDto,
    description: 'Review recorded, or the first result of a replayed intent',
  })
  @ApiResponse({ status: 403, description: 'Caller not scoped to the school' })
  @ApiResponse({ status: 404, description: 'Cue not found in scope' })
  @ApiResponse({
    status: 409,
    description:
      'Cue already closed by another review, or intent_id reused with a different body',
  })
  async reviewCue(
    @Param('cueId', ParseUUIDPipe) cueId: string,
    @Body() dto: ReviewSupportCueDto,
    @Req() req: CapabilityScopedRequest,
  ) {
    const context = capabilityAccessContext(req);
    const cue = await this.prisma.support_cues.findFirst({
      where: { id: cueId, tenant_id: context.tenantId },
      select: { organization_id: true, student_id: true },
    });
    if (!cue) {
      throw new NotFoundException({ code: 'SUPPORT_CUE.NOT_FOUND' });
    }
    assertScopeCoversOrganization(
      context.organizationScope,
      cue.organization_id,
      'that school',
    );
    // Before the service: it replays a recorded intent without loading the cue.
    const audience = await supportCueAudience(
      this.prisma,
      context.tenantId,
      cue.organization_id,
      req.user.sub,
    );
    if (audience !== null && !audience?.includes(cue.student_id)) {
      throw new NotFoundException({ code: 'SUPPORT_CUE.NOT_FOUND' });
    }
    return this.cues.reviewCue(
      { tenantId: context.tenantId, organizationId: cue.organization_id },
      req.user.sub,
      cueId,
      {
        intentId: dto.intent_id,
        outcome: dto.outcome,
        note: normaliseReviewNote(dto.note),
      },
      new Date(),
    );
  }
}
