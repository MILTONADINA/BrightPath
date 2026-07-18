import { Controller, Post, Body, UseGuards, Req } from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { Request } from 'express';
import { Prisma } from '@prisma/client';
import { AttendanceService } from './attendance.service';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import {
  CreateAttendanceRecordDto,
  UpsertAttendanceEntryDto,
  BulkAttendanceEntriesArrayPipe,
  BulkMarkAttendanceDto,
} from './dto';

@ApiTags('Attendance')
@ApiBearerAuth('supabase-jwt')
@Controller('attendance')
@UseGuards(SupabaseGuard, RolesGuard)
export class AttendanceWriteController {
  constructor(private readonly attendanceService: AttendanceService) {}

  // ============ RECORDS ============

  @Post('records')
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  @ApiOperation({
    summary: 'Create an attendance record for a class on a date',
  })
  @ApiResponse({
    status: 409,
    description: 'Attendance record already exists for this class/date',
  })
  createRecord(@Req() req: Request, @Body() dto: CreateAttendanceRecordDto) {
    return this.attendanceService.createRecord(
      req.user!.sub,
      dto as unknown as Prisma.attendance_recordsUncheckedCreateInput,
      // Object-level authz: forward caller roles so a plain teacher can only
      // create a record for a class assigned to them (mirrors the mark path).
      req.userRoles,
    );
  }

  @Post('entries')
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  @ApiOperation({
    summary: 'Create or update a single attendance entry for a student',
  })
  upsertEntry(@Body() dto: UpsertAttendanceEntryDto, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.attendanceService.upsertEntry(
      dto as unknown as Prisma.attendance_entriesUncheckedCreateInput,
      tenantId,
      // Object-level authz: forward caller id + roles so a plain teacher can
      // only upsert an entry into a class assigned to them (mirrors mark path).
      req.user?.sub,
      req.userRoles,
    );
  }

  @Post('entries/bulk')
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  @ApiOperation({
    summary: 'Bulk upsert attendance entries for multiple students',
  })
  bulkUpsertEntries(
    @Body(BulkAttendanceEntriesArrayPipe) dtos: UpsertAttendanceEntryDto[],
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.attendanceService.bulkUpsertEntries(
      dtos as unknown as Prisma.attendance_entriesUncheckedCreateInput[],
      tenantId,
      // Object-level authz: forward caller id + roles so a plain teacher can
      // only upsert entries into a class assigned to them (mirrors mark path).
      req.user?.sub,
      req.userRoles,
    );
  }

  @Post('records/bulk')
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  @ApiOperation({
    summary: 'Mark attendance for multiple students at once',
    description:
      'Primary endpoint for the Flutter attendance screen. Marks all listed students with the same status for a class on a date.',
  })
  markBulkAttendance(
    @Req() req: AuthenticatedRequest,
    @Body() dto: BulkMarkAttendanceDto,
  ) {
    return this.attendanceService.markBulkAttendance(
      req.user.sub,
      dto.classId,
      new Date(dto.date),
      dto.studentIds,
      dto.status,
      req.userRoles,
    );
  }
}
