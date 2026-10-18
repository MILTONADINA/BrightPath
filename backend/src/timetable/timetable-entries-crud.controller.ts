import {
  Controller,
  Get,
  Post,
  Patch,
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
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import { Request } from 'express';
import { Prisma } from '@prisma/client';
import { TimetableEntriesService } from './timetable-entries.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { ApiBulkTimetableEntriesBody } from './timetable-entry-bulk-api.decorator';
import {
  CreateTimetableEntryDto,
  BulkTimetableEntriesArrayPipe,
  UpdateTimetableEntryDto,
  TimetableEntriesQueryDto,
} from './dto/timetable.dto';
import {
  TIMETABLE_READ_ROLES,
  TIMETABLE_WRITE_ROLES,
} from './timetable-policy.roles';
import { requireTenantId } from '../common/require-tenant-id';
import { requireActorId } from '../common/require-actor-id';

/**
 * Timetable Entries CRUD Controller
 * Handles create/read/update/delete of individual timetable entries.
 */
@ApiTags('Timetables')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('timetables')
@UseGuards(SupabaseGuard, RolesGuard)
export class TimetableEntriesCrudController {
  constructor(private readonly entriesService: TimetableEntriesService) {}

  // ========== TIMETABLE ENTRIES ==========

  @Post('entries')
  @Roles(...TIMETABLE_WRITE_ROLES)
  @ApiOperation({
    summary: 'Create a timetable entry (class-subject-teacher-time slot)',
  })
  @ApiResponse({ status: 201, description: 'Entry created' })
  createEntry(@Body() dto: CreateTimetableEntryDto, @Req() req: Request) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.entriesService.createEntry(
      dto as unknown as Prisma.timetable_entriesUncheckedCreateInput,
      tenantId,
      requireActorId(req.user?.sub),
    );
  }

  @Post('entries/bulk')
  @Roles(...TIMETABLE_WRITE_ROLES)
  @ApiOperation({ summary: 'Bulk create timetable entries' })
  @ApiBulkTimetableEntriesBody()
  @ApiResponse({ status: 201, description: 'Entries created' })
  bulkCreateEntries(
    @Body(BulkTimetableEntriesArrayPipe) dtos: CreateTimetableEntryDto[],
    @Req() req: Request,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.entriesService.bulkCreateEntries(
      dtos as unknown as Prisma.timetable_entriesUncheckedCreateInput[],
      tenantId,
      requireActorId(req.user?.sub),
    );
  }

  @Get('entries')
  @Roles(...TIMETABLE_READ_ROLES)
  @ApiOperation({ summary: 'List timetable entries with optional filters' })
  findEntries(@Req() req: Request, @Query() query: TimetableEntriesQueryDto) {
    return this.entriesService.findEntries(
      requireTenantId(req.user?.tenant_id),
      query,
      requireActorId(req.user?.sub),
    );
  }

  // MUST precede 'entries/:id' — otherwise NestJS matches 'all' as :id and the
  // ParseUUIDPipe 400s. The schedule-creator grid needs every tenant entry.
  @Get('entries/all')
  @Roles(...TIMETABLE_READ_ROLES)
  @ApiOperation({
    summary: 'All timetable entries for the tenant (unfiltered)',
  })
  findAllEntries(
    @Req() req: Request,
    @Query() query: TimetableEntriesQueryDto,
  ) {
    return this.entriesService.findEntries(
      requireTenantId(req.user?.tenant_id),
      query,
      requireActorId(req.user?.sub),
    );
  }

  @Get('entries/:id')
  @Roles(...TIMETABLE_READ_ROLES)
  @ApiOperation({ summary: 'Get a timetable entry by ID' })
  @ApiParam({ name: 'id', format: 'uuid' })
  findEntry(@Param('id', ParseUUIDPipe) id: string, @Req() req: Request) {
    return this.entriesService.findEntryById(
      id,
      requireTenantId(req.user?.tenant_id),
      requireActorId(req.user?.sub),
    );
  }

  @Patch('entries/:id')
  @Roles(...TIMETABLE_WRITE_ROLES)
  @ApiOperation({ summary: 'Update a timetable entry' })
  @ApiParam({ name: 'id', format: 'uuid' })
  updateEntry(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateTimetableEntryDto,
    @Req() req: Request,
  ) {
    return this.entriesService.updateEntry(
      id,
      requireTenantId(req.user?.tenant_id),
      dto,
      requireActorId(req.user?.sub),
    );
  }
}
