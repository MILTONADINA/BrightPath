import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  Query,
  UseGuards,
  Req,
  ParseUUIDPipe,
  HttpCode,
  HttpStatus,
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
import { TimetableService } from './timetable.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import {
  CheckConflictDto,
  CheckSlotConflictsDto,
  AvailableSlotsQueryDto,
  AssignTeacherDto,
} from './dto/timetable.dto';
import {
  TIMETABLE_READ_ROLES,
  TIMETABLE_WRITE_ROLES,
} from './timetable-policy.roles';
import { requireTenantId } from '../common/require-tenant-id';
import { requireActorId } from '../common/require-actor-id';
@ApiTags('Timetables')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('timetables')
@UseGuards(SupabaseGuard, RolesGuard)
export class TimetableEntriesController {
  constructor(private readonly timetableService: TimetableService) {}
  @Get('teacher/:teacherId/schedule')
  @Roles(...TIMETABLE_READ_ROLES)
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
      requireTenantId(req.user?.tenant_id),
      requireActorId(req.user?.sub),
    );
  }

  @Get('class/:classSectionId/schedule')
  @Roles(...TIMETABLE_READ_ROLES, UserRole.STUDENT)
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
      requireTenantId(req.user?.tenant_id),
      requireActorId(req.user?.sub),
    );
  }

  @Post('check-conflict')
  @HttpCode(HttpStatus.OK)
  @Roles(...TIMETABLE_READ_ROLES)
  @ApiOperation({
    summary: 'Check if a proposed time slot conflicts with existing entries',
  })
  checkConflict(@Body() dto: CheckConflictDto, @Req() req: Request) {
    return this.timetableService.checkConflicts(
      requireTenantId(req.user?.tenant_id),
      dto,
      requireActorId(req.user?.sub),
    );
  }

  @Post('check-slot-conflicts')
  @HttpCode(HttpStatus.OK)
  @Roles(...TIMETABLE_READ_ROLES)
  @ApiOperation({
    summary:
      'Check slot conflicts (returns string array of conflict descriptions)',
  })
  async checkSlotConflicts(
    @Body() dto: CheckSlotConflictsDto,
    @Req() req: Request,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    const result = await this.timetableService.checkConflicts(
      tenantId,
      {
        classSectionId: dto.class_section_id,
        teacherId: dto.teacher_id,
        dayOfWeek: dto.day_of_week,
        startTime: dto.start_time,
        endTime: dto.end_time,
        excludeEntryId: dto.excludeEntryId,
      },
      requireActorId(req.user?.sub),
    );
    return result.hasConflict ? ['Time slot conflict detected'] : [];
  }

  @Get('available-slots')
  @Roles(...TIMETABLE_READ_ROLES)
  @ApiOperation({
    summary: 'Get available time slots for a class and teacher on a given day',
  })
  getAvailableSlots(
    @Query() query: AvailableSlotsQueryDto,
    @Req() req: Request,
  ) {
    return this.timetableService.getAvailableSlots(
      requireTenantId(req.user?.tenant_id),
      query,
      requireActorId(req.user?.sub),
    );
  }

  @Post('assign-teacher')
  @Roles(...TIMETABLE_WRITE_ROLES)
  @ApiOperation({ summary: 'Assign a teacher to a subject and class' })
  @ApiResponse({ status: 201, description: 'Teacher assigned' })
  assignTeacher(@Body() dto: AssignTeacherDto, @Req() req: Request) {
    return this.timetableService.assignTeacher(
      requireTenantId(req.user?.tenant_id),
      dto,
      requireActorId(req.user?.sub),
    );
  }
}
