import {
  Body,
  Controller,
  Headers,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  Request,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiHeader,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';
import { Roles } from '../auth/roles.decorator';
import { AdmitsSchoolGrant } from '../auth/role-grants/school-grant-door.helper';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import * as recordDtos from './dto/capture-record.dto';
import * as remarkDtos from './dto/capture-remark.dto';
import * as signalDtos from './dto/capture-signal.dto';
import { TertiaryAttendanceOperation } from './tertiary-attendance-admission.service';
import { TertiaryAttendanceAdmissionGuard } from './tertiary-attendance-admission.guard';
import { TertiaryAttendanceCaptureService } from './tertiary-attendance-capture.service';
import {
  CAPTURE_OPERATIONS,
  TERTIARY_ATTENDANCE_CAPTURE_ROLES,
  captureActor,
} from './tertiary-attendance-capture-flow.helper';
import * as doc from './tertiary-attendance-capture.controller.swagger';

/**
 * Feature 85 capture routes, relative to /api/v1 (FR-006, FR-007, FR-010, US-85.5).
 * TertiaryAttendanceAdmissionGuard runs after auth and BEFORE the ValidationPipe, so a
 * disabled lane answers one denial before any DTO error, domain read or store call.
 */
@ApiTags('Tertiary Attendance')
@ApiBearerAuth('supabase-jwt')
@ApiForbiddenResponse(doc.CLASS_FORBIDDEN)
@ApiNotFoundResponse(doc.CLASS_NOT_FOUND)
@ApiBadRequestResponse(doc.CLASS_BAD_REQUEST)
@Controller('tertiary/attendance')
@UseGuards(SupabaseGuard, RolesGuard, TertiaryAttendanceAdmissionGuard)
export class TertiaryAttendanceCaptureController {
  constructor(private readonly capture: TertiaryAttendanceCaptureService) {}

  @Post('sessions/:id/signals')
  @Roles(...TERTIARY_ATTENDANCE_CAPTURE_ROLES)
  @AdmitsSchoolGrant(CAPTURE_OPERATIONS.signal)
  @TertiaryAttendanceOperation(CAPTURE_OPERATIONS.signal)
  @ApiHeader(doc.KEY_HEADER)
  @ApiParam(doc.SESSION_ID_PARAM)
  @ApiOperation(doc.SUBMIT_SIGNAL_OPERATION)
  @ApiCreatedResponse(doc.SUBMIT_SIGNAL_CREATED)
  @ApiConflictResponse(doc.SUBMIT_SIGNAL_CONFLICT)
  submitSignal(
    @Request() req: RoleScopedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: signalDtos.TertiaryAttendanceCaptureSignalDto,
    @Headers('idempotency-key') key?: string,
    @Headers('x-idempotency-key') legacyKey?: string,
  ): Promise<signalDtos.TertiaryAttendanceCaptureSignalResultDto> {
    return this.capture.submitSignal(
      captureActor(req, key, legacyKey),
      id,
      dto,
    );
  }

  @Post('sessions/:id/records')
  @Roles(...TERTIARY_ATTENDANCE_CAPTURE_ROLES)
  @AdmitsSchoolGrant(CAPTURE_OPERATIONS.record)
  @TertiaryAttendanceOperation(CAPTURE_OPERATIONS.record, 'manual')
  @ApiHeader(doc.KEY_HEADER)
  @ApiParam(doc.SESSION_ID_PARAM)
  @ApiOperation(doc.COMMIT_RECORD_OPERATION)
  @ApiCreatedResponse(doc.RECORD_CREATED)
  @ApiConflictResponse(doc.COMMIT_RECORD_CONFLICT)
  commitRecord(
    @Request() req: RoleScopedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: recordDtos.TertiaryAttendanceCaptureRecordDto,
    @Headers('idempotency-key') key?: string,
    @Headers('x-idempotency-key') legacyKey?: string,
  ): Promise<recordDtos.TertiaryAttendanceCaptureRecordResultDto> {
    return this.capture.commitRecord(
      captureActor(req, key, legacyKey),
      id,
      dto,
    );
  }

  @Post('records/:id/corrections')
  @Roles(...TERTIARY_ATTENDANCE_CAPTURE_ROLES)
  @AdmitsSchoolGrant(CAPTURE_OPERATIONS.correction)
  @TertiaryAttendanceOperation(CAPTURE_OPERATIONS.correction)
  @ApiHeader(doc.KEY_HEADER)
  @ApiParam(doc.RECORD_ID_PARAM)
  @ApiOperation(doc.CORRECT_RECORD_OPERATION)
  @ApiCreatedResponse(doc.RECORD_CREATED)
  @ApiConflictResponse(doc.CORRECT_RECORD_CONFLICT)
  correctRecord(
    @Request() req: RoleScopedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: recordDtos.TertiaryAttendanceCaptureCorrectionDto,
    @Headers('idempotency-key') key?: string,
    @Headers('x-idempotency-key') legacyKey?: string,
  ): Promise<recordDtos.TertiaryAttendanceCaptureRecordResultDto> {
    return this.capture.correctRecord(
      captureActor(req, key, legacyKey),
      id,
      dto,
    );
  }

  @Put('records/:id/remark')
  @HttpCode(HttpStatus.OK)
  @Roles(...TERTIARY_ATTENDANCE_CAPTURE_ROLES)
  @AdmitsSchoolGrant(CAPTURE_OPERATIONS.remark)
  @TertiaryAttendanceOperation(CAPTURE_OPERATIONS.remark)
  @ApiHeader(doc.KEY_HEADER)
  @ApiParam(doc.RECORD_ID_PARAM)
  @ApiOperation(doc.WRITE_REMARK_OPERATION)
  @ApiOkResponse(doc.WRITE_REMARK_OK)
  @ApiConflictResponse(doc.WRITE_REMARK_CONFLICT)
  writeRemark(
    @Request() req: RoleScopedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: remarkDtos.TertiaryAttendanceCaptureRemarkDto,
    @Headers('idempotency-key') key?: string,
    @Headers('x-idempotency-key') legacyKey?: string,
  ): Promise<remarkDtos.TertiaryAttendanceCaptureRemarkResultDto> {
    return this.capture.writeRemark(captureActor(req, key, legacyKey), id, dto);
  }
}
