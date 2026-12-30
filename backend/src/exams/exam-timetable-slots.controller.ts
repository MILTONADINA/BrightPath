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
import { ExamTimetableSlotsService } from './exam-timetable-slots.service';
import { PracticeTestResultsService } from './practice-test-results.service';
import { PracticeTestsService } from './practice-tests.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { ParentChildGuard } from '../common/guards/parent-child.guard';
import { Roles } from '../auth/roles.decorator';
import {
  EXAM_TIMETABLE_SLOT_ROLES,
  PRACTICE_READ_ROLES,
  PRACTICE_SUBMIT_ROLES,
  PRACTICE_UNAVAILABLE,
} from './exam-timetable-slot-roles';
import {
  CreateExamSlotDto,
  ListExamSlotsQueryDto,
  ListPracticeTestsQueryDto,
  SubmitPracticeTestResultDto,
  UpdateExamSlotDto,
} from './dto/exam-timetable-slots.dto';
import { examSlotCaller } from './exam-slot-request.helper';

/** Term-scoped exam slots (/exams/timetable/slots) and practice-test results
 * (/exams/practice-tests/results), each school-scoped (INV-TENANCY-034). */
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
  listSlots(
    @Query() query: ListExamSlotsQueryDto,
    @Req() req: RoleScopedRequest,
  ) {
    const c = examSlotCaller(req);
    return this.slots.list(c.actor, query, c.scope);
  }

  @Post('timetable/slots')
  @Roles(...EXAM_TIMETABLE_SLOT_ROLES)
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Create a term-scoped exam timetable slot' })
  @ApiResponse({ status: 201, description: 'Slot created' })
  @ApiResponse({ status: 404, description: 'Term or course not found' })
  createSlot(@Body() dto: CreateExamSlotDto, @Req() req: RoleScopedRequest) {
    const c = examSlotCaller(req);
    return this.slots.create(c.actor, dto, c.scope, c.named);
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
    @Req() req: RoleScopedRequest,
  ) {
    const c = examSlotCaller(req);
    return this.slots.update(c.actor, slotId, dto, c.scope);
  }

  @Delete('timetable/slots/:slotId')
  @Roles(...EXAM_TIMETABLE_SLOT_ROLES)
  @ApiOperation({ summary: 'Soft-delete a term-scoped exam timetable slot' })
  @ApiParam({ name: 'slotId', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Slot deleted' })
  @ApiResponse({ status: 404, description: 'Slot not found for tenant' })
  deleteSlot(
    @Param('slotId', ParseUUIDPipe) slotId: string,
    @Req() req: RoleScopedRequest,
  ) {
    const c = examSlotCaller(req);
    return this.slots.remove(c.actor, slotId, c.scope);
  }

  // ---- Practice tests: list modules (KCPE/BECE prep) + submit a result ----
  @Get('practice-tests')
  @Roles(...PRACTICE_READ_ROLES)
  @ApiOperation({ summary: 'List tenant-scoped practice-test modules' })
  @ApiResponse({ status: 200, description: 'Practice-test modules returned' })
  @ApiResponse({ status: 503, description: PRACTICE_UNAVAILABLE })
  listPracticeTests(
    @Query() q: ListPracticeTestsQueryDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.practiceTests.list(examSlotCaller(req).actor, q.subject);
  }

  @Post('practice-tests/results')
  @Roles(...PRACTICE_SUBMIT_ROLES)
  // ParentChildGuard forces a STUDENT caller to own the body studentId (read
  // from req.body.studentId) — else a student could attribute a fabricated
  // result to any in-tenant student. Staff are school-scoped in the service.
  @UseGuards(ParentChildGuard)
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Submit a practice-test attempt result' })
  @ApiResponse({ status: 201, description: 'Result persisted' })
  @ApiResponse({ status: 503, description: PRACTICE_UNAVAILABLE })
  @ApiResponse({ status: 403, description: 'Not your own student record' })
  @ApiResponse({ status: 404, description: 'Student not found for tenant' })
  submitPracticeResult(
    @Body() dto: SubmitPracticeTestResultDto,
    @Req() req: RoleScopedRequest,
  ) {
    const c = examSlotCaller(req);
    return this.practice.submit(c.actor, dto, c.scope);
  }
}
