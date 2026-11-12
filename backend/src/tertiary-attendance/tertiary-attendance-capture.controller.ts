import { Body, Controller, Headers, HttpCode, HttpStatus, Param, ParseUUIDPipe, Post, Put, Request, UseGuards } from '@nestjs/common';
import {
  ApiBadRequestResponse, ApiBearerAuth, ApiConflictResponse, ApiCreatedResponse,
  ApiForbiddenResponse, ApiHeader, ApiNotFoundResponse, ApiOkResponse, ApiOperation,
  ApiParam, ApiTags,
} from '@nestjs/swagger';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import {
  TertiaryAttendanceCaptureCorrectionDto, TertiaryAttendanceCaptureRecordDto,
  TertiaryAttendanceCaptureRecordResultDto,
} from './dto/capture-record.dto';
import { TertiaryAttendanceCaptureRemarkDto, TertiaryAttendanceCaptureRemarkResultDto } from './dto/capture-remark.dto';
import { TertiaryAttendanceCaptureSignalDto, TertiaryAttendanceCaptureSignalResultDto } from './dto/capture-signal.dto';
import { TertiaryAttendanceAdmissionGuard, TertiaryAttendanceOperation } from './tertiary-attendance-admission.service';
import { TertiaryAttendanceCaptureService } from './tertiary-attendance-capture.service';
import { CAPTURE_OPERATIONS, TERTIARY_ATTENDANCE_CAPTURE_ROLES, captureActor } from './tertiary-attendance-capture-flow.helper';

const KEY_HEADER = {
  name: 'Idempotency-Key',
  required: true,
  description: 'Client-generated key bound with body intent_id; same key + different payload answers 409 IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST',
} as const;

/**
 * Feature 85 capture routes, relative to /api/v1 (FR-006, FR-007, FR-010, US-85.5).
 * TertiaryAttendanceAdmissionGuard runs after auth and BEFORE the ValidationPipe, so a
 * disabled lane answers one denial before any DTO error, domain read or store call.
 */
@ApiTags('Tertiary Attendance')
@ApiBearerAuth('supabase-jwt')
@ApiForbiddenResponse({ description: 'TERTIARY_ATTENDANCE_DISABLED or TERTIARY_ATTENDANCE_METHOD_NOT_APPROVED (names the missing decision); school scope denial' })
@ApiNotFoundResponse({ description: 'Unknown, foreign or unauthorised session/record (identical body)' })
@ApiBadRequestResponse({ description: 'Validation failed or Idempotency-Key header missing' })
@Controller('tertiary/attendance')
@UseGuards(SupabaseGuard, RolesGuard, TertiaryAttendanceAdmissionGuard)
export class TertiaryAttendanceCaptureController {
  constructor(private readonly capture: TertiaryAttendanceCaptureService) {}

  @Post('sessions/:id/signals')
  @Roles(...TERTIARY_ATTENDANCE_CAPTURE_ROLES)
  @TertiaryAttendanceOperation(CAPTURE_OPERATIONS.signal)
  @ApiHeader(KEY_HEADER)
  @ApiParam({ name: 'id', format: 'uuid', description: 'Course session id' })
  @ApiOperation({ summary: 'Submit a capture signal; stored as evidence only, never a decision (FR-006, FR-010)' })
  @ApiCreatedResponse({ type: TertiaryAttendanceCaptureSignalResultDto })
  @ApiConflictResponse({ description: 'TERTIARY_ATTENDANCE_SIGNAL_REJECTED (capture_time_invalid); IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST' })
  submitSignal(
    @Request() req: RoleScopedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: TertiaryAttendanceCaptureSignalDto,
    @Headers('idempotency-key') key?: string,
    @Headers('x-idempotency-key') legacyKey?: string,
  ): Promise<TertiaryAttendanceCaptureSignalResultDto> {
    return this.capture.submitSignal(captureActor(req, key, legacyKey), id, dto);
  }

