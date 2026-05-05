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
import { TimetableService } from './timetable.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import {
  CreateTimetableEntryDto,
  UpdateTimetableEntryDto,
  TimetableEntriesQueryDto,
  CheckConflictDto,
  CheckSlotConflictsDto,
  AvailableSlotsQueryDto,
  AssignTeacherDto,
} from './dto/timetable.dto';

/**
 * Timetable Entries Controller
 * Handles entries, schedules, conflicts, and availability checks.
 */
@ApiTags('Timetables')
@ApiBearerAuth('supabase-jwt')
@Controller('timetables')
@UseGuards(SupabaseGuard, RolesGuard)
export class TimetableEntriesController {
  constructor(private readonly timetableService: TimetableService) {}

  // ========== TIMETABLE ENTRIES ==========

  @Post('entries')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({
    summary: 'Create a timetable entry (class-subject-teacher-time slot)',
  })
  @ApiResponse({ status: 201, description: 'Entry created' })
  createEntry(@Body() dto: CreateTimetableEntryDto, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.timetableService.createEntry(
      dto as unknown as Prisma.timetable_entriesUncheckedCreateInput,
      tenantId,
    );
  }

  @Post('entries/bulk')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Bulk create timetable entries' })
  @ApiResponse({ status: 201, description: 'Entries created' })
  bulkCreateEntries(
    @Body() dtos: CreateTimetableEntryDto[],
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.timetableService.bulkCreateEntries(
      dtos as unknown as Prisma.timetable_entriesUncheckedCreateInput[],
      tenantId,
    );
  }

  @Get('entries')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER)
  @ApiOperation({ summary: 'List timetable entries with optional filters' })
  findEntries(@Req() req: Request, @Query() query: TimetableEntriesQueryDto) {
    return this.timetableService.findEntries(req.user?.tenant_id ?? '', query);
  }

  @Get('entries/:id')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER)
  @ApiOperation({ summary: 'Get a timetable entry by ID' })
  @ApiParam({ name: 'id', format: 'uuid' })
  findEntry(@Param('id', ParseUUIDPipe) id: string, @Req() req: Request) {
    return this.timetableService.findEntryById(id, req.user?.tenant_id ?? '');
  }

  @Patch('entries/:id')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Update a timetable entry' })
  @ApiParam({ name: 'id', format: 'uuid' })
  updateEntry(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateTimetableEntryDto,
    @Req() req: Request,
  ) {
    return this.timetableService.updateEntry(
      id,
      req.user?.tenant_id ?? '',
      dto as unknown as Prisma.timetable_entriesUncheckedUpdateInput,
    );
  }

  @Delete('entries/:id')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Delete a timetable entry' })
  @ApiParam({ name: 'id', format: 'uuid' })
  removeEntry(@Param('id', ParseUUIDPipe) id: string, @Req() req: Request) {
    return this.timetableService.deleteEntry(id, req.user?.tenant_id ?? '');
  }

  // ========== SCHEDULE VIEWS ==========

  @Get('teacher/:teacherId/schedule')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER)
  @ApiOperation({
    summary: "Get a teacher's weekly schedule from the active timetable",
  })
  @ApiParam({ name: 'teacherId', format: 'uuid' })
  getTeacherSchedule(
    @Param('teacherId', ParseUUIDPipe) teacherId: string,
    @Req() req: Request,
  ) {
    return this.timetableService.getTeacherSchedule(
      teacherId,
      req.user?.tenant_id ?? '',
    );
  }

  @Get('class/:classSectionId/schedule')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER, UserRole.STUDENT)
  @ApiOperation({
    summary: "Get a class section's weekly schedule from the active timetable",
  })
  @ApiParam({ name: 'classSectionId', format: 'uuid' })
  getClassSchedule(
    @Param('classSectionId', ParseUUIDPipe) classSectionId: string,
    @Req() req: Request,
  ) {
    return this.timetableService.getClassSchedule(
      classSectionId,
      req.user?.tenant_id ?? '',
    );
  }

  // ========== CONFLICTS & AVAILABILITY ==========

  @Post('check-conflict')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER)
  @ApiOperation({
    summary: 'Check if a proposed time slot conflicts with existing entries',
  })
  checkConflict(@Body() dto: CheckConflictDto, @Req() req: Request) {
    return this.timetableService.checkConflicts(req.user?.tenant_id ?? '', dto);
  }

  @Post('check-slot-conflicts')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER)
  @ApiOperation({
    summary:
      'Check slot conflicts (returns string array of conflict descriptions)',
  })
  async checkSlotConflicts(
    @Body() dto: CheckSlotConflictsDto,
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    const result = await this.timetableService.checkConflicts(tenantId, {
      classSectionId: dto.class_section_id,
      teacherId: dto.teacher_id,
      dayOfWeek: dto.day_of_week,
      startTime: dto.start_time,
      endTime: dto.end_time,
      excludeEntryId: dto.excludeEntryId,
    });
    return result.hasConflict ? ['Time slot conflict detected'] : [];
  }

  @Get('available-slots')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER)
  @ApiOperation({
    summary: 'Get available time slots for a class and teacher on a given day',
  })
  getAvailableSlots(
    @Query() query: AvailableSlotsQueryDto,
    @Req() req: Request,
  ) {
    return this.timetableService.getAvailableSlots(
      req.user?.tenant_id ?? '',
      query,
    );
  }

  @Post('assign-teacher')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Assign a teacher to a subject and class' })
  @ApiResponse({ status: 201, description: 'Teacher assigned' })
  assignTeacher(@Body() dto: AssignTeacherDto, @Req() req: Request) {
    return this.timetableService.assignTeacher(req.user?.tenant_id ?? '', dto);
  }
}
