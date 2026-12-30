import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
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
  ApiParam,
  ApiResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import {
  TVET_COMPETENCY_ROUTE_ROLES,
  tvetCompetencyRequest,
} from './competency/tvet-competency-controller.helper';
import { TvetCompetencyAwardsService } from './competency/tvet-competency-awards.service';
import { TvetCompetencyProgressService } from './competency/tvet-competency-progress.service';
import {
  TvetCompetencyAwardDecisionDto,
  TvetCompetencyProgressQueryDto,
} from './dto/tvet-competency-versions.dto';
import {
  TvetCompetencyAwardDecisionView,
  TvetCompetencyEligibilityView,
  TvetCompetencyProgressView,
} from './dto/tvet-competency-response.dto';

/** Feature 91: truthful competency progress, award eligibility and decisions. */
@ApiTags('TVET')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({
  description: 'Capability not granted or decider not separate',
})
@ApiNotFoundResponse({ description: 'Not found in this tenant and school' })
@Controller('tvet/students/:studentId')
@UseGuards(SupabaseGuard, RolesGuard)
export class TvetCompetencyAwardsController {
  constructor(
    private readonly progress: TvetCompetencyProgressService,
    private readonly awards: TvetCompetencyAwardsService,
  ) {}

  @Get('competency-progress')
  @Roles(...TVET_COMPETENCY_ROUTE_ROLES)
  @Throttle({ short: { limit: 120, ttl: 60000 } })
  @ApiOperation({
    summary:
      'Competency projection: denominator, rule versions, per-state counts, formula',
  })
  @ApiParam({ name: 'studentId', format: 'uuid' })
  @ApiResponse({
    status: 200,
    type: TvetCompetencyProgressView,
    description: 'Progress summary with paged per-unit rows (max 100)',
  })
  getProgress(
    @Param('studentId', ParseUUIDPipe) studentId: string,
    @Query() query: TvetCompetencyProgressQueryDto,
    @Req() req: AuthenticatedRequest,
  ) {
    const { tenantId, actor } = tvetCompetencyRequest(req);
    return this.progress.progress(tenantId, studentId, query, actor);
  }

  @Get('awards/eligibility')
  @Roles(...TVET_COMPETENCY_ROUTE_ROLES)
  @Throttle({ short: { limit: 120, ttl: 60000 } })
  @ApiOperation({
    summary:
      'Award eligibility under the rule in force, or no_rule (never issues)',
  })
  @ApiParam({ name: 'studentId', format: 'uuid' })
  @ApiResponse({
    status: 200,
    type: TvetCompetencyEligibilityView,
    description: 'Eligibility evaluation',
  })
  getEligibility(
    @Param('studentId', ParseUUIDPipe) studentId: string,
    @Query() query: TvetCompetencyProgressQueryDto,
    @Req() req: AuthenticatedRequest,
  ) {
    const { tenantId, actor } = tvetCompetencyRequest(req);
    return this.progress.eligibility(tenantId, studentId, query, actor);
  }

  @Post('awards/decisions')
  @HttpCode(HttpStatus.CREATED)
  @Roles(...TVET_COMPETENCY_ROUTE_ROLES)
  @Throttle({ long: { limit: 30, ttl: 3600000 } })
  @ApiOperation({
    summary:
      'Record a human award decision; corrections and withdrawals supersede',
  })
  @ApiParam({ name: 'studentId', format: 'uuid' })
  @ApiResponse({
    status: 201,
    type: TvetCompetencyAwardDecisionView,
    description: 'The immutable decision record',
  })
  @ApiConflictResponse({
    description:
      'COMPETENCY.AWARD_NO_RULE / DECISION_STALE_BASE / RULE_VERSION_STALE',
  })
  decide(
    @Param('studentId', ParseUUIDPipe) studentId: string,
    @Body() dto: TvetCompetencyAwardDecisionDto,
    @Req() req: AuthenticatedRequest,
  ) {
    const { tenantId, actor } = tvetCompetencyRequest(req);
    return this.awards.decide(tenantId, studentId, dto, actor);
  }
}
