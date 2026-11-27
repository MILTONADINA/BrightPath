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
import {
  ACTIVITIES_MANAGER_ROLES,
  ACTIVITIES_OPERATOR_ROLES,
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
  @Roles(...ACTIVITIES_MANAGER_ROLES)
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
    assertTenantWideOrganizationScope(req.organizationScope);
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.sportsFacade.createSportsTeam(tenantId, dto);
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
