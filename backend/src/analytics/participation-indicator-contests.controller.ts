import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiOperation,
  ApiParam,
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
import { capabilityAccessContext } from './analytics-capability-context.helper';
import {
  LmsAnalyticsContestCreatedDto,
  LmsAnalyticsIndicatorContestDto,
} from './dto/participation.dto';
import { raiseContestForValue } from './participation-contest-raise.helper';
import { ParticipationContestsService } from './participation-contests.service';

/**
 * FR-003, spec API table: POST /analytics/participation/indicators/:valueId/contests
 * with `{ intent_id, reason }`. Same capability, scope and idempotency as
 * POST /analytics/participation/contests; the value id comes from the route.
 * A contest never changes marks, attendance or enrolment.
 */
@ApiTags('Analytics')
@ApiBearerAuth('supabase-jwt')
@Controller('analytics/participation/indicators')
@UseGuards(SupabaseGuard, AnalyticsCapabilityGuard)
export class ParticipationIndicatorContestsController {
  constructor(
    private readonly contests: ParticipationContestsService,
    private readonly prisma: PrismaService,
  ) {}

  @Post(':valueId/contests')
  @HttpCode(HttpStatus.CREATED)
  @RequiresCapability('analytics.participation.contest.raise')
  @ApiOperation({
    summary:
      'Contest an indicator value (spec path, human-reviewed, idempotent)',
  })
  @ApiParam({ name: 'valueId', format: 'uuid' })
  @ApiCreatedResponse({
    type: LmsAnalyticsContestCreatedDto,
    description: 'Contest recorded or replayed',
  })
  @ApiResponse({ status: 403, description: 'Caller not scoped to the school' })
  @ApiResponse({
    status: 404,
    description: 'Value not found or not raisable by caller',
  })
  @ApiResponse({
    status: 409,
    description: 'Open contest exists or intent reused',
  })
  raise(
    @Param('valueId', ParseUUIDPipe) valueId: string,
    @Body() dto: LmsAnalyticsIndicatorContestDto,
    @Req() req: CapabilityScopedRequest,
  ): Promise<LmsAnalyticsContestCreatedDto> {
    return raiseContestForValue(
      this.prisma,
      this.contests,
      capabilityAccessContext(req),
      { valueId, reason: dto.reason, intentId: dto.intent_id },
    );
  }
}
