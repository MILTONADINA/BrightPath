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
  CreateTimetableDto,
  UpdateTimetableDto,
  TimetableQueryDto,
  CreateTimetableEntryDto,
  UpdateTimetableEntryDto,
  TimetableEntriesQueryDto,
  CheckConflictDto,
  CheckSlotConflictsDto,
  AvailableSlotsQueryDto,
  AssignTeacherDto,
} from './dto/timetable.dto';

@ApiTags('Timetables')
@ApiBearerAuth('supabase-jwt')
@Controller('timetables')
@UseGuards(SupabaseGuard, RolesGuard)
export class TimetableController {
  constructor(private readonly timetableService: TimetableService) {}

  // ========== TIMETABLES ==========

  @ApiOperation({ summary: 'Create timetable' })
  @ApiResponse({ status: 201, description: 'Create timetable' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  @Post()
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Create a timetable' })
  @ApiResponse({ status: 201, description: 'Timetable created' })
  create(@Body() dto: CreateTimetableDto, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.timetableService.create(dto as unknown as Prisma.timetablesUncheckedCreateInput, tenantId);
  }

  @Get()
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER)
  @ApiOperation({ summary: 'List timetables with optional filters' })
  @ApiResponse({ status: 200, description: 'Timetable list' })
  findAll(@Req() req: Request, @Query() query: TimetableQueryDto) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.timetableService.findAll(tenantId, {
      academicYearId: query.academicYearId,
      termId: query.termId,
      isActive: query.isActive === 'true' ? true : query.isActive === 'false' ? false : undefined,
    });
  }

  @Get('active')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER, UserRole.STUDENT)
  @ApiOperation({ summary: 'Get the currently active timetable' })
  @ApiResponse({ status: 200, description: 'Active timetable with entries' })
  findActive(@Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.timetableService.findActive(tenantId);
  }

  @Get('stats')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Get timetable statistics (coverage, conflicts, etc.)' })
  @ApiResponse({ status: 200, description: 'Timetable stats' })
  getStats(@Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.timetableService.getStats(tenantId);
  }

  @Get(':id')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER)
  @ApiOperation({ summary: 'Get a timetable by ID' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Timetable with entries' })
  findOne(@Param('id', ParseUUIDPipe) id: string, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.timetableService.findById(id, tenantId);
  }

  @Patch(':id')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Update a timetable' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Timetable updated' })
  update(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateTimetableDto, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.timetableService.update(id, tenantId, dto as unknown as Prisma.timetablesUncheckedUpdateInput); // DTO→Prisma type bridge
  }

  @Delete(':id')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Delete a timetable' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Timetable deleted' })
  remove(@Param('id', ParseUUIDPipe) id: string, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.timetableService.delete(id, tenantId);
  }

  @Post(':id/activate')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Set a timetable as the active timetable (deactivates others)' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Timetable activated' })
  setActive(@Param('id', ParseUUIDPipe) id: string, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.timetableService.setActive(id, tenantId);
  }

  @Post(':id/clear')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Remove all entries from a timetable' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Timetable cleared' })
  clearTimetable(@Param('id', ParseUUIDPipe) id: string, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.timetableService.clearTimetable(id, tenantId);
  }

  // ========== TIMETABLE ENTRIES ==========

  @Post('entries')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Create a timetable entry (class-subject-teacher-time slot)' })
  @ApiResponse({ status: 201, description: 'Entry created' })
  createEntry(@Body() dto: CreateTimetableEntryDto, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.timetableService.createEntry(dto as unknown as Prisma.timetable_entriesUncheckedCreateInput, tenantId);
  }

  @Post('entries/bulk')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Bulk create timetable entries' })
  @ApiResponse({ status: 201, description: 'Entries created' })
  bulkCreateEntries(@Body() dtos: CreateTimetableEntryDto[], @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.timetableService.bulkCreateEntries(dtos as unknown as Prisma.timetable_entriesUncheckedCreateInput[], tenantId);
  }

  @Get('entries')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER)
  @ApiOperation({ summary: 'List timetable entries with optional filters' })
  @ApiResponse({ status: 200, description: 'Entry list' })
  findEntries(@Req() req: Request, @Query() query: TimetableEntriesQueryDto) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.timetableService.findEntries(tenantId, query);
  }

  @Get('entries/:id')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER)
  @ApiOperation({ summary: 'Get a timetable entry by ID' })
  @ApiParam({ name: 'id', format: 'uuid' })
  findEntry(@Param('id', ParseUUIDPipe) id: string, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.timetableService.findEntryById(id, tenantId);
  }

  @Patch('entries/:id')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Update a timetable entry' })
  @ApiParam({ name: 'id', format: 'uuid' })
  updateEntry(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateTimetableEntryDto, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.timetableService.updateEntry(id, tenantId, dto as unknown as Prisma.timetable_entriesUncheckedUpdateInput); // DTO→Prisma type bridge
  }

  @Delete('entries/:id')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Delete a timetable entry' })
  @ApiParam({ name: 'id', format: 'uuid' })
  removeEntry(@Param('id', ParseUUIDPipe) id: string, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.timetableService.deleteEntry(id, tenantId);
  }

  // ========== SCHEDULE VIEWS ==========

  @Get('teacher/:teacherId/schedule')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER)
  @ApiOperation({ summary: 'Get a teacher\'s weekly schedule from the active timetable' })
  @ApiParam({ name: 'teacherId', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Teacher schedule organized by day of week' })
  getTeacherSchedule(@Param('teacherId', ParseUUIDPipe) teacherId: string, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.timetableService.getTeacherSchedule(teacherId, tenantId);
  }

  @Get('class/:classSectionId/schedule')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER, UserRole.STUDENT)
  @ApiOperation({ summary: 'Get a class section\'s weekly schedule from the active timetable' })
  @ApiParam({ name: 'classSectionId', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Class schedule organized by day of week' })
  getClassSchedule(@Param('classSectionId', ParseUUIDPipe) classSectionId: string, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.timetableService.getClassSchedule(classSectionId, tenantId);
  }

  // ========== CONFLICTS & AVAILABILITY ==========

  @Post('check-conflict')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER)
  @ApiOperation({ summary: 'Check if a proposed time slot conflicts with existing entries' })
  @ApiResponse({ status: 200, description: 'Conflict check result with details' })
  checkConflict(@Body() dto: CheckConflictDto, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.timetableService.checkConflicts(tenantId, dto);
  }

  @Post('check-slot-conflicts')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER)
  @ApiOperation({ summary: 'Check slot conflicts (returns string array of conflict descriptions)' })
  @ApiResponse({ status: 200, description: 'Array of conflict descriptions (empty = no conflicts)' })
  async checkSlotConflicts(@Body() dto: CheckSlotConflictsDto, @Req() req: Request) {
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
  @ApiOperation({ summary: 'Get available time slots for a class and teacher on a given day' })
  @ApiResponse({ status: 200, description: 'Available time slots' })
  getAvailableSlots(@Query() query: AvailableSlotsQueryDto, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.timetableService.getAvailableSlots(tenantId, query);
  }

  @Post('assign-teacher')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Assign a teacher to a subject and class' })
  @ApiResponse({ status: 201, description: 'Teacher assigned' })
  assignTeacher(@Body() dto: AssignTeacherDto, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.timetableService.assignTeacher(tenantId, dto);
  }
}
