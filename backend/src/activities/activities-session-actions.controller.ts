import {
  Controller,
  Post,
  Body,
  Param,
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
  CancelSessionDto,
  RecordSessionAttendanceDto,
} from './dto/activities.dto';
import { requireTenantId } from '../common/require-tenant-id';
import { requireActorId } from '../common/require-actor-id';
import { EffectCardinality } from './activities-operations';

/**
 * Session cancellation and attendance writes, split from
 * ActivitiesSessionsController to keep that controller under the 150-line cap.
 * Route paths, guards and roles are unchanged.
 */
@ApiTags('Activities')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('activities')
@EffectCardinality('ZERO_OR_ONE')
@UseGuards(SupabaseGuard, RolesGuard)
export class ActivitiesSessionActionsController {
  constructor(private readonly activitiesService: ActivitiesService) {}

  @Post('sessions/:id/cancel')
  @Roles(...ACTIVITIES_OPERATOR_ROLES)
  @ApiOperation({
    summary: 'Cancel a session with reason',
    // INV-CONTRACT-032: keep the released operationId (generated clients name methods from it)
    operationId: 'ActivitiesSessionsController_cancelSession',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Session cancelled' })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 404, description: 'Session not found' })
  cancelSession(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CancelSessionDto,
    @Req() req: Request,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.activitiesService.cancelSession(
      id,
      tenantId,
      requireActorId(req.user?.sub),
      dto.reason,
    );
  }

  @Post('sessions/:id/attendance')
  @Roles(...ACTIVITIES_OPERATOR_ROLES)
  @ApiOperation({
    summary: 'Record attendance for a session',
    // INV-CONTRACT-032: keep the released operationId (generated clients name methods from it)
    operationId: 'ActivitiesSessionsController_recordSessionAttendance',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 201, description: 'Attendance recorded' })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 404, description: 'Session not found' })
  recordSessionAttendance(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: RecordSessionAttendanceDto,
    @Req() req: Request,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.activitiesService.recordSessionAttendance(
      id,
      tenantId,
      requireActorId(req.user?.sub),
      dto.attendees,
    );
  }
}
