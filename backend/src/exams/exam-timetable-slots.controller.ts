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
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiParam,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { Request } from 'express';
import { ExamTimetableSlotsService } from './exam-timetable-slots.service';
import { PracticeTestResultsService } from './practice-test-results.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { ParentChildGuard } from '../common/guards/parent-child.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import {
  CreateExamSlotDto,
  ListExamSlotsQueryDto,
  SubmitPracticeTestResultDto,
  UpdateExamSlotDto,
} from './dto/exam-timetable-slots.dto';

const SLOT_ROLES = [
  UserRole.ADMIN,
  UserRole.TEACHER,
  UserRole.EXAM_OFFICER,
  UserRole.PRINCIPAL,
] as const;

/**
 * ExamTimetableSlotsController — term-scoped exam slots
 * (/exams/timetable/slots) plus practice-test result submission
 * (/exams/practice-tests/results). Matches the portal
 * teacher/assessments-and-grades.ts and exams/reports.ts services.
 */
@ApiTags('Exams')
@ApiBearerAuth('supabase-jwt')
@Controller('exams')
@UseGuards(SupabaseGuard, RolesGuard)
export class ExamTimetableSlotsController {
  constructor(
    private readonly slots: ExamTimetableSlotsService,
    private readonly practice: PracticeTestResultsService,
  ) {}

  // ---- Term-scoped exam slots ----
  @Get('timetable/slots')
  @Roles(...SLOT_ROLES)
  @ApiOperation({ summary: 'List term-scoped exam timetable slots' })
  @ApiResponse({ status: 200, description: 'Slots returned' })
  listSlots(@Query() query: ListExamSlotsQueryDto, @Req() req: Request) {
    return this.slots.list(req.user?.sub ?? '', query);
  }

  @Post('timetable/slots')
  @Roles(...SLOT_ROLES)
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Create a term-scoped exam timetable slot' })
  @ApiResponse({ status: 201, description: 'Slot created' })
  @ApiResponse({ status: 404, description: 'Term or course not found' })
  createSlot(@Body() dto: CreateExamSlotDto, @Req() req: Request) {
    return this.slots.create(req.user?.sub ?? '', dto);
  }

  @Patch('timetable/slots/:slotId')
  @Roles(...SLOT_ROLES)
  @ApiOperation({ summary: 'Update a term-scoped exam timetable slot' })
  @ApiParam({ name: 'slotId', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Slot updated' })
  @ApiResponse({ status: 404, description: 'Slot not found for tenant' })
  updateSlot(
    @Param('slotId', ParseUUIDPipe) slotId: string,
    @Body() dto: UpdateExamSlotDto,
    @Req() req: Request,
  ) {
    return this.slots.update(req.user?.sub ?? '', slotId, dto);
  }

  @Delete('timetable/slots/:slotId')
  @Roles(...SLOT_ROLES)
  @ApiOperation({ summary: 'Soft-delete a term-scoped exam timetable slot' })
  @ApiParam({ name: 'slotId', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Slot deleted' })
  @ApiResponse({ status: 404, description: 'Slot not found for tenant' })
  deleteSlot(
    @Param('slotId', ParseUUIDPipe) slotId: string,
    @Req() req: Request,
  ) {
    return this.slots.remove(req.user?.sub ?? '', slotId);
  }

  // ---- Practice test results ----
  @Post('practice-tests/results')
  @Roles(
    UserRole.ADMIN,
    UserRole.TEACHER,
    UserRole.EXAM_OFFICER,
    UserRole.STUDENT,
  )
  // ParentChildGuard forces a STUDENT caller to own the body studentId (the
  // guard reads req.body.studentId): without it, a student could attribute a
  // fabricated practice-test result to ANY in-tenant student by enumerating
  // UUIDs. Staff roles (hierarchy < 80) short-circuit through unaffected.
  @UseGuards(ParentChildGuard)
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Submit a practice-test attempt result' })
  @ApiResponse({ status: 201, description: 'Result persisted' })
  @ApiResponse({ status: 403, description: 'Not your own student record' })
  @ApiResponse({ status: 404, description: 'Student not found for tenant' })
  submitPracticeResult(
    @Body() dto: SubmitPracticeTestResultDto,
    @Req() req: Request,
  ) {
    return this.practice.submit(req.user?.sub ?? '', dto);
  }
}
