import {
  Controller,
  Post,
  Patch,
  Body,
  Param,
  UseGuards,
  Req,
  ParseUUIDPipe,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiParam,
  ApiBearerAuth,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
  ApiCreatedResponse,
  ApiOkResponse,
} from '@nestjs/swagger';
import { ActivitiesSportsFacadeService } from './activities-sports-facade.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { AdmitsSchoolGrant } from '../auth/role-grants/school-grant-door.helper';
import { schoolGrantActor } from '../common/school-grant-actor.helper';
import {
  ACTIVITIES_OPERATOR_ROLES,
  SPORTS_TEAM_MANAGE_CAPABILITY,
} from './activities-access';
import {
  CreateSportsTeamDto,
  CreateSportsEventDto,
  UpdateSportsEventDto,
} from './dto/activities.dto';
import {
  ActivitiesSportsEventViewDto,
  ActivitiesSportsTeamViewDto,
} from './dto/activities-sports-response.dto';
import { assertTenantWideOrganizationScope } from '../common/organization-scope.helper';
import { requireTenantId } from '../common/require-tenant-id';
import { EffectCardinality } from './activities-operations';

/**
 * Sports team and event writes, split from ActivitiesSportsController to keep
 * that controller under the 150-line cap. Route paths, guards and roles are
 * unchanged.
 */
@ApiTags('Activities')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('activities')
@EffectCardinality('ZERO_OR_ONE')
@UseGuards(SupabaseGuard, RolesGuard)
export class ActivitiesSportsWritesController {
  constructor(private readonly sportsFacade: ActivitiesSportsFacadeService) {}

  @Post('sports/teams')
  @AdmitsSchoolGrant(SPORTS_TEAM_MANAGE_CAPABILITY)
  @ApiOperation({
    summary: 'Create a sports team',
    // INV-CONTRACT-032: keep the released operationId (generated clients name methods from it)
    operationId: 'ActivitiesSportsController_createSportsTeam',
  })
  @ApiCreatedResponse({ type: ActivitiesSportsTeamViewDto })
  createSportsTeam(
    @Body() dto: CreateSportsTeamDto,
    @Req() req: RoleScopedRequest,
  ): Promise<ActivitiesSportsTeamViewDto> {
    // FR-024: the stored school grant is the authority; the role label alone
    // admits nothing, and the handler reads only the admitted actor.
    const actor = schoolGrantActor(req);
    return this.sportsFacade.createSportsTeam(
      { tenantId: actor.tenantId, userId: actor.userId },
      dto,
    );
  }

  @Post('sports/events')
  @Roles(...ACTIVITIES_OPERATOR_ROLES)
  @ApiOperation({
    summary: 'Create a sports event',
    // INV-CONTRACT-032: keep the released operationId (generated clients name methods from it)
    operationId: 'ActivitiesSportsController_createSportsEvent',
  })
  @ApiCreatedResponse({ type: ActivitiesSportsEventViewDto })
  createSportsEvent(
    @Body() dto: CreateSportsEventDto,
    @Req() req: RoleScopedRequest,
  ): Promise<ActivitiesSportsEventViewDto> {
    assertTenantWideOrganizationScope(req.organizationScope);
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.sportsFacade.createSportsEvent(tenantId, dto);
  }

  @Patch('sports/events/:id')
  @Roles(...ACTIVITIES_OPERATOR_ROLES)
  @ApiOperation({
    summary: 'Update a sports event result/score',
    // INV-CONTRACT-032: keep the released operationId (generated clients name methods from it)
    operationId: 'ActivitiesSportsController_updateSportsEvent',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOkResponse({ type: ActivitiesSportsEventViewDto })
  updateSportsEvent(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateSportsEventDto,
    @Req() req: RoleScopedRequest,
  ): Promise<ActivitiesSportsEventViewDto> {
    assertTenantWideOrganizationScope(req.organizationScope);
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.sportsFacade.updateSportsEvent(id, tenantId, dto);
  }
}
