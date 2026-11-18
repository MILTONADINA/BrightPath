import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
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
  CreateConductPolicyVersionDto,
  DecideAppealDto,
  ConductFileAppealDto,
} from '../dto/conduct-appeal.dto';
import { requireTenantId } from '../../common/require-tenant-id';
import { requireActorId } from '../../common/require-actor-id';
import { ConductAppealService } from './conduct-appeal.service';
import { ConductAppealDecisionService } from './conduct-appeal-decision.service';
import { ConductPolicyVersionService } from './conduct-policy-version.service';
import {
  CONDUCT_MUTATION_THROTTLE,
  CONDUCT_READ_THROTTLE,
} from './conduct-throttle';

/**
 * FR-013 / FR-015 / US-60.6 / US-60.7: files and decides appeals, reads the learner
 * projection, and records versioned conduct policy. Every route is tenant-scoped
 * and the actor is server-derived; a policy with no configured window refuses.
 */
@ApiTags('Disciplinary')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('disciplinary')
@UseGuards(SupabaseGuard, RolesGuard)
export class ConductAppealController {
  constructor(
    private readonly appeals: ConductAppealService,
    private readonly decisions: ConductAppealDecisionService,
    private readonly policies: ConductPolicyVersionService,
  ) {}

  @Post('conduct-policy-versions')
  @Throttle(CONDUCT_MUTATION_THROTTLE)
  @Roles(...DISCIPLINE_MANAGE_ROLES)
  @ApiOperation({ summary: 'Record a versioned conduct policy for a school' })
  @ApiResponse({ status: 201, description: 'Policy version recorded' })
  @ApiResponse({ status: 404, description: 'School not found' })
  createPolicy(
    @Body() dto: CreateConductPolicyVersionDto,
    @Req() req: Request,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    const actorId = requireActorId(req.user?.sub);
    return this.policies.create(tenantId, actorId, dto);
  }

  @Post('hearings/:id/appeals')
  @Throttle(CONDUCT_MUTATION_THROTTLE)
  @Roles(...DISCIPLINE_MANAGE_ROLES)
  @ApiOperation({
    summary: 'File an appeal of a substantiated hearing finding',
  })
  @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
  @ApiResponse({ status: 201, description: 'Appeal filed or replayed' })
  @ApiResponse({ status: 404, description: 'Hearing not found' })
  @ApiResponse({
    status: 409,
    description: 'intent reused for another request',
  })
  @ApiResponse({
    status: 422,
    description:
      'Out of window, policy missing, channel unavailable or finding not valid',
  })
  fileAppeal(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ConductFileAppealDto,
    @Req() req: Request,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    const actorId = requireActorId(req.user?.sub);
    return this.appeals.file(tenantId, actorId, id, dto);
  }

  @Post('appeals/:id/decision')
  @Throttle(CONDUCT_MUTATION_THROTTLE)
  @Roles(...DISCIPLINE_MANAGE_ROLES)
  @ApiOperation({ summary: 'Decide a filed appeal with reasons' })
  @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
  @ApiResponse({ status: 201, description: 'Decision recorded' })
  @ApiResponse({ status: 404, description: 'Appeal not found' })
  @ApiResponse({ status: 409, description: 'Appeal already decided' })
  @ApiResponse({
    status: 422,
    description: 'Reviewer conflicted, stale, or reasons missing',
  })
  decideAppeal(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: DecideAppealDto,
    @Req() req: Request,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    const actorId = requireActorId(req.user?.sub);
    return this.decisions.decide(tenantId, actorId, id, dto);
  }

  @Get('appeals/:id')
  @Throttle(CONDUCT_READ_THROTTLE)
  @Roles(...DISCIPLINE_READ_ROLES)
  @ApiOperation({ summary: 'Read the learner projection after an appeal' })
  @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Projection with history retained' })
  @ApiResponse({ status: 404, description: 'Appeal not found' })
  appealProjection(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: Request,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    const actorId = requireActorId(req.user?.sub);
    return this.decisions.projection(tenantId, actorId, id);
  }
}
