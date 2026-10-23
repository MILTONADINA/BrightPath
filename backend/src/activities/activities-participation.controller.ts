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
} from '@nestjs/swagger';
import { Request } from 'express';
import { ParticipationRowDto } from './dto/activities-page-rows.dto';
import { ApiIdKeysetPage } from '../common/dto/id-keyset-page-response.dto';
import { ApiActivityErrors } from './activities-api-errors.decorator';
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

/**
 * Activities Participation Controller (split from ActivitiesController)
 */
import {
  requireActorId,
  requireTenantId,
} from '../common/request-identity.helper';

@ApiTags('Activities')
@ApiBearerAuth('supabase-jwt')
@Controller('activities')
@UseGuards(SupabaseGuard, RolesGuard)
export class ActivitiesParticipationController {
  constructor(private readonly activitiesService: ActivitiesService) {}

  @Post(':activityId/enroll')
  @Roles(...ACTIVITIES_OPERATOR_ROLES)
  @ApiOperation({ summary: 'Enroll a student in an activity' })
  @ApiParam({ name: 'activityId', format: 'uuid' })
  @ApiResponse({ status: 201, description: 'Student enrolled' })
  @ApiActivityErrors({
    validation: true,
    notFound: 'Activity or student not found in the caller school scope',
  })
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
  @ApiActivityErrors({ notFound: 'Participation record not found' })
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
  @ApiActivityErrors({
    validation: true,
    notFound: 'Participation record not found',
  })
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
  @ApiIdKeysetPage(
    'Keyset page `{ data, meta }` of participation, ordered by id',
    ParticipationRowDto,
  )
  @ApiActivityErrors()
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
