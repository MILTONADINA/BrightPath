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
  ApiForbiddenResponse,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { Request } from 'express';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { RolesGuard } from '../../auth/roles.guard';
import { Roles } from '../../auth/roles.decorator';
import {
  DISCIPLINE_MANAGE_ROLES,
  DISCIPLINE_READ_ROLES,
} from '../disciplinary-access';
import {
  AggregateQueryDto,
  ExecuteRetentionPlanDto,
  PlaceLegalHoldDto,
} from '../dto/conduct-retention.dto';
import { requireTenantId } from '../../common/require-tenant-id';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import { requireActorId } from '../../common/require-actor-id';
import { ConductLegalHoldService } from './conduct-legal-hold.service';
import { ConductAggregateService } from './conduct-aggregate.service';
import {
  CONDUCT_MUTATION_THROTTLE,
  CONDUCT_READ_THROTTLE,
} from './conduct-throttle';
import {
  ConductLearnerStatusAggregateView,
  ConductLegalHoldView,
} from '../dto/conduct-response.dto';

/**
 * FR-014 / US-60.8: legal holds, reviewed retention-plan execution and
 * small-cell-suppressed aggregates. The actor is server-derived; the school is
 * checked against the caller's authority (ADR-006) on every route.
 */
@ApiTags('Disciplinary')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('disciplinary')
@UseGuards(SupabaseGuard, RolesGuard)
export class ConductRetentionController {
  constructor(
    private readonly holds: ConductLegalHoldService,
    private readonly aggregates: ConductAggregateService,
  ) {}

  @Post('evidence/:id/legal-holds')
  @Throttle(CONDUCT_MUTATION_THROTTLE)
  @Roles(...DISCIPLINE_MANAGE_ROLES)
  @ApiOperation({
    summary: 'Place an append-only legal hold on an evidence item',
  })
  @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
  @ApiResponse({
    status: 201,
    type: ConductLegalHoldView,
    description: 'Hold placed or replayed',
  })
  @ApiResponse({ status: 404, description: 'Evidence not found' })
  @ApiResponse({
    status: 409,
    description: 'intent reused for another request',
  })
  placeHold(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: PlaceLegalHoldDto,
    @Req() req: Request,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    const actorId = requireActorId(req.user?.sub);
    return this.holds.place(tenantId, actorId, id, dto);
  }

  @Post('conduct/retention-runs')
  @Throttle(CONDUCT_MUTATION_THROTTLE)
  @Roles(...DISCIPLINE_MANAGE_ROLES)
  @ApiOperation({
    summary: 'Execute one reviewed retention plan with a state per copy',
  })
  // No 2xx is published: the handler refuses before any read (below), and
  // feature 60 names only a "per-copy result list" with no fields, so there
  // is no success body to publish until the single-run guard exists.
  @ApiResponse({
    status: 503,
    description:
      'CONDUCT.RETENTION.CONCURRENCY_UNAVAILABLE: disabled until a per-tenant single-run guard exists',
  })
  executeRun(@Body() _dto: ExecuteRetentionPlanDto, @Req() req: Request) {
    requireTenantId(req.user?.tenant_id);
    requireActorId(req.user?.sub);
    // Feature 60 API Requirements: retention execution admits 1 concurrent run
    // per tenant. The shared throttler meters rates, not concurrency, and no
    // serverless-safe per-tenant lease exists, so the operation stays disabled
    // (deny by default) before any read or effect.
    throw new DomainException(
      ErrorCode.CONDUCT_RETENTION_CONCURRENCY_UNAVAILABLE,
      'Retention execution is disabled until a per-tenant single-run guard exists',
    );
  }

  @Get('conduct/aggregates/learner-status')
  @Throttle(CONDUCT_READ_THROTTLE)
  @Roles(...DISCIPLINE_READ_ROLES)
  @ApiOperation({
    summary: 'Learner-status aggregate with small-cell suppression',
  })
  @ApiResponse({
    status: 200,
    type: ConductLearnerStatusAggregateView,
    description: 'Suppressed cells',
  })
  @ApiResponse({ status: 404, description: 'School not found' })
  @ApiResponse({
    status: 422,
    description: 'POLICY_MISSING: no aggregate threshold configured',
  })
  learnerStatus(@Query() query: AggregateQueryDto, @Req() req: Request) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    const actorId = requireActorId(req.user?.sub);
    return this.aggregates.learnerStatusCells(
      tenantId,
      actorId,
      query.organization_id,
    );
  }
}
