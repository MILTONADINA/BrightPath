import { Controller, Get, Query, Req, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { PrismaService } from '../prisma/prisma.service';
import {
  AnalyticsCapabilityGuard,
  CapabilityScopedRequest,
  RequiresCapability,
} from './analytics-capability.guard';
import { SupportCueQueueQueryDto } from './dto/support-cue.dto';
import { LmsAnalyticsSupportCueLearnerPageDto } from './dto/support-cue-learner-response.dto';
import { readSupportCueLearners } from './support-cues-learners.helper';

/**
 * Feature 63 J062 (PROVISIONAL, open question 6): one learner's cues with
 * their reasons. There is no score for a child (FR-002, FR-007, O-63-1).
 */
@ApiTags('Analytics')
@ApiBearerAuth('supabase-jwt')
@Controller('analytics/support-cues')
@UseGuards(SupabaseGuard, AnalyticsCapabilityGuard)
export class SupportCuesLearnersController {
  constructor(private readonly prisma: PrismaService) {}

  @Get('learners')
  @RequiresCapability('analytics.support_cue.review')
  @ApiOperation({ summary: 'Open support cues by learner (<= 100 learners)' })
  @ApiOkResponse({ type: LmsAnalyticsSupportCueLearnerPageDto })
  @ApiResponse({ status: 403, description: 'Caller not scoped to the school' })
  listLearners(
    @Query() query: SupportCueQueueQueryDto,
    @Req() req: CapabilityScopedRequest,
  ) {
    return readSupportCueLearners(this.prisma, query, req);
  }
}
