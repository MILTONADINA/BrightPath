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
  ApiOperation,
  ApiResponse,
  ApiParam,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { Request } from 'express';
import { AttendanceService } from './attendance.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { ParentChildGuard } from '../common/guards/parent-child.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { UpdateAttendanceRecordDto, AttendanceRecordsQueryDto } from './dto';
import { PaginationQueryDto } from '../common/dto/pagination.dto';

@ApiTags('Attendance')
@ApiBearerAuth('supabase-jwt')
@Controller('attendance')
@UseGuards(SupabaseGuard, RolesGuard)
export class AttendanceController {
  constructor(private readonly attendanceService: AttendanceService) {}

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

  @Get('student/:studentId/records')
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.PARENT, UserRole.STUDENT)
  @UseGuards(ParentChildGuard)
  @ApiOperation({ summary: "A student's attendance records over a date range" })
  findStudentRecords(
    @Req() req: Request,
    @Param('studentId', ParseUUIDPipe) studentId: string,
    @Query('fromDate') fromDate?: string,
    @Query('toDate') toDate?: string,
  ) {
    return this.attendanceService.findStudentRecords(
      req.user!.sub,
      studentId,
      fromDate ? new Date(fromDate) : undefined,
      toDate ? new Date(toDate) : undefined,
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
    return this.attendanceService.updateRecord(id, dto, tenantId);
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
