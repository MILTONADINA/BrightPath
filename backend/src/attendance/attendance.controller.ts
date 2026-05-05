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
import {
  CreateAttendanceRecordDto,
  UpsertAttendanceEntryDto,
  BulkMarkAttendanceDto,
  UpdateAttendanceRecordDto,
  AttendanceRecordsQueryDto,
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
    );
  }

  @Post('entries/bulk')
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  @ApiOperation({
    summary: 'Bulk upsert attendance entries for multiple students',
  })
  bulkUpsertEntries(
    @Body() dtos: UpsertAttendanceEntryDto[],
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.attendanceService.bulkUpsertEntries(
      dtos as unknown as Prisma.attendance_entriesUncheckedCreateInput[],
      tenantId,
    );
  }

  @Post('records/bulk')
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  @ApiOperation({
    summary: 'Mark attendance for multiple students at once',
    description:
      'Primary endpoint for the Flutter attendance screen. Marks all listed students with the same status for a class on a date.',
  })
  markBulkAttendance(@Req() req: Request, @Body() dto: BulkMarkAttendanceDto) {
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
  @ApiResponse({ status: 404, description: 'Record not found' })
  findOneRecord(@Param('id', ParseUUIDPipe) id: string, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.attendanceService.findOneRecord(id, tenantId);
  }

  @Patch('records/:id')
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  @ApiOperation({ summary: 'Update an attendance record' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({
    status: 404,
    description: 'Record not found or access denied',
  })
  updateRecord(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateAttendanceRecordDto,
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.attendanceService.updateRecord(
      id,
      dto as unknown as Prisma.attendance_recordsUncheckedUpdateInput,
      tenantId,
    );
  }

  @Delete('records/:id')
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  @ApiOperation({ summary: 'Delete an attendance record' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({
    status: 404,
    description: 'Record not found or access denied',
  })
  removeRecord(@Param('id', ParseUUIDPipe) id: string, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.attendanceService.removeRecord(id, tenantId);
  }
}
