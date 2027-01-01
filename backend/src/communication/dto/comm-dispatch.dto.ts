import { ApiProperty } from '@nestjs/swagger';
import {
  ArrayMaxSize,
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsIn,
  IsUUID,
  Matches,
} from 'class-validator';
import { CommOutboxAudienceDto } from './comm-outbox.dto';

/** Channels this build can dispatch: the SMS outbox adapter only (FR-022). */
export const COMM_DISPATCH_CHANNELS = ['sms'] as const;
export type CommDispatchChannel = (typeof COMM_DISPATCH_CHANNELS)[number];

/** One SMS body is bounded by the outbox row check (1 to 1600 characters). */
export const COMM_DISPATCH_BODY_MAX = 1600;

/**
 * features/feature-09 FR-023 (BP-COMMS-PROVIDER-CHANNEL-001). The conversation
 * dispatch request. Stored message/audience references select server-held context;
 * recipients, school, purpose and locale are never supplied by the request.
 */
export class CommDispatchDto {
  @ApiProperty({
    format: 'uuid',
    description:
      'Idempotency key. A replay by the same sender returns the same message and operation refs.',
  })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({
    format: 'uuid',
    description: 'Stored conversation message owned by the sender',
  })
  @IsUUID()
  message_ref!: string;

  @ApiProperty({
    format: 'uuid',
    description:
      'Backend-held audience; school, purpose, locale and relationships are server-resolved',
  })
  @IsUUID()
  audience_ref!: string;

  @ApiProperty({
    description:
      'The digest the preview of this message and audience answered; a changed message is refused',
    pattern: '^[0-9a-f]{64}$',
  })
  @Matches(/^[0-9a-f]{64}$/)
  reviewed_digest!: string;

  @ApiProperty({
    enum: COMM_DISPATCH_CHANNELS,
    isArray: true,
    description: 'Channels to dispatch on; each is admitted separately',
  })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(COMM_DISPATCH_CHANNELS.length)
  @ArrayUnique()
  @IsIn(COMM_DISPATCH_CHANNELS, { each: true })
  channels!: CommDispatchChannel[];
}

/** 202 projection: the accepted message and one operation ref per recipient and channel. */
export class CommDispatchResponseDto {
  @ApiProperty({ format: 'uuid' }) message_id!: string;
  @ApiProperty({ format: 'uuid' }) intent_id!: string;
  @ApiProperty({
    description: 'True when this intent was accepted earlier and is replayed',
  })
  replayed!: boolean;
  @ApiProperty({ type: CommOutboxAudienceDto })
  audience!: CommOutboxAudienceDto;
  @ApiProperty({
    type: [String],
    format: 'uuid',
    description: 'One recipient operation id per recipient and channel',
  })
  operation_refs!: string[];
}
