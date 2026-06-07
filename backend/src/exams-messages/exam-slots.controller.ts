import { Controller, Get, Query, Request, UseGuards } from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { SkipRoles } from '../auth/skip-roles.decorator';
import { ExamSlotsService, ExamSlotView } from './exam-slots.service';
import { ExamSlotsQueryDto } from './dto/exam-slots-query.dto';

interface AuthenticatedRequest {
  user: { sub: string };
}

/**
 * ExamSlotsController — term-scoped exam timetable slots for the teacher portal.
 * Projects exam_timetable_entries into the flat ExamSlot shape the page renders.
 */
@ApiTags('Exam Timetable Slots')
@ApiBearerAuth('supabase-jwt')
@Controller('exams/timetable')
@UseGuards(SupabaseGuard, RolesGuard)
@SkipRoles()
export class ExamSlotsController {
  constructor(private readonly examSlots: ExamSlotsService) {}

  @Get('slots')
  @ApiOperation({ summary: 'List exam timetable slots for a term' })
  @ApiResponse({ status: 200, description: 'Exam slots for the tenant/term' })
  listSlots(
    @Query() query: ExamSlotsQueryDto,
    @Request() req: AuthenticatedRequest,
  ): Promise<ExamSlotView[]> {
    return this.examSlots.listSlots(req.user.sub, query.term_id);
  }
}
