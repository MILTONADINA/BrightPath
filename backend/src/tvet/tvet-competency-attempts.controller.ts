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
  parseTvetUnitKey,
  tvetCompetencyRequest,
} from './competency/tvet-competency-controller.helper';
import { TvetCompetencyAttemptsService } from './competency/tvet-competency-attempts.service';
import { TvetCompetencyAccommodationsService } from './competency/tvet-competency-accommodations.service';
import { TvetCompetencyOutcomesService } from './competency/tvet-competency-outcomes.service';
import {
  TvetCompetencyApproveAccommodationDto,
  TvetCompetencyOpenAttemptDto,
  TvetCompetencyRecordOutcomeDto,
} from './dto/tvet-competency-versions.dto';

/** Feature 91: attempts, immutable component outcomes and accommodations. */
@ApiTags('TVET')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({
  description:
    'Capability not granted, assessor not qualified or not independent',
})
@ApiNotFoundResponse({ description: 'Not found in this tenant and school' })
@Controller('tvet')
@UseGuards(SupabaseGuard, RolesGuard)
export class TvetCompetencyAttemptsController {
  constructor(
    private readonly attempts: TvetCompetencyAttemptsService,
    private readonly outcomes: TvetCompetencyOutcomesService,
    private readonly accommodations: TvetCompetencyAccommodationsService,
  ) {}

  @Post('students/:studentId/units/:unitKey/attempts')
  @HttpCode(HttpStatus.CREATED)
  @Roles(...TVET_COMPETENCY_ROUTE_ROLES)
  @Throttle({ short: { limit: 30, ttl: 60000 } })
  @ApiOperation({
    summary: 'Open an assessment attempt under the reassessment policy',
  })
  @ApiParam({ name: 'studentId', format: 'uuid' })
  @ApiParam({ name: 'unitKey', type: String })
  @ApiResponse({
    status: 201,
    description:
      'The attempt (replay returns the same attempt with its outcomes)',
  })
  @ApiConflictResponse({
    description: 'COMPETENCY.ATTEMPTS_EXHAUSTED with the appeal route',
  })
  @ApiResponse({
    status: 422,
    description: 'COMPETENCY.POLICY_PRECONDITION_FAILED',
  })
  openAttempt(
    @Param('studentId', ParseUUIDPipe) studentId: string,
    @Param('unitKey') unitKey: string,
    @Body() dto: TvetCompetencyOpenAttemptDto,
    @Req() req: AuthenticatedRequest,
  ) {
    const { tenantId, actor } = tvetCompetencyRequest(req);
    return this.attempts.openAttempt(
      tenantId,
      studentId,
      parseTvetUnitKey(unitKey),
      dto,
      actor,
    );
  }

  @Post('attempts/:attemptId/components')
  @HttpCode(HttpStatus.CREATED)
  @Roles(...TVET_COMPETENCY_ROUTE_ROLES)
  @Throttle({ short: { limit: 120, ttl: 60000 } })
  @ApiOperation({
    summary: 'Record one immutable component outcome in the rule vocabulary',
  })
  @ApiParam({ name: 'attemptId', format: 'uuid' })
  @ApiResponse({ status: 201, description: 'The immutable component outcome' })
  @ApiConflictResponse({
    description: 'COMPETENCY.OUTCOME_IMMUTABLE or idempotency conflict',
  })
  @ApiResponse({
    status: 422,
    description:
      'COMPETENCY.COMPONENT_NOT_IN_RULE / ACCOMMODATION_UNAPPROVED / RULE_INVALID',
  })
  recordOutcome(
    @Param('attemptId', ParseUUIDPipe) attemptId: string,
    @Body() dto: TvetCompetencyRecordOutcomeDto,
    @Req() req: AuthenticatedRequest,
  ) {
    const { tenantId, actor } = tvetCompetencyRequest(req);
    return this.outcomes.recordOutcome(tenantId, attemptId, dto, actor);
  }

  @Post('accommodations')
  @HttpCode(HttpStatus.CREATED)
  @Roles(...TVET_COMPETENCY_ROUTE_ROLES)
  @Throttle({ short: { limit: 30, ttl: 60000 } })
  @ApiOperation({
    summary:
      'Record an approved accommodation for a learner, unit version and rule',
  })
  @ApiResponse({
    status: 201,
    description: 'The approval record (append-only)',
  })
  @ApiResponse({
    status: 422,
    description: 'COMPETENCY.ACCOMMODATION_UNAPPROVED',
  })
  approveAccommodation(
    @Body() dto: TvetCompetencyApproveAccommodationDto,
    @Req() req: AuthenticatedRequest,
  ) {
    const { tenantId, actor } = tvetCompetencyRequest(req);
    return this.accommodations.approveAccommodation(tenantId, dto, actor);
  }
}
