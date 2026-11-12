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
import { requireActorId } from '../../common/require-actor-id';
import { ConductLegalHoldService } from './conduct-legal-hold.service';
import { ConductRetentionRunService } from './conduct-retention-run.service';
import { ConductAggregateService } from './conduct-aggregate.service';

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
    private readonly runs: ConductRetentionRunService,
    private readonly aggregates: ConductAggregateService,
  ) {}

  @Post('evidence/:id/legal-holds')
  @Roles(...DISCIPLINE_MANAGE_ROLES)
  @ApiOperation({
    summary: 'Place an append-only legal hold on an evidence item',
  })
  @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
  @ApiResponse({ status: 201, description: 'Hold placed or replayed' })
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
  @Roles(...DISCIPLINE_MANAGE_ROLES)
  @ApiOperation({
    summary: 'Execute one reviewed retention plan with a state per copy',
  })
  @ApiResponse({ status: 201, description: 'Run recorded or replayed' })
  @ApiResponse({
    status: 403,
    description: 'Retention operator capability required',
  })
  @ApiResponse({ status: 404, description: 'School or evidence not found' })
  @ApiResponse({
    status: 409,
    description: 'intent reused for another request',
  })
  @ApiResponse({
    status: 422,
    description: 'POLICY_MISSING, SEPARATION_VIOLATION or RETENTION_HELD',
  })
  executeRun(@Body() dto: ExecuteRetentionPlanDto, @Req() req: Request) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    const actorId = requireActorId(req.user?.sub);
    return this.runs.execute(tenantId, actorId, dto);
  }

  @Get('conduct/aggregates/learner-status')
  @Roles(...DISCIPLINE_READ_ROLES)
  @ApiOperation({
    summary: 'Learner-status aggregate with small-cell suppression',
  })
  @ApiResponse({ status: 200, description: 'Suppressed cells' })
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
