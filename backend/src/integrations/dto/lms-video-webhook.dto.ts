import { ApiProperty } from '@nestjs/swagger';
import {
  IsIn,
  IsISO8601,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';

/**
 * Feature 72 FR-003 / US-72.3 - provider join/leave callback contract.
 *
 * The webhook is authenticated ONLY by the provider signature over the exact raw
 * body. These DTOs are therefore validated by the controller AFTER the signature
 * check (never by the global ValidationPipe on `@Body()`/`@Param()`), so an
 * unauthenticated caller cannot use a 400 to probe the contract: every failure
 * before authentication answers the single identical 401 CALLBACK_REJECTED body.
 *
 * Only the sandbox adapter's wire shape exists (no provider is selected:
 * OWNER-PROVIDER-001 option A). Every field outside this allowlist is dropped
 * before any persistence (minimization: no audio, video, chat or device data).
 */

/** Opaque per-account reference in the path. Format only; existence is never revealed. */
export const LMS_VIDEO_ACCOUNT_REF_PATTERN = /^[A-Za-z0-9_-]{8,64}$/;

export class LmsVideoWebhookParamsDto {
  @ApiProperty({
    description:
      'Opaque provider-account reference issued by BrightPath. An unknown or disabled reference answers the same 401 as a bad signature.',
    pattern: LMS_VIDEO_ACCOUNT_REF_PATTERN.source,
    minLength: 8,
    maxLength: 64,
  })
  @IsString()
  @Matches(LMS_VIDEO_ACCOUNT_REF_PATTERN)
  accountRef!: string;
}

/** Sandbox adapter participation event types. Anything else is not applied. */
export const LMS_VIDEO_SANDBOX_EVENT_TYPES = [
  'participant.joined',
  'participant.left',
] as const;
export type LmsVideoSandboxEventType =
  (typeof LMS_VIDEO_SANDBOX_EVENT_TYPES)[number];

export class LmsVideoWebhookEventDto {
  @ApiProperty({
    description:
      'Provider event id. Idempotency key: a replay of a recorded id has no new effect.',
    minLength: 1,
    maxLength: 128,
  })
  @IsString()
  @MinLength(1)
  @MaxLength(128)
  @Matches(/^[\x21-\x7e]+$/)
  event_id!: string;

  @ApiProperty({ enum: LMS_VIDEO_SANDBOX_EVENT_TYPES })
  @IsIn(LMS_VIDEO_SANDBOX_EVENT_TYPES as unknown as string[])
  event_type!: LmsVideoSandboxEventType;

  @ApiProperty({
    description: 'Opaque provider-side session (room) identity.',
    minLength: 1,
    maxLength: 128,
  })
  @IsString()
  @MinLength(1)
  @MaxLength(128)
  @Matches(/^[\x21-\x7e]+$/)
  provider_session_ref!: string;

  @ApiProperty({
    description:
      'The lesson the provider claims this session belongs to (echoed room metadata). Must match the reconciled session or the callback is rejected.',
    format: 'uuid',
  })
  @IsUUID()
  lesson_ref!: string;

  @ApiProperty({
    description:
      'Opaque participant key BrightPath gave the provider with the personal join handoff (lms-video-join participantKey). Never a name, email or device id.',
    minLength: 1,
    maxLength: 128,
  })
  @IsString()
  @MinLength(1)
  @MaxLength(128)
  @Matches(/^[\x21-\x7e]+$/)
  participant_ref!: string;

  @ApiProperty({
    description: 'Provider instant of the join or leave (ISO-8601).',
    format: 'date-time',
  })
  @IsISO8601({ strict: true })
  occurred_at!: string;
}

/** Outcomes an authenticated provider can observe. Rejections are the 401 body. */
export const LMS_VIDEO_WEBHOOK_OUTCOMES = [
  'accepted',
  'replay',
  'held',
] as const;
export type LmsVideoWebhookOutcome =
  (typeof LMS_VIDEO_WEBHOOK_OUTCOMES)[number];

export class LmsVideoWebhookAckDto {
  @ApiProperty({
    enum: LMS_VIDEO_WEBHOOK_OUTCOMES,
    description:
      'accepted: minimized evidence stored; replay: event id already recorded, no new effect; held: session not reconciled yet, held and not applied.',
  })
  outcome!: LmsVideoWebhookOutcome;

  @ApiProperty({
    enum: ['none'],
    description:
      'Participation never marks attendance (FR-003); always "none".',
  })
  attendance_effect!: 'none';
}

export class LmsVideoWebhookRejectedDto {
  @ApiProperty({ example: 'LMS.VIDEO.CALLBACK_REJECTED' })
  code!: string;

  @ApiProperty({ example: 'Callback rejected' })
  message!: string;

  @ApiProperty({ nullable: true, type: Object, example: null })
  details!: null;
}
