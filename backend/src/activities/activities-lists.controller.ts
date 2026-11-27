import { Controller, Get, Query, Req, UseGuards } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Request } from 'express';
import { SupabaseGuard } from '../auth/supabase.guard';
import { requireActorId } from '../common/require-actor-id';
import { requireTenantId } from '../common/require-tenant-id';
import {
  ActivityOperation,
  EffectCardinality,
  type ActivityOperationId,
} from './activities-operations';
import { ActivityOperationGuard } from './activities-operation.guard';
import { ActivitiesLeafScopeService } from './activities-leaf-scope.service';
import { ActivitiesListsService } from './activities-lists.service';
import {
  ActivityEventListPageDto,
  ActivityEventListQueryDto,
  ActivityParticipationListPageDto,
  ActivityParticipationListQueryDto,
  ActivityResultListPageDto,
  ActivityResultListQueryDto,
} from './dto/activity-lists.dto';

/**
 * Read routes of feature 03 (API Requirements: GET /activities/events,
 * /activities/participations, /activities/results). LIVE_KEYSET cursor
 * pagination, default 25, at most 100. Each route has its own read capability
 * (deny-by-default under OWNER-GRANT-001) and its own release operation id; the
 * global ReleaseAdmissionGuard and ActivityOperationGuard both run before any
 * domain read. Registered ahead of ActivitiesController so GET /activities/:id
 * does not capture these literal paths.
 */
@ApiTags('Activities')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({
  description: 'ACTIVITY.CAPABILITY.NOT_GRANTED (read capability not granted)',
})
@ApiNotFoundResponse({
  description:
    'RELEASE.OPERATION.DISABLED when the release profile does not admit the operation',
})
@ApiBadRequestResponse({
  description: 'VALIDATION.FIELD_INVALID: bad, tampered or foreign cursor',
})
@Controller('activities')
@EffectCardinality('NONE')
@UseGuards(SupabaseGuard, ActivityOperationGuard)
export class ActivitiesListsController {
  constructor(
    private readonly scope: ActivitiesLeafScopeService,
    private readonly lists: ActivitiesListsService,
  ) {}

  @Get('events')
  @ActivityOperation('ACTIVITY_EVENT_LIST')
  @ApiOperation({ summary: 'List activity events with their current version' })
  @ApiOkResponse({ type: ActivityEventListPageDto })
  async events(
    @Query() query: ActivityEventListQueryDto,
    @Req() req: Request,
  ): Promise<ActivityEventListPageDto> {
    const scope = await this.resolve(req, 'ACTIVITY_EVENT_LIST');
    return this.lists.listEvents(scope, query);
  }

  @Get('participations')
  @ActivityOperation('ACTIVITY_PARTICIPATION_LIST')
  @ApiOperation({
    summary:
      'List participation records (status only; no names or consent text)',
  })
  @ApiOkResponse({ type: ActivityParticipationListPageDto })
  async participations(
    @Query() query: ActivityParticipationListQueryDto,
    @Req() req: Request,
  ): Promise<ActivityParticipationListPageDto> {
    const scope = await this.resolve(req, 'ACTIVITY_PARTICIPATION_LIST');
    return this.lists.listParticipations(scope, query);
  }

  @Get('results')
  @ActivityOperation('ACTIVITY_RESULT_LIST')
  @ApiOperation({
    summary:
      'List private results at their current version (published flag; no rank, merit or conduct)',
  })
  @ApiOkResponse({ type: ActivityResultListPageDto })
  async results(
    @Query() query: ActivityResultListQueryDto,
    @Req() req: Request,
  ): Promise<ActivityResultListPageDto> {
    const scope = await this.resolve(req, 'ACTIVITY_RESULT_LIST');
    return this.lists.listResults(scope, query);
  }

  private resolve(req: Request, operation: ActivityOperationId) {
    const actor = requireActorId(req.user?.sub);
    return this.scope.resolve(
      requireTenantId(req.user?.tenant_id),
      actor,
      operation,
    );
  }
}
