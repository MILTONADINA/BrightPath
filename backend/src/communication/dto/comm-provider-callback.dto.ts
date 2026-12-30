import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsIn,
  IsISO8601,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';

/**
 * features/feature-09 FR-013: POST /internal/communication/provider-callback/{provider}.
 * The body is the normalised provider status envelope a sandbox verifier accepts. Its
 * idempotency key is the provider's own event reference (unique per provider account),
 * not an intent_id: the provider, not a BrightPath principal, originates it.
 */

export const COMM_PROVIDER_STATUS_VALUES = [
  'accepted',
  'delivered',
  'undelivered',
  'rejected',
  'unknown',
] as const;
export type CommProviderStatusValue =
  (typeof COMM_PROVIDER_STATUS_VALUES)[number];

export const COMM_PROVIDER_CALLBACK_OUTCOMES = [
  'applied',
  'recorded',
  'replayed',
] as const;
export type CommProviderCallbackOutcome =
  (typeof COMM_PROVIDER_CALLBACK_OUTCOMES)[number];

export class CommProviderCallbackParamsDto {
  @ApiProperty({ description: 'Provider key', pattern: '^[a-z0-9_-]{1,40}$' })
  @Matches(/^[a-z0-9_-]{1,40}$/)
  provider!: string;
}

export class CommProviderCallbackBodyDto {
  @ApiProperty({
    description: 'Provider event reference; replay key per provider account',
    maxLength: 200,
  })
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  event_ref!: string;

  @ApiProperty({
    description: 'Provider account the event is for',
    maxLength: 200,
  })
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  account_ref!: string;

  @ApiPropertyOptional({
    type: String,
    nullable: true,
    description: 'Provider message reference',
    maxLength: 200,
  })
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  provider_reference?: string | null;

  @ApiPropertyOptional({
    type: String,
    nullable: true,
    format: 'uuid',
    description:
      'The operation effect id echoed by the provider, when supported',
  })
  @IsOptional()
  @IsUUID()
  client_reference?: string | null;

  @ApiProperty({ enum: COMM_PROVIDER_STATUS_VALUES })
  @IsIn(COMM_PROVIDER_STATUS_VALUES)
  status!: CommProviderStatusValue;

  @ApiProperty({ type: String, format: 'date-time' })
  @IsISO8601({ strict: true })
  occurred_at!: string;

  @ApiPropertyOptional({
    type: String,
    nullable: true,
    description: 'Provider cost report, e.g. "KES 0.8000"',
    maxLength: 40,
  })
  @IsOptional()
  @IsString()
  @MaxLength(40)
  cost?: string | null;
}

export class CommProviderCallbackResponseDto {
  @ApiProperty({
    enum: COMM_PROVIDER_CALLBACK_OUTCOMES,
    description:
      'applied: the operation changed state; recorded: verified and kept, no change; replayed: this event was already received',
  })
  outcome!: CommProviderCallbackOutcome;
}
