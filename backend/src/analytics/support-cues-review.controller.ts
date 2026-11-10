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

  @Get('review-queue')
  @RequiresCapability('analytics.support_cue.review')
  @ApiOperation({ summary: 'Open support cues awaiting human review (<= 100)' })
  @ApiResponse({ status: 200, description: 'Review queue page' })
  @ApiResponse({ status: 403, description: 'Caller not scoped to the school' })
  async reviewQueue(
    @Query() query: SupportCueQueueQueryDto,
    @Req() req: CapabilityScopedRequest,
  ) {
    const context = capabilityAccessContext(req);
    assertScopeCoversOrganization(
      context.organizationScope,
      query.organization_id,
      'that school',
    );
    return this.cues.listReviewQueue(
      { tenantId: context.tenantId, organizationId: query.organization_id },
      req.user.sub,
      query.cursor ?? null,
      query.limit ?? 50,
    );
  }

  @Post(':cueId/review')
  @HttpCode(HttpStatus.OK)
  @RequiresCapability('analytics.support_cue.review')
  @ApiOperation({ summary: 'Record a human review outcome for a support cue' })
  @ApiParam({ name: 'cueId', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Review recorded' })
  @ApiResponse({ status: 403, description: 'Caller not scoped to the school' })
  @ApiResponse({ status: 404, description: 'Cue not found in scope' })
  @ApiResponse({
    status: 409,
    description: 'Cue already closed by another review',
  })
  async reviewCue(
    @Param('cueId', ParseUUIDPipe) cueId: string,
    @Body() dto: ReviewSupportCueDto,
    @Req() req: CapabilityScopedRequest,
  ) {
    const context = capabilityAccessContext(req);
    const cue = await this.prisma.support_cues.findFirst({
      where: { id: cueId, tenant_id: context.tenantId },
      select: { organization_id: true },
    });
    if (!cue) {
      throw new NotFoundException({ code: 'SUPPORT_CUE.NOT_FOUND' });
    }
    assertScopeCoversOrganization(
      context.organizationScope,
      cue.organization_id,
      'that school',
    );
    return this.cues.reviewCue(
      { tenantId: context.tenantId, organizationId: cue.organization_id },
      req.user.sub,
      cueId,
      dto.outcome,
      new Date(),
    );
  }
}
