import {
  Controller,
  Get,
  Post,
  Patch,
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
import { SessionRowDto } from './dto/activities-page-rows.dto';
import { ApiIdKeysetPage } from '../common/dto/id-keyset-page-response.dto';
import { sessionFiltersFromQuery } from './activities-sessions-page.helper';
import { ApiActivityErrors } from './activities-api-errors.decorator';
import {
  ApiActivityIdempotencyKey,
  requireActivityIdempotencyKey,
} from './activities-idempotency-key.helper';
import { Request } from 'express';
import { ActivitiesService } from './activities.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { ACTIVITIES_OPERATOR_ROLES } from './activities-access';
import {
  CreateSessionDto,
  UpdateSessionDto,
  CancelSessionDto,
  RecordSessionAttendanceDto,
  SessionsQueryDto,
} from './dto/activities.dto';

@ApiTags('Activities')
@ApiBearerAuth('supabase-jwt')
@Controller('activities')
@UseGuards(SupabaseGuard, RolesGuard)
export class ActivitiesSessionsController {
  constructor(private readonly activitiesService: ActivitiesService) {}

  @Post(':activityId/sessions')
  @Roles(...ACTIVITIES_OPERATOR_ROLES)
  @ApiOperation({ summary: 'Create a session for an activity' })
  @ApiParam({ name: 'activityId', format: 'uuid' })
  @ApiActivityIdempotencyKey()
  @ApiResponse({ status: 201, description: 'Session created' })
  @ApiActivityErrors({
    validation: true,
    notFound: 'Activity not found in the caller school scope',
  })
  createSession(
    @Param('activityId', ParseUUIDPipe) activityId: string,
    @Body() dto: CreateSessionDto,
    @Req() req: Request,
  ) {
    requireActivityIdempotencyKey(req.headers);
    const tenantId = req.user?.tenant_id ?? '';
    if (!tenantId) throw new BadRequestException('Tenant ID is required');
    return this.activitiesService.createSession({
      ...dto,
      activity_id: activityId,
      tenant_id: tenantId,
      actor_user_id: req.user?.sub ?? '',
    });
  }

  @Get('sessions/list')
  @Roles(...ACTIVITIES_OPERATOR_ROLES, UserRole.STUDENT)
  @ApiOperation({ summary: 'List activity sessions with optional filters' })
  @ApiIdKeysetPage(
    'Keyset page `{ data, meta }` of sessions, ordered by id',
    SessionRowDto,
  )
  @ApiActivityErrors()
  findSessions(@Req() req: Request, @Query() query: SessionsQueryDto) {
    return this.activitiesService.findSessions(
      req.user?.tenant_id ?? '',
      sessionFiltersFromQuery(query),
      req.user?.sub ?? '',
    );
  }

  @Patch('sessions/:id')
  @Roles(...ACTIVITIES_OPERATOR_ROLES)
  @ApiOperation({ summary: 'Update a session' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Session updated' })
  @ApiActivityErrors({ validation: true, notFound: 'Session not found' })
  updateSession(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateSessionDto,
    @Req() req: Request,
  ) {
    return this.activitiesService.updateSession(
      id,
      req.user?.tenant_id ?? '',
      dto,
      req.user?.sub ?? '',
    );
  }

  @Post('sessions/:id/cancel')
  @Roles(...ACTIVITIES_OPERATOR_ROLES)
  @ApiOperation({ summary: 'Cancel a session with reason' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiActivityIdempotencyKey()
  @ApiResponse({ status: 200, description: 'Session cancelled' })
  @ApiActivityErrors({ validation: true, notFound: 'Session not found' })
  cancelSession(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CancelSessionDto,
    @Req() req: Request,
  ) {
    requireActivityIdempotencyKey(req.headers);
    return this.activitiesService.cancelSession(
      id,
      req.user?.tenant_id ?? '',
      dto.reason,
      req.user?.sub ?? '',
    );
  }

  @Post('sessions/:id/attendance')
  @Roles(...ACTIVITIES_OPERATOR_ROLES)
  @ApiOperation({ summary: 'Record attendance for a session' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiActivityIdempotencyKey()
  @ApiResponse({ status: 201, description: 'Attendance recorded' })
  @ApiActivityErrors({ validation: true, notFound: 'Session not found' })
  recordSessionAttendance(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: RecordSessionAttendanceDto,
    @Req() req: Request,
  ) {
    requireActivityIdempotencyKey(req.headers);
    return this.activitiesService.recordSessionAttendance(
      id,
      req.user?.tenant_id ?? '',
      dto.attendees,
      req.user?.sub ?? '',
    );
  }
}
