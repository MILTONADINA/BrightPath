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
import {
  LmsVideoRecordingConsentDto,
  LmsVideoRecordingIntentDto,
  LmsVideoRecordingWithdrawDto,
} from './dto/lms-video-recording.dto';
import { LmsVideoRecordingStateResponseDto } from './dto/lms-video-recording-response.dto';
import { VideoRecordingIdempotencyKeyGuard } from './video-recording-idempotency.guard';
import { VideoRecordingConsentService } from './video-recording-consent.service';
import { recordingIdentity } from './video-recording.controller';

/**
 * FR-004 lawful-purpose/consent grants and withdrawal, plus the disabled
 * release of a quarantined recording. Attributable: the actor is the JWT
 * subject, recorded on the row and in the in-transaction audit row.
 */
@ApiTags('LMS Video Recording')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiHeader({
  name: 'Idempotency-Key',
  required: true,
  description: 'Required for every transition.',
})
@Controller('lms')
@UseGuards(SupabaseGuard, VideoRecordingIdempotencyKeyGuard)
export class VideoRecordingConsentController {
  constructor(private readonly consent: VideoRecordingConsentService) {}

  @Post('lessons/:id/recording/consent')
  @HttpCode(200)
  @ApiOperation({
    summary: 'Record a lawful-purpose or consent grant with its notice record',
  })
  @ApiParam({ name: 'id', format: 'uuid', description: 'Lesson id' })
  @ApiOkResponse({
    type: LmsVideoRecordingStateResponseDto,
    description: 'Grant recorded (or the original result of a replayed intent)',
  })
  @ApiResponse({
    status: 400,
    description: 'Invalid body, non-opaque ref or missing Idempotency-Key',
  })
  @ApiResponse({
    status: 403,
    description:
      'LMS.VIDEO.RECORDING_NOT_AUTHORIZED: the record operation is disabled',
  })
  @ApiResponse({
    status: 404,
    description:
      'RESOURCE.NOT_FOUND: unknown, out-of-scope or ungranted lesson',
  })
  @ApiResponse({
    status: 409,
    description: 'A concurrent grant with the same intent won',
  })
  grant(
    @Req() req: Request,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: LmsVideoRecordingConsentDto,
  ): Promise<LmsVideoRecordingStateResponseDto> {
    return this.consent.grant(recordingIdentity(req), id, dto);
  }

  @Post('lessons/:id/recording/withdraw')
  @HttpCode(200)
  @ApiOperation({
    summary:
      'Withdraw the lesson recording grant; an active recording is emergency-stopped',
  })
  @ApiParam({ name: 'id', format: 'uuid', description: 'Lesson id' })
  @ApiOkResponse({
    type: LmsVideoRecordingStateResponseDto,
    description:
      'Grant withdrawn and recording stopped (bytes stay quarantined)',
  })
  @ApiResponse({
    status: 400,
    description: 'Invalid body or missing Idempotency-Key',
  })
  @ApiResponse({
    status: 403,
    description:
      'LMS.VIDEO.RECORDING_NOT_AUTHORIZED: not a withdraw/authorize holder or the current host',
  })
  @ApiResponse({
    status: 404,
    description: 'RESOURCE.NOT_FOUND: unknown or out-of-scope lesson',
  })
  @ApiResponse({ status: 409, description: 'A concurrent transition won' })
  withdraw(
    @Req() req: Request,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: LmsVideoRecordingWithdrawDto,
  ): Promise<LmsVideoRecordingStateResponseDto> {
    return this.consent.withdraw(recordingIdentity(req), id, dto);
  }

  @Post('recordings/:id/publish')
  @HttpCode(200)
  @ApiOperation({
    summary:
      'Release a quarantined recording (disabled: BPB-LMS-CONTENT not built)',
  })
  @ApiParam({ name: 'id', format: 'uuid', description: 'Recording id' })
  @ApiOkResponse({
    type: LmsVideoRecordingStateResponseDto,
    description: 'Never returned while the publication flow is unavailable',
  })
  @ApiResponse({
    status: 403,
    description:
      'LMS.VIDEO.RECORDING_NOT_AUTHORIZED: publication is not available',
  })
  publish(
    @Req() req: Request,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() _dto: LmsVideoRecordingIntentDto,
  ): Promise<LmsVideoRecordingStateResponseDto> {
    return this.consent.publish(recordingIdentity(req), id);
  }
}
