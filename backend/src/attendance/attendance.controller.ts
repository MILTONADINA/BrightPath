import {
  Controller,
  Get,
  Patch,
  Body,
  Param,
  UseGuards,
  Query,
  Req,
  Delete,
  ParseUUIDPipe,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOkResponse,
  ApiOperation,
  ApiResponse,
  ApiParam,
  ApiBearerAuth,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import { Request } from 'express';
import type { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { AttendanceService } from './attendance.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { AdmitsGuardian } from '../auth/role-grants/guardian-route';
import { ParentChildGuard } from '../common/guards/parent-child.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { ATTENDANCE_WRITE_ROLES, capturePrincipal } from './attendance-access';
import { ApiAttendanceRefusals } from './attendance-refusals-api.decorator';
import { ApiStudentAttendanceRecords } from './attendance-student-records-api.decorator';
import {
  UpdateAttendanceRecordDto,
  AttendanceRecordsQueryDto,
  AttendanceStudentRecordsQueryDto,
  AttendanceRecordResponseDto,
  AttendanceRegisterDiscardResponseDto,
} from './dto';
import { requireTenantId } from '../common/require-tenant-id';
import { requireActorId } from '../common/require-actor-id';
import { ReleaseJourney } from '../common/guards/release-evidence-admission.helper';
import { JOURNEY_ATTENDANCE_001 } from '../common/guards/release-journey.registry';

@ApiTags('Attendance')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('attendance')
@ReleaseJourney(JOURNEY_ATTENDANCE_001)
@UseGuards(SupabaseGuard, RolesGuard)
export class AttendanceController {
  constructor(private readonly attendanceService: AttendanceService) {}

  // ============ QUERIES ============

  @Get('records')
  @Roles(...ATTENDANCE_WRITE_ROLES)
  @ApiOperation({ summary: 'List attendance records with optional filters' })
  findAllRecords(
    @Req() req: AuthenticatedRequest,
    @Query() query: AttendanceRecordsQueryDto,
  ) {
    return this.attendanceService.findAllRecords(
      requireActorId(req.user?.sub),
      query.class_id,
      query.date ? new Date(query.date) : undefined,
      query.startDate ? new Date(query.startDate) : undefined,
      query.endDate ? new Date(query.endDate) : undefined,
      query.page ?? 1,
      query.limit ?? 25,
      req.authorizedRoles ?? req.userRoles ?? [],
    );
  }

  @Get('student/:studentId/records')
  @AdmitsGuardian()
  @Roles(...ATTENDANCE_WRITE_ROLES, UserRole.PARENT, UserRole.STUDENT)
  @UseGuards(ParentChildGuard)
  @ApiStudentAttendanceRecords()
  findStudentRecords(
    @Req() req: AuthenticatedRequest,
    @Param('studentId', ParseUUIDPipe) studentId: string,
    @Query() query: AttendanceStudentRecordsQueryDto,
  ) {
    return this.attendanceService.findStudentRecords(
      requireActorId(req.user?.sub),
      studentId,
      query.fromDate ? new Date(query.fromDate) : undefined,
      query.toDate ? new Date(query.toDate) : undefined,
      query.page ?? 1,
      query.limit ?? 25,
      req.authorizedRoles ?? req.userRoles ?? [],
    );
  }

  @Get('records/:id')
  @Roles(...ATTENDANCE_WRITE_ROLES)
  @ApiOperation({ summary: 'Get a single attendance record by ID' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 404, description: 'Record not found' })
  findOneRecord(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: AuthenticatedRequest,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.attendanceService.findOneRecord(
      id,
      tenantId,
      requireActorId(req.user?.sub),
      req.authorizedRoles ?? req.userRoles ?? [],
    );
  }

  @Patch('records/:id')
  @Roles(...ATTENDANCE_WRITE_ROLES)
  @ApiOperation({ summary: 'Update an attendance record' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiAttendanceRefusals(400, 404, 409)
  @ApiOkResponse({ type: AttendanceRecordResponseDto })
  updateRecord(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateAttendanceRecordDto,
    @Req() req: Request,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.attendanceService.updateRecord(
      id,
      dto,
      tenantId,
      capturePrincipal(req),
      req.userRoles,
    );
  }

  @Delete('records/:id')
  @Roles(...ATTENDANCE_WRITE_ROLES)
  @ApiOperation({ summary: 'Delete an attendance record' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiAttendanceRefusals(404, 409)
  @ApiOkResponse({ type: AttendanceRegisterDiscardResponseDto })
  removeRecord(@Param('id', ParseUUIDPipe) id: string, @Req() req: Request) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.attendanceService.removeRecord(
      id,
      tenantId,
      capturePrincipal(req),
      req.userRoles,
    );
  }
}
