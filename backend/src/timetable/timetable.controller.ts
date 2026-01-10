import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  Query,
  UseGuards,
  Req,
} from '@nestjs/common';
import { Request } from 'express';
import { TimetableService } from './timetable.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { Prisma } from '@prisma/client';

@Controller('timetables')
@UseGuards(SupabaseGuard, RolesGuard)
export class TimetableController {
  constructor(private readonly timetableService: TimetableService) {}

  // ========== TIMETABLES ==========

  @Post()
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  create(
    @Body()
    data: Omit<Prisma.timetablesUncheckedCreateInput, 'tenant_id'>,
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.timetableService.create({
      ...data,
      tenant_id: tenantId,
    });
  }

  @Get()
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER)
  findAll(
    @Req() req: Request,
    @Query('academicYearId') academicYearId?: string,
    @Query('termId') termId?: string,
    @Query('isActive') isActive?: string,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.timetableService.findAll(tenantId, {
      academicYearId,
      termId,
      isActive:
        isActive === 'true' ? true : isActive === 'false' ? false : undefined,
    });
  }

  @Get('active')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER, UserRole.STUDENT)
  findActive(@Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.timetableService.findActive(tenantId);
  }

  @Get('stats')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  getStats(@Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.timetableService.getStats(tenantId);
  }

  @Get(':id')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER)
  findOne(@Param('id') id: string, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.timetableService.findById(id, tenantId);
  }

  @Patch(':id')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  update(
    @Param('id') id: string,
    @Body() data: Prisma.timetablesUncheckedUpdateInput,
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.timetableService.update(id, tenantId, data);
  }

  @Delete(':id')
  @Roles(UserRole.ADMIN)
  remove(@Param('id') id: string, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.timetableService.delete(id, tenantId);
  }

  @Post(':id/activate')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  setActive(@Param('id') id: string, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.timetableService.setActive(id, tenantId);
  }

  @Post(':id/clear')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  clearTimetable(@Param('id') id: string, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.timetableService.clearTimetable(id, tenantId);
  }

  // ========== TIMETABLE ENTRIES ==========

  @Post('entries')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  createEntry(
    @Body() data: Prisma.timetable_entriesUncheckedCreateInput,
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.timetableService.createEntry({
      ...data,
      tenant_id: tenantId,
    });
  }

  @Post('entries/bulk')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  bulkCreateEntries(
    @Body() entries: Prisma.timetable_entriesUncheckedCreateInput[],
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    const entriesWithTenant = entries.map((e) => ({
      ...e,
      tenant_id: tenantId,
    }));
    return this.timetableService.bulkCreateEntries(entriesWithTenant);
  }

  @Get('entries')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER)
  findEntries(
    @Req() req: Request,
    @Query('timetableId') timetableId?: string,
    @Query('classSectionId') classSectionId?: string,
    @Query('teacherId') teacherId?: string,
    @Query('dayOfWeek') dayOfWeek?: string,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.timetableService.findEntries(tenantId, {
      timetableId,
      classSectionId,
      teacherId,
      dayOfWeek,
    });
  }

  @Get('entries/:id')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER)
  findEntry(@Param('id') id: string, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.timetableService.findEntryById(id, tenantId);
  }

  @Patch('entries/:id')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  updateEntry(
    @Param('id') id: string,
    @Body() data: Prisma.timetable_entriesUncheckedUpdateInput,
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.timetableService.updateEntry(id, tenantId, data);
  }

  @Delete('entries/:id')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  removeEntry(@Param('id') id: string, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.timetableService.deleteEntry(id, tenantId);
  }

  // ========== SCHEDULE VIEWS ==========

  @Get('teacher/:teacherId/schedule')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER)
  getTeacherSchedule(
    @Param('teacherId') teacherId: string,
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.timetableService.getTeacherSchedule(teacherId, tenantId);
  }

  @Get('class/:classSectionId/schedule')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER, UserRole.STUDENT)
  getClassSchedule(
    @Param('classSectionId') classSectionId: string,
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.timetableService.getClassSchedule(classSectionId, tenantId);
  }

  // ========== CONFLICTS & AVAILABILITY ==========

  @Post('check-conflict')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER)
  checkConflict(
    @Body()
    data: {
      classSectionId?: string;
      teacherId?: string;
      dayOfWeek: string;
      startTime: string;
      endTime: string;
      excludeEntryId?: string;
    },
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.timetableService.checkConflicts(tenantId, data);
  }

  @Post('check-slot-conflicts')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER)
  async checkSlotConflicts(
    @Body()
    data: {
      class_section_id: string;
      day_of_week: string;
      start_time: string;
      end_time: string;
      teacher_id?: string;
      excludeEntryId?: string;
    },
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    // Used by frontend for comprehensive check returns string[] of conflicts
    const result = await this.timetableService.checkConflicts(tenantId, {
      classSectionId: data.class_section_id,
      teacherId: data.teacher_id,
      dayOfWeek: data.day_of_week,
      startTime: data.start_time,
      endTime: data.end_time,
      excludeEntryId: data.excludeEntryId,
    });
    return result.hasConflict ? ['Time slot conflict detected'] : [];
  }

  @Get('available-slots')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER)
  getAvailableSlots(
    @Query('classId') classId: string,
    @Query('teacherId') teacherId: string,
    @Query('dayOfWeek') dayOfWeek: string,
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.timetableService.getAvailableSlots(tenantId, {
      classId,
      teacherId,
      dayOfWeek,
    });
  }

  @Post('assign-teacher')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  assignTeacher(
    @Body()
    data: {
      userId: string;
      subjectId: string;
      classId: string;
      timetableId?: string;
    },
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.timetableService.assignTeacher(tenantId, data);
  }
}
