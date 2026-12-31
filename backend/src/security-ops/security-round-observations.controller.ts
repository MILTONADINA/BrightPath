import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Request,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import type { Request as ExpressRequest } from 'express';
import { SecuritySchoolScoped } from './security-school-selection.guard';
import {
  RequireSecurityCapability,
  SecurityOperationsCapabilityGuard,
} from './security-operations-capability.guard';
import { SecurityActorService } from './security-actor.service';
import { SecurityRoundObservationsService } from './security-round-observations.service';
import {
  SecurityOpsCursorQueryDto,
  SecurityOpsRoundObservationDto,
} from './dto/security-operations.dto';
import {
  SecurityRoundAssignmentPage,
  SecurityRoundObservationRecordView,
  SecurityRoundView,
} from './dto/security-operations-response.dto';

/**
 * Assigned guard rounds (US-33.2). `security.round.record` opens ONLY the
 * officer's own assignments and observations; it reads no visitor identity and
 * no incident evidence (FR-007). Completion is server-computed from provenance
 * and shown as "N of M checkpoints observed" (FR-011).
 */
@ApiTags('SecurityOps')
@ApiBearerAuth('supabase-jwt')
@Controller('security-ops')
@SecuritySchoolScoped(SecurityOperationsCapabilityGuard)
export class SecurityRoundObservationsController {
  constructor(
    private readonly actors: SecurityActorService,
    private readonly rounds: SecurityRoundObservationsService,
  ) {}

  @Get('round-assignments')
  @RequireSecurityCapability('security.round.record')
  @ApiOperation({ summary: "The caller's own round assignments" })
  @ApiResponse({
    status: 200,
    type: SecurityRoundAssignmentPage,
    description: 'Keyset page (at most 100)',
  })
  async listOwn(
    @Query() query: SecurityOpsCursorQueryDto,
    @Request() req: ExpressRequest,
  ) {
    return this.rounds.listOwnAssignments(
      await this.actors.resolve(req.user),
      query,
    );
  }

  @Get('rounds/:roundId')
  @RequireSecurityCapability('security.round.record')
  @ApiOperation({
    summary: 'An assigned round with its server-computed completion state',
  })
  @ApiResponse({
    status: 200,
    type: SecurityRoundView,
    description: 'Round view (own observations only)',
  })
  @ApiResponse({
    status: 404,
    description: 'Not assigned to you in your school',
  })
  async get(
    @Param('roundId', ParseUUIDPipe) roundId: string,
    @Request() req: ExpressRequest,
  ) {
    return this.rounds.get(await this.actors.resolve(req.user), roundId);
  }

  @Post('rounds/:roundId/observations')
  @RequireSecurityCapability('security.round.record')
  @ApiOperation({
    summary:
      'Record one checkpoint observation with capture provenance (security_round_observation.record)',
  })
  @ApiResponse({
    status: 201,
    type: SecurityRoundObservationRecordView,
    description: 'Recorded, or the duplicate reconciled',
  })
  @ApiResponse({ status: 400, description: 'SYNC.ROUND_TIME_AHEAD' })
  @ApiResponse({ status: 403, description: 'SECURITY.ROUND.NOT_ASSIGNED' })
  async record(
    @Param('roundId', ParseUUIDPipe) roundId: string,
    @Body() dto: SecurityOpsRoundObservationDto,
    @Request() req: ExpressRequest,
  ) {
    return this.rounds.record(
      await this.actors.resolve(req.user),
      roundId,
      dto,
    );
  }
}
