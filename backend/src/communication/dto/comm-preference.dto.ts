import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsDateString, IsIn, IsOptional, IsUUID } from 'class-validator';
import {
  RECIPIENT_LINK_PURPOSES,
  type RecipientLinkPurpose,
} from './comm-recipient-link.dto';

/** Channels a preference can be set on; only SMS is honoured at dispatch today. */
export const COMM_PREFERENCE_CHANNELS = ['sms'] as const;
export type CommPreferenceChannel = (typeof COMM_PREFERENCE_CHANNELS)[number];
export const COMM_PREFERENCE_STATES = ['opted_in', 'opted_out'] as const;
export type CommPreferenceState = (typeof COMM_PREFERENCE_STATES)[number];

export class CommPreferenceSetDto {
  @ApiProperty({
    description: 'Idempotency key for this preference change',
    format: 'uuid',
  })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({
    description: 'The person (guardian id) whose preference this is',
    format: 'uuid',
  })
  @IsUUID()
  person_ref!: string;

  @ApiProperty({ enum: RECIPIENT_LINK_PURPOSES })
  @IsIn(RECIPIENT_LINK_PURPOSES)
  purpose!: RecipientLinkPurpose;

  @ApiProperty({ enum: COMM_PREFERENCE_CHANNELS })
  @IsIn(COMM_PREFERENCE_CHANNELS)
  channel!: CommPreferenceChannel;

  @ApiProperty({
    enum: COMM_PREFERENCE_STATES,
    description: 'opted_out withdraws consent; opted_in re-subscribes',
  })
  @IsIn(COMM_PREFERENCE_STATES)
  state!: CommPreferenceState;

  @ApiPropertyOptional({
    description:
      'When the preference takes effect (ISO 8601); defaults to now and may not be in the past',
  })
  @IsOptional()
  @IsDateString()
  effective_at?: string;
}

export class CommPreferenceQueryDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  person_ref!: string;
}

export class CommPreferenceResponseDto {
  @ApiProperty() id!: string;
  @ApiProperty() person_ref!: string;
  @ApiProperty({ enum: RECIPIENT_LINK_PURPOSES }) purpose!: string;
  @ApiProperty({ enum: COMM_PREFERENCE_CHANNELS }) channel!: string;
  @ApiProperty({ enum: COMM_PREFERENCE_STATES }) state!: string;
  @ApiProperty() effective_at!: Date;
  @ApiProperty() version!: number;
}

export class CommPreferenceListResponseDto {
  @ApiProperty({ type: [CommPreferenceResponseDto] })
  items!: CommPreferenceResponseDto[];
}