  @Post('sessions/:id/records')
  @Roles(...TERTIARY_ATTENDANCE_CAPTURE_ROLES)
  @TertiaryAttendanceOperation(CAPTURE_OPERATIONS.record, 'manual')
  @ApiHeader(KEY_HEADER)
  @ApiParam({ name: 'id', format: 'uuid', description: 'Course session id' })
  @ApiOperation({ summary: 'Commit one deliberate attendance decision; receipt time is server-set (FR-006, FR-007)' })
  @ApiCreatedResponse({ type: TertiaryAttendanceCaptureRecordResultDto })
  @ApiConflictResponse({
    description:
      'TERTIARY_ATTENDANCE_ROSTER_STALE, TERTIARY_ATTENDANCE_POLICY_STALE, TERTIARY_ATTENDANCE_VERSION_CONFLICT (base mismatch or a concurrent lecturer won), TERTIARY_ATTENDANCE_SIGNAL_REJECTED (session_mismatch, client_receipt_time, operation_identity); nothing changes',
  })
  commitRecord(
    @Request() req: RoleScopedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: TertiaryAttendanceCaptureRecordDto,
    @Headers('idempotency-key') key?: string,
    @Headers('x-idempotency-key') legacyKey?: string,
  ): Promise<TertiaryAttendanceCaptureRecordResultDto> {
    return this.capture.commitRecord(captureActor(req, key, legacyKey), id, dto);
  }

  @Post('records/:id/corrections')
  @Roles(...TERTIARY_ATTENDANCE_CAPTURE_ROLES)
  @TertiaryAttendanceOperation(CAPTURE_OPERATIONS.correction)
  @ApiHeader(KEY_HEADER)
  @ApiParam({ name: 'id', format: 'uuid', description: 'Attendance record id' })
  @ApiOperation({ summary: 'Correct a decision: mandatory reason, appends a superseding version (FR-007)' })
  @ApiCreatedResponse({ type: TertiaryAttendanceCaptureRecordResultDto })
  @ApiConflictResponse({ description: 'TERTIARY_ATTENDANCE_VERSION_CONFLICT; IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST' })
  correctRecord(
    @Request() req: RoleScopedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: TertiaryAttendanceCaptureCorrectionDto,
    @Headers('idempotency-key') key?: string,
    @Headers('x-idempotency-key') legacyKey?: string,
  ): Promise<TertiaryAttendanceCaptureRecordResultDto> {
    return this.capture.correctRecord(captureActor(req, key, legacyKey), id, dto);
  }

  @Put('records/:id/remark')
  @HttpCode(HttpStatus.OK)
  @Roles(...TERTIARY_ATTENDANCE_CAPTURE_ROLES)
  @TertiaryAttendanceOperation(CAPTURE_OPERATIONS.remark)
  @ApiHeader(KEY_HEADER)
  @ApiParam({ name: 'id', format: 'uuid', description: 'Attendance record id' })
  @ApiOperation({ summary: 'Write a remark for an approved purpose, audience and retention; clinical refused (FR-007)' })
  @ApiOkResponse({ type: TertiaryAttendanceCaptureRemarkResultDto })
  @ApiConflictResponse({
    description:
      'TERTIARY_ATTENDANCE_POLICY_PENDING_REVIEW (no_approval, purpose_not_approved, audience_not_approved, retention_missing, clinical_requires_sensitive_field); TERTIARY_ATTENDANCE_VERSION_CONFLICT',
  })
  writeRemark(
    @Request() req: RoleScopedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: TertiaryAttendanceCaptureRemarkDto,
    @Headers('idempotency-key') key?: string,
    @Headers('x-idempotency-key') legacyKey?: string,
  ): Promise<TertiaryAttendanceCaptureRemarkResultDto> {
    return this.capture.writeRemark(captureActor(req, key, legacyKey), id, dto);
  }
}
