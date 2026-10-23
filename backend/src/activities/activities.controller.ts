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
  BadRequestException,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiParam,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { Request } from 'express';
import { ActivityRowDto } from './dto/activities-page-rows.dto';
import { ApiIdKeysetPage } from '../common/dto/id-keyset-page-response.dto';
import { ApiActivityErrors } from './activities-api-errors.decorator';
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
import {
  requireActorId,
  requireTenantId,
} from '../common/request-identity.helper';

@ApiTags('Activities')
@ApiBearerAuth('supabase-jwt')
@Controller('activities')
@UseGuards(SupabaseGuard, RolesGuard)
export class ActivitiesController {
  constructor(private readonly activitiesService: ActivitiesService) {}

  @Post()
  @Roles(...ACTIVITIES_OPERATOR_ROLES)
  @ApiOperation({ summary: 'Create an extracurricular activity' })
  @ApiResponse({ status: 201, description: 'Activity created' })
  @ApiActivityErrors({ validation: true })
  createActivity(@Body() dto: CreateActivityDto, @Req() req: Request) {
    const tenantId = req.user?.tenant_id;
    if (!tenantId) throw new BadRequestException('Tenant ID is required');
    return this.activitiesService.createActivity({
      ...dto,
      tenant_id: tenantId,
      actor_user_id: requireActorId(req.user?.sub),
    });
  }

  @Get()
  @Roles(...ACTIVITIES_READ_ROLES)
  @ApiOperation({ summary: 'List activities with optional filters' })
  @ApiIdKeysetPage(
    'Keyset page `{ data, meta }` of activities, ordered by id',
    ActivityRowDto,
  )
  @ApiActivityErrors()
  findAllActivities(@Req() req: Request, @Query() query: ActivitiesQueryDto) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.activitiesService.findAllActivities(
      tenantId,
      query,
      requireActorId(req.user?.sub),
    );
  }

  @Get(':id')
  @Roles(...ACTIVITIES_OPERATOR_ROLES, UserRole.STUDENT)
  @ApiOperation({ summary: 'Get activity by ID' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Activity details' })
  @ApiActivityErrors({ notFound: 'Activity not found' })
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
  @ApiActivityErrors({ validation: true, notFound: 'Activity not found' })
  updateActivity(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateActivityDto,
    @Req() req: Request,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.activitiesService.updateActivity(
      id,
      tenantId,
      dto,
      requireActorId(req.user?.sub),
    );
  }

  @Delete(':id')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Delete an activity' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Activity deleted' })
  @ApiActivityErrors({
    notFound: 'Activity not found',
    conflict: 'Participation or session records still reference the activity',
  })
  deleteActivity(@Param('id', ParseUUIDPipe) id: string, @Req() req: Request) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.activitiesService.deleteActivity(
      id,
      tenantId,
      requireActorId(req.user?.sub),
    );
  }
}
