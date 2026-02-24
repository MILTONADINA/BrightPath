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
} from '@nestjs/common';
import { Request } from 'express';
import { AttendanceService } from './attendance.service';
import { Prisma } from '@prisma/client';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';

@Controller('attendance')
@UseGuards(SupabaseGuard, RolesGuard)
export class AttendanceController {
  constructor(private readonly attendanceService: AttendanceService) {}

  @Post('records')
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  createRecord(
    @Req() req: Request,
    @Body() data: Prisma.attendance_recordsUncheckedCreateInput,
  ) {
    return this.attendanceService.createRecord(req.user.sub, data);
  }

  @Post('entries')
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  upsertEntry(@Body() data: Prisma.attendance_entriesUncheckedCreateInput) {
    return this.attendanceService.upsertEntry(data);
  }

  @Post('entries/bulk')
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  bulkUpsertEntries(
    @Body() data: Prisma.attendance_entriesUncheckedCreateInput[],
  ) {
    return this.attendanceService.bulkUpsertEntries(data);
  }

  @Post('records/bulk')
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  markBulkAttendance(
    @Req() req: Request,
    @Body()
    data: {
      classId: string;
      date: string;
      studentIds: string[];
      status: string;
    },
  ) {
    return this.attendanceService.markBulkAttendance(
      req.user.sub,
      data.classId,
      new Date(data.date),
      data.studentIds,
      data.status,
    );
  }

  @Get('records')
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  findAllRecords(
    @Req() req: Request,
    @Query('class_id') classId?: string,
    @Query('date') date?: string,
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
  ) {
    return this.attendanceService.findAllRecords(
      req.user.sub,
      classId,
      date ? new Date(date) : undefined,
      startDate ? new Date(startDate) : undefined,
      endDate ? new Date(endDate) : undefined,
    );
  }

  @Get('records/:id')
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  findOneRecord(@Param('id') id: string) {
    return this.attendanceService.findOneRecord(id);
  }

  @Patch('records/:id')
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  updateRecord(
    @Param('id') id: string,
    @Body() data: Prisma.attendance_recordsUncheckedUpdateInput,
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.attendanceService.updateRecord(id, data, tenantId);
  }

  @Get('stats/student/:studentId')
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.STUDENT, UserRole.PARENT)
  getStudentStats(
    @Req() req: Request,
    @Param('studentId') studentId: string,
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
  ) {
    return this.attendanceService.getStudentStats(
      req.user.sub,
      studentId,
      startDate ? new Date(startDate) : undefined,
      endDate ? new Date(endDate) : undefined,
    );
  }

  @Get('stats/class/:classId')
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.PRINCIPAL)
  getClassStats(
    @Req() req: Request,
    @Param('classId') classId: string,
    @Query('date') date?: string,
  ) {
    return this.attendanceService.getClassStats(
      req.user.sub,
      classId,
      date ? new Date(date) : undefined,
    );
  }

  @Get('stats/school')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  getSchoolStats(@Req() req: Request, @Query('date') date?: string) {
    return this.attendanceService.getSchoolStats(
      req.user.sub,
      date ? new Date(date) : undefined,
    );
  }

  @Get('stats/teacher/:teacherId')
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.PRINCIPAL)
  getTeacherStats(@Req() req: Request, @Param('teacherId') teacherId: string) {
    return this.attendanceService.getTeacherStats(req.user.sub, teacherId);
  }

  @Get('trends')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  getTrends(@Req() req: Request, @Query('days') days?: string) {
    return this.attendanceService.getTrends(
      req.user.sub,
      days ? parseInt(days) : 7,
    );
  }

  @Delete('records/:id')
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  removeRecord(@Param('id') id: string, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.attendanceService.removeRecord(id, tenantId);
  }
}
