import { Controller, Get, UseGuards } from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { SkipRoles } from '../auth/skip-roles.decorator';

/**
 * TertiaryExamsController — university exam periods & timetable reads.
 *
 * There is no backing `exam_periods` / tertiary exam-timetable table in the
 * schema (the K-12 exam timetable lives in exam_timetable_entries, served by
 * ExamSlotsController). These reads therefore return a well-formed empty list
 * so the university exam pages render an empty state instead of 404-ing.
 */
@ApiTags('Tertiary Exams')
@ApiBearerAuth('supabase-jwt')
@Controller('university/exams')
@UseGuards(SupabaseGuard, RolesGuard)
@SkipRoles()
export class TertiaryExamsController {
  @Get('periods')
  @ApiOperation({ summary: 'List university exam periods' })
  @ApiResponse({
    status: 200,
    description: 'Exam periods (empty until backed)',
  })
  listPeriods(): unknown[] {
    return [];
  }

  @Get('timetable')
  @ApiOperation({ summary: 'List university exam timetable entries' })
  @ApiResponse({ status: 200, description: 'Timetable (empty until backed)' })
  listTimetable(): unknown[] {
    return [];
  }
}
