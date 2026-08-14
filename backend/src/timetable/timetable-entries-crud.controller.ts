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
import { TimetableEntriesService } from './timetable-entries.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { ApiBulkTimetableEntriesBody } from './timetable-entry-bulk-api.decorator';
import {
  CreateTimetableEntryDto,
  BulkTimetableEntriesArrayPipe,
  UpdateTimetableEntryDto,
  TimetableEntriesQueryDto,
} from './dto/timetable.dto';

/**
 * Timetable Entries CRUD Controller
 * Handles create/read/update/delete of individual timetable entries.
 */
@ApiTags('Timetables')
@ApiBearerAuth('supabase-jwt')
@Controller('timetables')
@UseGuards(SupabaseGuard, RolesGuard)
export class TimetableEntriesCrudController {
  constructor(
    private readonly timetableService: TimetableService,
    private readonly entriesService: TimetableEntriesService,
  ) {}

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
  @ApiBulkTimetableEntriesBody()
  @ApiResponse({ status: 201, description: 'Entries created' })
  bulkCreateEntries(
    @Body(BulkTimetableEntriesArrayPipe) dtos: CreateTimetableEntryDto[],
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

  // MUST precede 'entries/:id' — otherwise NestJS matches 'all' as :id and the
  // ParseUUIDPipe 400s. The schedule-creator grid needs every tenant entry.
  @Get('entries/all')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER)
  @ApiOperation({
    summary: 'All timetable entries for the tenant (unfiltered)',
  })
  findAllEntries(
    @Req() req: Request,
    @Query() query: TimetableEntriesQueryDto,
  ) {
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
      dto,
    );
  }

  @Delete('entries/:id')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Delete a timetable entry' })
  @ApiParam({ name: 'id', format: 'uuid' })
  removeEntry(@Param('id', ParseUUIDPipe) id: string, @Req() req: Request) {
    return this.timetableService.deleteEntry(id, req.user?.tenant_id ?? '');
  }

  @Delete('class/:classId/clear')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Clear all timetable entries for a class section' })
  @ApiParam({ name: 'classId', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Class timetable cleared' })
  clearClassTimetable(
    @Param('classId', ParseUUIDPipe) classId: string,
    @Req() req: Request,
  ) {
    return this.entriesService.clearByClass(classId, req.user?.tenant_id ?? '');
  }
}
