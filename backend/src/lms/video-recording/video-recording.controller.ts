import {
  Body,
  Controller,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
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
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import type { Request } from 'express';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { requireActorId } from '../../common/require-actor-id';
import { requireTenantId } from '../../common/require-tenant-id';
import {
  LmsVideoRecordingEmergencyStopDto,
  LmsVideoRecordingIntentDto,
} from './dto/lms-video-recording.dto';
import { LmsVideoRecordingStateResponseDto } from './dto/lms-video-recording-response.dto';
import { VideoRecordingIdempotencyKeyGuard } from './video-recording-idempotency.guard';
import { VideoRecordingService } from './video-recording.service';
import type { RecordingIdentity } from './video-recording-host.helper';

export function recordingIdentity(req: Request): RecordingIdentity {
  return {
    tenantId: requireTenantId(req.user?.tenant_id),
    actorId: requireActorId(req.user?.sub),
  };
}

const KEY_HEADER = {
  name: 'Idempotency-Key',
  required: true,
  description: 'Required; bound to actor, scope and body by the IdempotencyInterceptor.',
};

/**
 * FR-004 host recording controls. Capability-guarded in the service (no role
 * title grants anything); tenant from the JWT; lesson scope server-derived.
 */
@ApiTags('LMS Video Recording')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiHeader(KEY_HEADER)
@Controller('lms/lessons/:id/recording')
@UseGuards(SupabaseGuard, VideoRecordingIdempotencyKeyGuard)
export class VideoRecordingController {
  constructor(private readonly recordings: VideoRecordingService) {}

  @Post('start')
  @HttpCode(200)
  @ApiOperation({ summary: 'Start recording a lesson (off by default)' })
  @ApiParam({ name: 'id', format: 'uuid', description: 'Lesson id' })
  @ApiOkResponse({ type: LmsVideoRecordingStateResponseDto, description: 'Recording started (or the original result of a replayed intent)' })
  @ApiResponse({ status: 400, description: 'Invalid body or missing Idempotency-Key' })
  @ApiResponse({ status: 403, description: 'LMS.VIDEO.RECORDING_NOT_AUTHORIZED: the record operation is disabled, or host authority, lawful-purpose/consent grant, notice, minor protection, retention, captions/transcript, provider controls or emergency stop is missing or withdrawn' })
  @ApiResponse({ status: 404, description: 'RESOURCE.NOT_FOUND: unknown or out-of-scope lesson' })
  @ApiResponse({ status: 409, description: 'A recording is already active or a concurrent transition won' })
  start(
    @Req() req: Request,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: LmsVideoRecordingIntentDto,
  ): Promise<LmsVideoRecordingStateResponseDto> {
    return this.recordings.start(recordingIdentity(req), id, dto);
  }

  @Post('stop')
  @HttpCode(200)
  @ApiOperation({ summary: 'Stop the active recording (host only)' })
  @ApiParam({ name: 'id', format: 'uuid', description: 'Lesson id' })
  @ApiOkResponse({ type: LmsVideoRecordingStateResponseDto, description: 'Recording stopped, or already not recording' })
  @ApiResponse({ status: 400, description: 'Invalid body or missing Idempotency-Key' })
  @ApiResponse({ status: 403, description: 'LMS.VIDEO.RECORDING_NOT_AUTHORIZED: caller is not the current lesson host' })
  @ApiResponse({ status: 404, description: 'RESOURCE.NOT_FOUND: unknown or out-of-scope lesson' })
  @ApiResponse({ status: 409, description: 'A concurrent transition won' })
  stop(
    @Req() req: Request,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: LmsVideoRecordingIntentDto,
  ): Promise<LmsVideoRecordingStateResponseDto> {
    return this.recordings.stop(recordingIdentity(req), id, dto);
  }

  @Post('emergency-stop')
  @HttpCode(200)
  @ApiOperation({ summary: 'Emergency-stop recording (host or emergency-stop capability holder)' })
  @ApiParam({ name: 'id', format: 'uuid', description: 'Lesson id' })
  @ApiOkResponse({ type: LmsVideoRecordingStateResponseDto, description: 'Recording emergency-stopped, or nothing was recording (the attempt is audited)' })
  @ApiResponse({ status: 400, description: 'Invalid body or missing Idempotency-Key' })
  @ApiResponse({ status: 403, description: 'LMS.VIDEO.RECORDING_NOT_AUTHORIZED: neither the current host nor an emergency-stop holder' })
  @ApiResponse({ status: 404, description: 'RESOURCE.NOT_FOUND: unknown or out-of-scope lesson' })
  @ApiResponse({ status: 409, description: 'A concurrent transition won' })
  emergencyStop(
    @Req() req: Request,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: LmsVideoRecordingEmergencyStopDto,
  ): Promise<LmsVideoRecordingStateResponseDto> {
    return this.recordings.emergencyStop(recordingIdentity(req), id, dto);
  }
}
