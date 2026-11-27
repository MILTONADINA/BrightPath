import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsIn,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';
import {
  RELEASE_ACTIVATION_STATES,
  type ReleaseActivationState,
} from '../release-activation-states';

/** Content address of one manifest version: `sha256:` + 64 lowercase hex. */
export const MANIFEST_DIGEST_PATTERN = /^sha256:[0-9a-f]{64}$/;
/** Profile ids are catalogue identifiers such as FIRST_SCHOOL_PORTAL_V1. */
export const RELEASE_PROFILE_ID_PATTERN = /^[A-Z][A-Z0-9_]{2,63}$/;

export class DurableProcessActivationTransitionDto {
  @ApiProperty({ enum: RELEASE_ACTIVATION_STATES })
  @IsIn(RELEASE_ACTIVATION_STATES as unknown as string[])
  to_state!: ReleaseActivationState;

  @ApiProperty({ pattern: MANIFEST_DIGEST_PATTERN.source })
  @IsString()
  @Matches(MANIFEST_DIGEST_PATTERN)
  manifest_digest!: string;

  @ApiProperty({
    description: 'Reference to the signed transition receipt/envelope',
    maxLength: 512,
  })
  @IsString()
  @MinLength(1)
  @MaxLength(512)
  receipt_ref!: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  intent_id!: string;
}

export class DurableProcessActivationReceiptDto {
  @ApiProperty({ format: 'uuid' })
  receipt_id!: string;

  @ApiProperty({ enum: RELEASE_ACTIVATION_STATES })
  from_state!: string;

  @ApiProperty({ enum: RELEASE_ACTIVATION_STATES })
  to_state!: string;

  @ApiProperty({ enum: ['COMMITTED', 'REJECTED'] })
  outcome!: string;

  @ApiPropertyOptional({ nullable: true, type: String })
  failure_code!: string | null;

  @ApiProperty({ type: [String] })
  signers!: string[];

  @ApiProperty()
  receipt_ref!: string;

  @ApiProperty({ format: 'date-time' })
  committed_at!: string;
}

export class DurableProcessActivationTransitionResponseDto {
  @ApiProperty()
  profile_id!: string;

  @ApiProperty()
  manifest_digest!: string;

  @ApiProperty({ enum: RELEASE_ACTIVATION_STATES })
  state!: string;

  @ApiProperty({ type: DurableProcessActivationReceiptDto })
  receipt!: DurableProcessActivationReceiptDto;

  @ApiProperty({
    description: 'True when this is a replay of a committed intent',
  })
  replayed!: boolean;
}

export class DurableProcessActivationSummaryDto {
  @ApiProperty()
  manifest_digest!: string;

  @ApiProperty({ enum: RELEASE_ACTIVATION_STATES })
  state!: string;

  @ApiProperty({ type: String, description: 'Decimal string (bigint)' })
  manifest_sequence!: string;

  @ApiProperty({ format: 'uuid' })
  receipt_id!: string;

  @ApiProperty({ enum: RELEASE_ACTIVATION_STATES, isArray: true })
  allowed_next_states!: string[];

  @ApiProperty({ format: 'date-time' })
  updated_at!: string;
}

export class DurableProcessReleaseProfileDto {
  @ApiProperty()
  profile_id!: string;

  @ApiPropertyOptional({
    enum: RELEASE_ACTIVATION_STATES,
    nullable: true,
    type: String,
  })
  state!: string | null;

  @ApiPropertyOptional({ nullable: true, type: String })
  manifest_digest!: string | null;

  @ApiPropertyOptional({ nullable: true, type: String, format: 'uuid' })
  receipt_id!: string | null;

  @ApiProperty({
    type: [String],
    description:
      'Executable operation ids. Empty unless ENABLED with currently verified authority.',
  })
  operations!: string[];

  @ApiProperty({ type: [String], enum: RELEASE_ACTIVATION_STATES })
  allowed_next_states!: string[];

  @ApiProperty({
    type: [DurableProcessActivationSummaryDto],
    description: 'Most recent activations for this profile (at most 25).',
  })
  activations!: DurableProcessActivationSummaryDto[];
}
