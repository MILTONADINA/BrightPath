import { Controller, Post, Body, UseGuards, Req } from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiCreatedResponse,
  ApiBearerAuth,
  ApiBody,
  ApiExtraModels,
  getSchemaPath,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import { Request } from 'express';
import { Prisma } from '@prisma/client';
import { AttendanceService } from './attendance.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { ATTENDANCE_WRITE_ROLES, capturePrincipal } from './attendance-access';
import { ApiAttendanceRefusals } from './attendance-refusals-api.decorator';
import { attendanceMarkAuthorizationFromRequest } from './attendance-mark-authorization.helper';
import {
  CreateAttendanceRecordDto,
  UpsertAttendanceEntryDto,
  BulkAttendanceEntriesArrayPipe,
  BulkMarkAttendanceDto,
  MAX_BULK_ATTENDANCE_ENTRIES,
} from './dto';
import { requireTenantId } from '../common/require-tenant-id';
import { ReleaseJourney } from '../common/guards/release-evidence-admission.helper';
import { JOURNEY_ATTENDANCE_001 } from '../common/guards/release-journey.registry';

@ApiTags('Attendance')
@ApiExtraModels(UpsertAttendanceEntryDto)
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('attendance')
@ReleaseJourney(JOURNEY_ATTENDANCE_001)
@UseGuards(SupabaseGuard, RolesGuard)
export class AttendanceWriteController {
  constructor(private readonly attendanceService: AttendanceService) {}

  // ============ RECORDS ============

  @Post('records')
  @Roles(...ATTENDANCE_WRITE_ROLES)
  @ApiOperation({
    summary: 'Create an attendance record for a class on a date',
  })
  @ApiResponse({
    status: 409,
    description: 'Attendance record already exists for this class/date',
  })
  @ApiAttendanceRefusals(400)
  createRecord(@Req() req: Request, @Body() dto: CreateAttendanceRecordDto) {
    return this.attendanceService.createRecord(
      capturePrincipal(req),
      dto as unknown as Prisma.attendance_recordsUncheckedCreateInput,
      // Object-level authz: forward caller roles so a plain teacher can only
      // create a record for a class assigned to them (mirrors the mark path).
      req.userRoles,
    );
  }

  @Post('entries')
  @Roles(...ATTENDANCE_WRITE_ROLES)
  @ApiOperation({
    summary: 'Create or update a single attendance entry for a student',
  })
  @ApiCreatedResponse({ description: '' })
  @ApiAttendanceRefusals(409)
  upsertEntry(@Body() dto: UpsertAttendanceEntryDto, @Req() req: Request) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.attendanceService.upsertEntry(
      dto as unknown as Prisma.attendance_entriesUncheckedCreateInput,
      tenantId,
      // Object-level authz: forward caller id + roles so a plain teacher can
      // only upsert an entry into a class assigned to them (mirrors mark path).
      capturePrincipal(req),
      req.userRoles,
    );
  }

  @Post('entries/bulk')
  @Roles(...ATTENDANCE_WRITE_ROLES)
  @ApiOperation({
    summary: 'Bulk upsert attendance entries for multiple students',
  })
  @ApiBody({
    schema: {
      type: 'array',
      maxItems: MAX_BULK_ATTENDANCE_ENTRIES,
      items: { $ref: getSchemaPath(UpsertAttendanceEntryDto) },
    },
  })
  @ApiCreatedResponse({ description: '' })
  @ApiAttendanceRefusals(409)
  bulkUpsertEntries(
    @Body(BulkAttendanceEntriesArrayPipe) dtos: UpsertAttendanceEntryDto[],
    @Req() req: Request,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.attendanceService.bulkUpsertEntries(
      dtos as unknown as Prisma.attendance_entriesUncheckedCreateInput[],
      tenantId,
      // Object-level authz: forward caller id + roles so a plain teacher can
      // only upsert entries into a class assigned to them (mirrors mark path).
      capturePrincipal(req),
      req.userRoles,
    );
  }

  @Post('records/bulk')
  @Roles(...ATTENDANCE_WRITE_ROLES)
  @ApiOperation({
    summary: 'Mark attendance for multiple students at once',
    description:
      'Primary endpoint for the Flutter attendance screen. Marks all listed students with the same status for a class on a date.',
  })
  @ApiCreatedResponse({ description: '' })
  @ApiAttendanceRefusals(400, 404, 409)
  markBulkAttendance(
    @Req() req: RoleScopedRequest,
    @Body() dto: BulkMarkAttendanceDto,
  ) {
    return this.attendanceService.markBulkAttendance(
      attendanceMarkAuthorizationFromRequest(req),
      dto.classId,
      new Date(dto.date),
      dto.studentIds,
      dto.status,
    );
  }
}
