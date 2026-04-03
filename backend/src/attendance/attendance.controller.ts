import {
  Controller,
  Get,
  Post,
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
  ApiOperation,
  ApiResponse,
  ApiParam,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { Request } from 'express';
import { Prisma } from '@prisma/client';
import { AttendanceService } from './attendance.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { ParentChildGuard } from '../common/guards/parent-child.guard';
import {
  CreateAttendanceRecordDto,
  UpsertAttendanceEntryDto,
  BulkMarkAttendanceDto,
  UpdateAttendanceRecordDto,
  AttendanceRecordsQueryDto,
  AttendanceStatsQueryDto,
  AttendanceTrendsQueryDto,
  ClassStatsQueryDto,
} from './dto';
import { PaginationQueryDto } from '../common/dto/pagination.dto';

@ApiTags('Attendance')
@ApiBearerAuth('supabase-jwt')
@Controller('attendance')
@UseGuards(SupabaseGuard, RolesGuard)
export class AttendanceController {
  constructor(private readonly attendanceService: AttendanceService) {}

  // ============ RECORDS ============

  @Post('records')
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  @ApiOperation({ summary: 'Create an attendance record for a class on a date' })
  @ApiResponse({ status: 201, description: 'Attendance record created' })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  @ApiResponse({ status: 409, description: 'Attendance record already exists for this class/date' })
  createRecord(
    @Req() req: Request,
    @Body() dto: CreateAttendanceRecordDto,
  ) {
    return this.attendanceService.createRecord(req.user!.sub, dto as unknown as Prisma.attendance_recordsUncheckedCreateInput); // DTO→Prisma type bridge
  }

  @Post('entries')
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  @ApiOperation({ summary: 'Create or update a single attendance entry for a student' })
  @ApiResponse({ status: 201, description: 'Entry created or updated' })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  upsertEntry(@Body() dto: UpsertAttendanceEntryDto, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.attendanceService.upsertEntry(dto as unknown as Prisma.attendance_entriesUncheckedCreateInput, tenantId);
  }

  @Post('entries/bulk')
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  @ApiOperation({ summary: 'Bulk upsert attendance entries for multiple students' })
  @ApiResponse({ status: 201, description: 'Entries created/updated in transaction' })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  bulkUpsertEntries(@Body() dtos: UpsertAttendanceEntryDto[], @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.attendanceService.bulkUpsertEntries(dtos as unknown as Prisma.attendance_entriesUncheckedCreateInput[], tenantId);
  }

  @Post('records/bulk')
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  @ApiOperation({
    summary: 'Mark attendance for multiple students at once',
    description: 'Primary endpoint for the Flutter attendance screen. Marks all listed students with the same status for a class on a date.',
  })
  @ApiResponse({ status: 201, description: 'Bulk attendance marked' })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  markBulkAttendance(
    @Req() req: Request,
    @Body() dto: BulkMarkAttendanceDto,
  ) {
    return this.attendanceService.markBulkAttendance(
      req.user!.sub,
      dto.classId,
      new Date(dto.date),
      dto.studentIds,
      dto.status,
    );
  }

  // ============ QUERIES ============

  @Get('records')
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  @ApiOperation({ summary: 'List attendance records with optional filters' })
  @ApiResponse({ status: 200, description: 'List of attendance records with entries and student data' })
  findAllRecords(
    @Req() req: Request,
    @Query() query: AttendanceRecordsQueryDto,
    @Query() pagination: PaginationQueryDto,
  ) {
    return this.attendanceService.findAllRecords(
      req.user!.sub,
      query.class_id,
      query.date ? new Date(query.date) : undefined,
      query.startDate ? new Date(query.startDate) : undefined,
      query.endDate ? new Date(query.endDate) : undefined,
      pagination.page ?? 1,
      pagination.limit ?? 25,
    );
  }

  @Get('records/:id')
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  @ApiOperation({ summary: 'Get a single attendance record by ID' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Attendance record with entries' })
  @ApiResponse({ status: 404, description: 'Record not found' })
  findOneRecord(@Param('id', ParseUUIDPipe) id: string, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.attendanceService.findOneRecord(id, tenantId);
  }

  @Patch('records/:id')
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  @ApiOperation({ summary: 'Update an attendance record' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Record updated' })
  @ApiResponse({ status: 404, description: 'Record not found or access denied' })
  updateRecord(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateAttendanceRecordDto,
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.attendanceService.updateRecord(id, dto as unknown as Prisma.attendance_recordsUncheckedUpdateInput, tenantId);
  }

  @Delete('records/:id')
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  @ApiOperation({ summary: 'Delete an attendance record' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Record deleted' })
  @ApiResponse({ status: 404, description: 'Record not found or access denied' })
  removeRecord(@Param('id', ParseUUIDPipe) id: string, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.attendanceService.removeRecord(id, tenantId);
  }

  // ============ STATISTICS ============

  @Get('stats/student/:studentId')
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.STUDENT, UserRole.PARENT)
  @UseGuards(ParentChildGuard)
  @ApiOperation({ summary: 'Get attendance statistics for a specific student' })
  @ApiResponse({ status: 403, description: 'Parent not linked to this student' })
  @ApiParam({ name: 'studentId', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Student attendance stats (present, absent, late counts and rates)' })
  getStudentStats(
    @Req() req: Request,
    @Param('studentId', ParseUUIDPipe) studentId: string,
    @Query() query: AttendanceStatsQueryDto,
  ) {
    return this.attendanceService.getStudentStats(
      req.user!.sub,
      studentId,
      query.startDate ? new Date(query.startDate) : undefined,
      query.endDate ? new Date(query.endDate) : undefined,
    );
  }

  @Get('stats/class/:classId')
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Get attendance statistics for a class' })
  @ApiParam({ name: 'classId', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Class attendance stats (per-student breakdown)' })
  getClassStats(
    @Req() req: Request,
    @Param('classId', ParseUUIDPipe) classId: string,
    @Query() query: ClassStatsQueryDto,
  ) {
    return this.attendanceService.getClassStats(
      req.user!.sub,
      classId,
      query.date ? new Date(query.date) : undefined,
    );
  }

  @Get('stats/school')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Get school-wide attendance statistics' })
  @ApiResponse({ status: 200, description: 'School attendance summary' })
  getSchoolStats(@Req() req: Request, @Query() query: ClassStatsQueryDto) {
    return this.attendanceService.getSchoolStats(
      req.user!.sub,
      query.date ? new Date(query.date) : undefined,
    );
  }

  @Get('stats/teacher/:teacherId')
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Get attendance statistics for classes taught by a teacher' })
  @ApiParam({ name: 'teacherId', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Teacher attendance stats across their classes' })
  getTeacherStats(
    @Req() req: Request,
    @Param('teacherId', ParseUUIDPipe) teacherId: string,
  ) {
    return this.attendanceService.getTeacherStats(req.user!.sub, teacherId);
  }

  @Get('trends')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Get attendance trends over a period' })
  @ApiResponse({ status: 200, description: 'Daily attendance rates over the specified period' })
  getTrends(@Req() req: Request, @Query() query: AttendanceTrendsQueryDto) {
    return this.attendanceService.getTrends(
      req.user!.sub,
      query.days ? parseInt(query.days) : 7,
    );
  }
}
