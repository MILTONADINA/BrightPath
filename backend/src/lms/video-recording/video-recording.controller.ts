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
import * as docs from './video-recording.swagger';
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
  description:
    'Required; bound to actor, scope and body by the IdempotencyInterceptor.',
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
  @ApiOperation(docs.START_OP)
  @ApiParam(docs.LESSON_ID_PARAM)
  @ApiOkResponse(docs.START_OK)
  @ApiResponse(docs.BAD_REQUEST)
  @ApiResponse(docs.START_FORBIDDEN)
  @ApiResponse(docs.LESSON_NOT_FOUND)
  @ApiResponse(docs.START_CONFLICT)
  start(
    @Req() req: Request,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: LmsVideoRecordingIntentDto,
  ): Promise<LmsVideoRecordingStateResponseDto> {
    return this.recordings.start(recordingIdentity(req), id, dto);
  }

  @Post('stop')
  @HttpCode(200)
  @ApiOperation(docs.STOP_OP)
  @ApiParam(docs.LESSON_ID_PARAM)
  @ApiOkResponse(docs.STOP_OK)
  @ApiResponse(docs.BAD_REQUEST)
  @ApiResponse(docs.STOP_FORBIDDEN)
  @ApiResponse(docs.LESSON_NOT_FOUND)
  @ApiResponse(docs.TRANSITION_CONFLICT)
  stop(
    @Req() req: Request,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: LmsVideoRecordingIntentDto,
  ): Promise<LmsVideoRecordingStateResponseDto> {
    return this.recordings.stop(recordingIdentity(req), id, dto);
  }

  @Post('emergency-stop')
  @HttpCode(200)
  @ApiOperation(docs.EMERGENCY_STOP_OP)
  @ApiParam(docs.LESSON_ID_PARAM)
  @ApiOkResponse(docs.EMERGENCY_STOP_OK)
  @ApiResponse(docs.BAD_REQUEST)
  @ApiResponse(docs.EMERGENCY_STOP_FORBIDDEN)
  @ApiResponse(docs.LESSON_NOT_FOUND)
  @ApiResponse(docs.TRANSITION_CONFLICT)
  emergencyStop(
    @Req() req: Request,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: LmsVideoRecordingEmergencyStopDto,
  ): Promise<LmsVideoRecordingStateResponseDto> {
    return this.recordings.emergencyStop(recordingIdentity(req), id, dto);
  }
}
