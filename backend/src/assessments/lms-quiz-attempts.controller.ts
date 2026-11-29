import {
  Body,
  Controller,
  Get,
  Header,
  Headers,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiHeader,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { SupabaseGuard } from '../auth/supabase.guard';
import { type RoleScopedRequest, RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { LmsQuizAttemptsService } from './lms-quiz-attempts.service';
import {
  LmsQuizAnswerSaveDto,
  LmsQuizAttemptAllocateDto,
} from './dto/lms-quiz-model.dto';
import {
  LmsQuizAnswerSavedDto,
  LmsQuizOwnAttemptRecordDto,
  LmsQuizOwnAttemptViewDto,
} from './dto/lms-quiz-model-response.dto';
import { requireLmsIdempotencyKey } from './lms-quiz-journey.helper';
import { requireTenantId } from '../common/require-tenant-id';

/**
 * BPB-LMS-QUIZ-MODEL learner attempts (FR-007, FR-008). The learner is the
 * caller's own student record; the server picks the attempt number and binds
 * the current quiz version. Learner payloads never carry keys or results.
 */
@ApiTags('LMS Quizzes')
@ApiBearerAuth('supabase-jwt')
@Controller('lms')
@UseGuards(SupabaseGuard, RolesGuard)
@Roles(UserRole.STUDENT)
export class LmsQuizAttemptsController {
  constructor(private readonly attempts: LmsQuizAttemptsService) {}

  @Post('quizzes/:id/attempts')
  @Throttle({ long: { limit: 10, ttl: 60000 } })
  @ApiOperation({
    summary: 'Allocate an attempt (server-chosen number, idempotent)',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({
    status: 409,
    description: 'ATTEMPT_ALLOWANCE_EXHAUSTED or QUIZ_WINDOW_CLOSED',
  })
  @ApiResponse({
    status: 201,
    type: LmsQuizOwnAttemptRecordDto,
    description: 'Created',
  })
  allocate(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: LmsQuizAttemptAllocateDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.attempts.allocate(req.user.sub, id, dto);
  }

  @Put('attempts/:id/answers/:questionId')
  // OP-DEDUP-QUIZ: kept from the removed feature 70 duplicate handler — the
  // stricter 60/min limit, a mandatory Idempotency-Key and a tenant-bound caller.
  @Throttle({ long: { limit: 60, ttl: 60000 } })
  @ApiHeader({ name: 'Idempotency-Key', required: true })
  @ApiOperation({ summary: 'Save one versioned answer entry' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiParam({ name: 'questionId', format: 'uuid' })
  @ApiOkResponse({ type: LmsQuizAnswerSavedDto })
  @ApiResponse({
    status: 409,
    description: 'ATTEMPT_NOT_ACTIVE or ATTEMPT_ANSWER_SEQUENCE_CONFLICT',
  })
  save(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('questionId', ParseUUIDPipe) questionId: string,
    @Body() dto: LmsQuizAnswerSaveDto,
    @Req() req: RoleScopedRequest,
    @Headers('idempotency-key') key?: string,
  ) {
    requireLmsIdempotencyKey(key);
    requireTenantId(req.user.tenant_id);
    return this.attempts.saveAnswer(req.user.sub, id, questionId, dto);
  }

  @Get('attempts/:id')
  @Header('Cache-Control', 'private, no-store')
  @ApiOperation({ summary: "The caller's own attempt on its bound version" })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOkResponse({ type: LmsQuizOwnAttemptViewDto })
  get(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: RoleScopedRequest,
  ): Promise<LmsQuizOwnAttemptViewDto> {
    requireTenantId(req.user.tenant_id);
    return this.attempts.getAttempt(req.user.sub, id);
  }
}
