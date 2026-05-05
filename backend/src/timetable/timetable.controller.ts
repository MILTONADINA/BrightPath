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
} from './dto/timetable.dto';

@ApiTags('Timetables')
@ApiBearerAuth('supabase-jwt')
@Controller('timetables')
@UseGuards(SupabaseGuard, RolesGuard)
export class TimetableController {
  constructor(private readonly timetableService: TimetableService) {}

  // ========== TIMETABLES ==========

  @Post()
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Create a timetable' })
  @ApiResponse({ status: 201, description: 'Timetable created' })
  create(@Body() dto: CreateTimetableDto, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.timetableService.create(
      dto as unknown as Prisma.timetablesUncheckedCreateInput,
      tenantId,
    );
  }

  @Get()
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER)
  @ApiOperation({ summary: 'List timetables with optional filters' })
  findAll(@Req() req: Request, @Query() query: TimetableQueryDto) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.timetableService.findAll(tenantId, {
      academicYearId: query.academicYearId,
      termId: query.termId,
      isActive:
        query.isActive === 'true'
          ? true
          : query.isActive === 'false'
            ? false
            : undefined,
    });
  }

  @Get('active')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER, UserRole.STUDENT)
  @ApiOperation({ summary: 'Get the currently active timetable' })
  findActive(@Req() req: Request) {
    return this.timetableService.findActive(req.user?.tenant_id ?? '');
  }

  @Get('stats')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({
    summary: 'Get timetable statistics (coverage, conflicts, etc.)',
  })
  getStats(@Req() req: Request) {
    return this.timetableService.getStats(req.user?.tenant_id ?? '');
  }

  @Get(':id')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER)
  @ApiOperation({ summary: 'Get a timetable by ID' })
  @ApiParam({ name: 'id', format: 'uuid' })
  findOne(@Param('id', ParseUUIDPipe) id: string, @Req() req: Request) {
    return this.timetableService.findById(id, req.user?.tenant_id ?? '');
  }

  @Patch(':id')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Update a timetable' })
  @ApiParam({ name: 'id', format: 'uuid' })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateTimetableDto,
    @Req() req: Request,
  ) {
    return this.timetableService.update(
      id,
      req.user?.tenant_id ?? '',
      dto as unknown as Prisma.timetablesUncheckedUpdateInput,
    );
  }

  @Delete(':id')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Delete a timetable' })
  @ApiParam({ name: 'id', format: 'uuid' })
  remove(@Param('id', ParseUUIDPipe) id: string, @Req() req: Request) {
    return this.timetableService.delete(id, req.user?.tenant_id ?? '');
  }

  @Post(':id/activate')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({
    summary: 'Set a timetable as the active timetable (deactivates others)',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  setActive(@Param('id', ParseUUIDPipe) id: string, @Req() req: Request) {
    return this.timetableService.setActive(id, req.user?.tenant_id ?? '');
  }

  @Post(':id/clear')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Remove all entries from a timetable' })
  @ApiParam({ name: 'id', format: 'uuid' })
  clearTimetable(@Param('id', ParseUUIDPipe) id: string, @Req() req: Request) {
    return this.timetableService.clearTimetable(id, req.user?.tenant_id ?? '');
  }
}
