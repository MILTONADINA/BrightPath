import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Post,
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
  RaiseParticipationContestDto,
  ReviewParticipationContestDto,
} from './dto/participation.dto';
import { ParticipationContestsService } from './participation-contests.service';

/**
 * FR-003: a contest is raised against one indicator value and reviewed by a
 * human. The school is read from the stored row (tenant-scoped) and the caller
 * must cover it; the service then predicates the same tenant and school.
 */
@ApiTags('Analytics')
@ApiBearerAuth('supabase-jwt')
@Controller('analytics/participation/contests')
@UseGuards(SupabaseGuard, AnalyticsCapabilityGuard)
export class ParticipationContestsController {
  constructor(
    private readonly contests: ParticipationContestsService,
    private readonly prisma: PrismaService,
  ) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @RequiresCapability('analytics.participation.contest.raise')
  @ApiOperation({
    summary: 'Contest an indicator value (human-reviewed, idempotent)',
  })
  @ApiResponse({ status: 201, description: 'Contest recorded or replayed' })
  @ApiResponse({ status: 403, description: 'Caller not scoped to the school' })
  @ApiResponse({
    status: 404,
    description: 'Value not found or not raisable by caller',
  })
  @ApiResponse({
    status: 409,
    description: 'Open contest exists or intent reused',
  })
  async raise(
    @Body() dto: RaiseParticipationContestDto,
    @Req() req: CapabilityScopedRequest,
  ) {
    const context = capabilityAccessContext(req);
    const value = await this.prisma.participation_indicator_values.findFirst({
      where: { id: dto.value_id, tenant_id: context.tenantId },
      select: { organization_id: true, student_id: true },
    });
    if (!value) {
      throw new NotFoundException({ code: 'PARTICIPATION.VALUE.NOT_FOUND' });
    }
    // A learner contesting their own value is authorised by the learner row
    // (profile_id) inside the store; every other caller must cover the school.
    const ownLearner = await this.prisma.students.findFirst({
      where: {
        id: value.student_id,
        tenant_id: context.tenantId,
        organization_id: value.organization_id,
        profile_id: context.userId,
        deleted_at: null,
      },
      select: { id: true },
    });
    if (!ownLearner) {
      assertScopeCoversOrganization(
        context.organizationScope,
        value.organization_id,
        'that school',
      );
    }
    return this.contests.raiseContest(
      { tenantId: context.tenantId, organizationId: value.organization_id },
      context.userId,
      { valueId: dto.value_id, reason: dto.reason, intentId: dto.intent_id },
    );
  }

  @Post(':contestId/review')
  @HttpCode(HttpStatus.OK)
  @RequiresCapability('analytics.participation.contest.review')
  @ApiOperation({
    summary: 'Record a human review outcome for an open contest',
  })
  @ApiParam({ name: 'contestId', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Review recorded' })
  @ApiResponse({ status: 403, description: 'Caller not scoped to the school' })
  @ApiResponse({ status: 404, description: 'Contest not found in scope' })
  @ApiResponse({ status: 409, description: 'Contest already closed' })
  async review(
    @Param('contestId', ParseUUIDPipe) contestId: string,
    @Body() dto: ReviewParticipationContestDto,
    @Req() req: CapabilityScopedRequest,
  ) {
    const context = capabilityAccessContext(req);
    const contest = await this.prisma.participation_contests.findFirst({
      where: { id: contestId, tenant_id: context.tenantId },
      select: { organization_id: true },
    });
    if (!contest) {
      throw new NotFoundException({ code: 'PARTICIPATION.CONTEST.NOT_FOUND' });
    }
    assertScopeCoversOrganization(
      context.organizationScope,
      contest.organization_id,
      'that school',
    );
    return this.contests.reviewContest(
      { tenantId: context.tenantId, organizationId: contest.organization_id },
      context.userId,
      contestId,
      dto.outcome,
    );
  }
}
