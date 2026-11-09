import { requireActorId } from '../common/require-actor-id';
import {
  Controller,
  Get,
  Post,
  Body,
  UseGuards,
  Query,
  Req,
  Param,
  ParseUUIDPipe,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiOkResponse,
  ApiResponse,
  ApiBearerAuth,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import { Request } from 'express';
import type { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { AttendanceService } from './attendance.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import {
  ATTENDANCE_STAFF_READ_ROLES,
  ATTENDANCE_WRITE_ROLES,
} from './attendance-access';
import { AttendanceSessionsQueryDto, CreateAttendanceSessionDto } from './dto';

/**
 * Sessions = the portal's read/write view over attendance_records (one record
 * per class+date). Backs the AttendanceSessionsList directory, the
 * AttendanceSessionDetail page, the CreateSessionDialog and the
 * AttendanceSummaryCards. Split from AttendanceController to stay under the
 * 150-line controller limit. Every handler derives tenant and
 * actor from req.user via requestTenantId / requestActorId.
 */
@ApiTags('Attendance')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('attendance')
@UseGuards(SupabaseGuard, RolesGuard)
export class AttendanceSessionsController {
  constructor(private readonly attendanceService: AttendanceService) {}

  @Get('sessions')
  @Roles(...ATTENDANCE_STAFF_READ_ROLES)
  @ApiOperation({
    summary:
      'List attendance sessions (records) for the directory, newest first, one bounded page at a time',
  })
  @ApiOkResponse({
    description:
      'Bounded page: data plus meta (total, limit, hasMore, nextCursor)',
    schema: {
      type: 'object',
      required: ['data', 'meta'],
      properties: {
        data: { type: 'array', items: { type: 'object' } },
        meta: {
          type: 'object',
          required: ['total', 'limit', 'hasMore', 'nextCursor'],
          properties: {
            total: { type: 'integer' },
            limit: { type: 'integer' },
            hasMore: { type: 'boolean' },
            nextCursor: { type: 'string', nullable: true },
          },
        },
      },
    },
  })
  listSessions(
    @Req() req: AuthenticatedRequest,
    @Query() query: AttendanceSessionsQueryDto,
  ) {
    return this.attendanceService.listSessions(
      requireActorId(req.user?.sub),
      query.limit ?? 20,
      req.authorizedRoles ?? req.userRoles ?? [],
      query.after,
    );
  }

  @Get('sessions/:id')
  @Roles(...ATTENDANCE_STAFF_READ_ROLES)
  @ApiOperation({ summary: 'Get one attendance session directly by ID' })
  @ApiResponse({ status: 200, description: 'Attendance session returned' })
  @ApiResponse({ status: 404, description: 'Attendance session not found' })
  getSession(
    @Req() req: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.attendanceService.getSession(
      requireActorId(req.user?.sub),
      id,
      req.authorizedRoles ?? req.userRoles ?? [],
    );
  }

  @Post('sessions')
  @Roles(...ATTENDANCE_WRITE_ROLES)
  @ApiOperation({
    summary: 'Create an attendance session (record) for a class section/date',
  })
  @ApiResponse({ status: 201, description: 'Attendance session created' })
  @ApiResponse({
    status: 403,
    description: 'Class section not found in tenant',
  })
  createSession(@Req() req: Request, @Body() dto: CreateAttendanceSessionDto) {
    return this.attendanceService.createSession(
      requireActorId(req.user?.sub),
      dto.class_section_id,
      dto.date,
      req.userRoles,
    );
  }

  @Get('summary/weekly')
  @Roles(...ATTENDANCE_STAFF_READ_ROLES)
  @ApiOperation({
    summary:
      "Weekly attendance summary cards (last 7 days, within the caller's attendance read scope)",
  })
  @ApiResponse({ status: 200, description: 'Weekly attendance summary' })
  getWeeklySummary(@Req() req: AuthenticatedRequest) {
    return this.attendanceService.getWeeklySummary(
      requireActorId(req.user?.sub),
      req.authorizedRoles ?? req.userRoles ?? [],
    );
  }
}
