import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  Query,
  UseGuards,
  Req,
  ParseUUIDPipe,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiParam,
  ApiBearerAuth,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import { Request } from 'express';
import { ActivitiesService } from './activities.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import {
  ACTIVITIES_OPERATOR_ROLES,
  ACTIVITIES_READ_ROLES,
} from './activities-access';
import {
  CreateActivityDto,
  UpdateActivityDto,
  ActivitiesQueryDto,
} from './dto/activities.dto';
import { requireTenantId } from '../common/require-tenant-id';
import { requireActorId } from '../common/require-actor-id';
import { EffectCardinality } from './activities-operations';

@ApiTags('Activities')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('activities')
@EffectCardinality('ZERO_OR_ONE')
@UseGuards(SupabaseGuard, RolesGuard)
export class ActivitiesController {
  constructor(private readonly activitiesService: ActivitiesService) {}

  @Post()
  @Roles(...ACTIVITIES_OPERATOR_ROLES)
  @ApiOperation({ summary: 'Create an extracurricular activity' })
  @ApiResponse({ status: 201, description: 'Activity created' })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  createActivity(@Body() dto: CreateActivityDto, @Req() req: Request) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.activitiesService.createActivity({
      ...dto,
      tenant_id: tenantId,
      actor_user_id: requireActorId(req.user?.sub),
    });
  }

  @Get()
  @Roles(...ACTIVITIES_READ_ROLES)
  @ApiOperation({ summary: 'List activities with optional filters' })
  @ApiResponse({ status: 200, description: 'Activity list' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  findAllActivities(@Req() req: Request, @Query() query: ActivitiesQueryDto) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.activitiesService.findAllActivities(
      tenantId,
      query,
      query.page ?? 1,
      query.limit ?? 25,
      requireActorId(req.user?.sub),
    );
  }

  @Get(':id')
  @Roles(...ACTIVITIES_OPERATOR_ROLES, UserRole.STUDENT)
  @ApiOperation({ summary: 'Get activity by ID' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Activity details' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 404, description: 'Activity not found' })
  findActivity(@Param('id', ParseUUIDPipe) id: string, @Req() req: Request) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.activitiesService.findActivityById(
      id,
      tenantId,
      requireActorId(req.user?.sub),
    );
  }

  @Patch(':id')
  @Roles(...ACTIVITIES_OPERATOR_ROLES)
  @ApiOperation({ summary: 'Update an activity' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Activity updated' })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 404, description: 'Activity not found' })
  updateActivity(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateActivityDto,
    @Req() req: Request,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.activitiesService.updateActivity(
      id,
      tenantId,
      requireActorId(req.user?.sub),
      dto,
    );
  }

  @Delete(':id')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Delete an activity' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Activity deleted' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden — admin only' })
  @ApiResponse({ status: 404, description: 'Activity not found' })
  deleteActivity(@Param('id', ParseUUIDPipe) id: string, @Req() req: Request) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.activitiesService.deleteActivity(
      id,
      tenantId,
      requireActorId(req.user?.sub),
    );
  }
}
