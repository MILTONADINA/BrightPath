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
  ConductProtectiveMeasureListQueryDto,
  CreateProtectiveMeasureDto,
} from '../dto/conduct-protective-measure.dto';
import { requireTenantId } from '../../common/require-tenant-id';
import { requireActorId } from '../../common/require-actor-id';
import { ConductProtectiveMeasureService } from './conduct-protective-measure.service';
import {
  CONDUCT_MUTATION_THROTTLE,
  CONDUCT_READ_THROTTLE,
} from './conduct-throttle';
import {
  ConductProtectiveMeasureRecordView,
  ConductProtectiveMeasureReviewedView,
} from '../dto/conduct-response.dto';

/**
 * FR-002 / US-60.2: records, lists and escalates emergency protective measures.
 * They are separate from findings and sanctions and never appear in those lists.
 */
@ApiTags('Disciplinary')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('disciplinary')
@UseGuards(SupabaseGuard, RolesGuard)
export class ConductProtectiveMeasureController {
  constructor(private readonly measures: ConductProtectiveMeasureService) {}

  @Post('incidents/:id/protective-measures')
  @Throttle(CONDUCT_MUTATION_THROTTLE)
  @Roles(...DISCIPLINE_MANAGE_ROLES)
  @ApiOperation({ summary: 'Record an emergency protective measure' })
  @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
  @ApiResponse({
    status: 201,
    type: ConductProtectiveMeasureRecordView,
    description: 'Measure recorded or replayed',
  })
  @ApiResponse({
    status: 403,
    description: 'Actor holds no safety capability for the learner school',
  })
  @ApiResponse({
    status: 404,
    description: 'Incident not found, or learner is outside the actor school',
  })
  @ApiResponse({
    status: 409,
    description: 'intent reused for another request',
  })
  @ApiResponse({
    status: 422,
    description: 'Measure outside protective policy',
  })
  record(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CreateProtectiveMeasureDto,
    @Req() req: Request,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    const actorId = requireActorId(req.user?.sub);
    return this.measures.record(tenantId, actorId, id, dto);
  }

  @Get('incidents/:id/protective-measures')
  @Throttle(CONDUCT_READ_THROTTLE)
  @Roles(...DISCIPLINE_READ_ROLES)
  @ApiOperation({ summary: 'List protective measures for one incident' })
  @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
  @ApiResponse({
    status: 200,
    type: ConductProtectiveMeasureReviewedView,
    isArray: true,
    description: 'Measures with escalation status',
  })
  @ApiResponse({ status: 404, description: 'Incident not found' })
  listForIncident(
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: ConductProtectiveMeasureListQueryDto,
    @Req() req: Request,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    const actorId = requireActorId(req.user?.sub);
    return this.measures.listForIncident(
      tenantId,
      actorId,
      id,
      query.limit ?? 50,
    );
  }

  @Get('protective-measures/escalations')
  @Throttle(CONDUCT_READ_THROTTLE)
  @Roles(...DISCIPLINE_READ_ROLES)
  @ApiOperation({
    summary: 'List measures whose review is overdue or that have expired',
  })
  @ApiResponse({
    status: 200,
    type: ConductProtectiveMeasureReviewedView,
    isArray: true,
    description: 'Measures needing independent review',
  })
  escalations(@Req() req: Request) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    const actorId = requireActorId(req.user?.sub);
    return this.measures.escalations(tenantId, actorId);
  }
}
