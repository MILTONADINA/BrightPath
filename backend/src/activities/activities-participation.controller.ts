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
import { Roles } from '../auth/roles.decorator';
import { ACTIVITIES_OPERATOR_ROLES } from './activities-access';
import {
  EnrollStudentDto,
  UpdateParticipationDto,
  ParticipationQueryDto,
} from './dto/activities.dto';
import { requireTenantId } from '../common/require-tenant-id';
import { requireActorId } from '../common/require-actor-id';

/**
 * Activities Participation Controller (split from ActivitiesController)
 */
import { EffectCardinality } from './activities-operations';
@ApiTags('Activities')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('activities')
@EffectCardinality('ZERO_OR_ONE')
@UseGuards(SupabaseGuard, RolesGuard)
export class ActivitiesParticipationController {
  constructor(private readonly activitiesService: ActivitiesService) {}

  @Post(':activityId/enroll')
  @Roles(...ACTIVITIES_OPERATOR_ROLES)
  @ApiOperation({ summary: 'Enroll a student in an activity' })
  @ApiParam({ name: 'activityId', format: 'uuid' })
  @ApiResponse({ status: 201, description: 'Student enrolled' })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  enrollStudent(
    @Param('activityId', ParseUUIDPipe) activityId: string,
    @Body() dto: EnrollStudentDto,
    @Req() req: Request,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.activitiesService.enrollStudent({
      ...dto,
      activityId,
      tenantId,
      actorUserId: requireActorId(req.user?.sub),
    });
  }

  @Delete('participation/:id')
  @Roles(...ACTIVITIES_OPERATOR_ROLES)
  @ApiOperation({ summary: 'Remove a student from an activity' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Student removed from activity' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 404, description: 'Participation record not found' })
  unenrollStudent(@Param('id', ParseUUIDPipe) id: string, @Req() req: Request) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.activitiesService.unenrollStudent(
      id,
      tenantId,
      requireActorId(req.user?.sub),
    );
  }

  @Patch('participation/:id')
  @Roles(...ACTIVITIES_OPERATOR_ROLES)
  @ApiOperation({ summary: 'Update participation details (role, status)' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Participation updated' })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 404, description: 'Participation record not found' })
  updateParticipation(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateParticipationDto,
    @Req() req: Request,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.activitiesService.updateParticipation(
      id,
      tenantId,
      dto,
      requireActorId(req.user?.sub),
    );
  }

  @Get('participation/list')
  @Roles(...ACTIVITIES_OPERATOR_ROLES)
  @ApiOperation({ summary: 'List participation records with filters' })
  @ApiResponse({ status: 200, description: 'List of participation records' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  findParticipation(
    @Req() req: Request,
    @Query() query: ParticipationQueryDto,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.activitiesService.findParticipation(
      tenantId,
      query,
      requireActorId(req.user?.sub),
    );
  }
}
