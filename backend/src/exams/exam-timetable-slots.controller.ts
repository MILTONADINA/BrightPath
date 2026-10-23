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
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import { Request } from 'express';
import { ExamTimetableSlotsService } from './exam-timetable-slots.service';
import { PracticeTestResultsService } from './practice-test-results.service';
import { PracticeTestsService } from './practice-tests.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { ParentChildGuard } from '../common/guards/parent-child.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { EXAM_TIMETABLE_SLOT_ROLES } from './exam-timetable-slot-roles';
import {
  CreateExamSlotDto,
  ListExamSlotsQueryDto,
  ListPracticeTestsQueryDto,
  SubmitPracticeTestResultDto,
  UpdateExamSlotDto,
} from './dto/exam-timetable-slots.dto';
import { requireActorId } from '../common/require-actor-id';

// Student-facing prep reads: staff + the students/parents who sit the tests.
const PRACTICE_READ_ROLES = [
  ...EXAM_TIMETABLE_SLOT_ROLES,
  UserRole.STUDENT,
  UserRole.PARENT,
] as const;

/**
 * ExamTimetableSlotsController — term-scoped exam slots
 * (/exams/timetable/slots) plus practice-test result submission
 * (/exams/practice-tests/results). Matches the portal
 * teacher/assessments-and-grades.ts and exams/reports.ts services.
 */
@ApiTags('Exams')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('exams')
@UseGuards(SupabaseGuard, RolesGuard)
export class ExamTimetableSlotsController {
  constructor(
    private readonly slots: ExamTimetableSlotsService,
    private readonly practice: PracticeTestResultsService,
    private readonly practiceTests: PracticeTestsService,
  ) {}

  // ---- Term-scoped exam slots ----
  @Get('timetable/slots')
  @Roles(...EXAM_TIMETABLE_SLOT_ROLES)
  @ApiOperation({ summary: 'List term-scoped exam timetable slots' })
  @ApiResponse({ status: 200, description: 'Slots returned' })
  listSlots(@Query() query: ListExamSlotsQueryDto, @Req() req: Request) {
    return this.slots.list(requireActorId(req.user?.sub), query);
  }

  @Post('timetable/slots')
  @Roles(...EXAM_TIMETABLE_SLOT_ROLES)
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Create a term-scoped exam timetable slot' })
  @ApiResponse({ status: 201, description: 'Slot created' })
  @ApiResponse({ status: 404, description: 'Term or course not found' })
  createSlot(@Body() dto: CreateExamSlotDto, @Req() req: Request) {
    return this.slots.create(requireActorId(req.user?.sub), dto);
  }

  @Patch('timetable/slots/:slotId')
  @Roles(...EXAM_TIMETABLE_SLOT_ROLES)
  @ApiOperation({ summary: 'Update a term-scoped exam timetable slot' })
  @ApiParam({ name: 'slotId', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Slot updated' })
  @ApiResponse({ status: 404, description: 'Slot not found for tenant' })
  updateSlot(
    @Param('slotId', ParseUUIDPipe) slotId: string,
    @Body() dto: UpdateExamSlotDto,
    @Req() req: Request,
  ) {
    return this.slots.update(requireActorId(req.user?.sub), slotId, dto);
  }

  @Delete('timetable/slots/:slotId')
  @Roles(...EXAM_TIMETABLE_SLOT_ROLES)
  @ApiOperation({ summary: 'Soft-delete a term-scoped exam timetable slot' })
  @ApiParam({ name: 'slotId', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Slot deleted' })
  @ApiResponse({ status: 404, description: 'Slot not found for tenant' })
  deleteSlot(
    @Param('slotId', ParseUUIDPipe) slotId: string,
    @Req() req: Request,
  ) {
    return this.slots.remove(requireActorId(req.user?.sub), slotId);
  }

  // ---- Practice tests: list modules (KCPE/BECE prep) + submit a result ----
  @Get('practice-tests')
  @Roles(...PRACTICE_READ_ROLES)
  @ApiOperation({ summary: 'List tenant-scoped practice-test modules' })
  @ApiResponse({ status: 200, description: 'Practice-test modules returned' })
  listPracticeTests(
    @Query() q: ListPracticeTestsQueryDto,
    @Req() req: Request,
  ) {
    return this.practiceTests.list(requireActorId(req.user?.sub), q.subject);
  }

  @Post('practice-tests/results')
  @Roles(
    UserRole.ADMIN,
    UserRole.TEACHER,
    UserRole.EXAM_OFFICER,
    UserRole.PRINCIPAL,
    UserRole.STUDENT,
  )
  // ParentChildGuard forces a STUDENT caller to own the body studentId (read
  // from req.body.studentId) — else a student could attribute a fabricated
  // result to any in-tenant student. Staff roles short-circuit through.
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
    return this.practice.submit(requireActorId(req.user?.sub), dto);
  }
}
