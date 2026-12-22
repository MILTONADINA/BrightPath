import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  IsUUID,
  Matches,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';

/**
 * FR-012 / US-85.7 NFC evidence DTOs. A batch keeps device, sequence and tamper
 * evidence; the server orders it by device sequence, never by arrival, and a card
 * signal never commits a mark. The batch bound is a request-safety limit, not a
 * product rule (see notes open questions).
 */
export const TERTIARY_ATTENDANCE_NFC_BATCH_MAX = 100;

export class TertiaryAttendanceNfcSignalDto {
  @ApiProperty({ minimum: 0, description: 'Reader device sequence number' })
  @IsInt()
  @Min(0)
  @Max(Number.MAX_SAFE_INTEGER)
  sequence!: number;

  @ApiProperty({
    description: 'Card UID as read by the reader',
    pattern: '^[A-Za-z0-9:_-]{4,64}$',
  })
  @Matches(/^[A-Za-z0-9:_-]{4,64}$/)
  card_uid!: string;

  @ApiProperty({
    format: 'uuid',
    description:
      'Principal the reader claims the card maps to; verified server-side',
  })
  @IsUUID()
  claimed_principal_id!: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  session_id!: string;

  @ApiProperty({
    format: 'uuid',
    description: 'One-use session challenge the tap answered',
  })
  @IsUUID()
  challenge_id!: string;
}

export class TertiaryAttendanceNfcBatchSubmitDto {
  @ApiProperty({
    format: 'uuid',
    description: 'Client intent; a replay returns the same batch',
  })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  organization_id!: string;

  @ApiProperty({
    format: 'uuid',
    description: 'Registered, attested reader submitting the batch',
  })
  @IsUUID()
  reader_id!: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  session_id!: string;

  @ApiProperty({
    description: 'Reader-reported tamper evidence for this batch',
  })
  @IsBoolean()
  tamper_evident!: boolean;

  @ApiProperty({
    type: [TertiaryAttendanceNfcSignalDto],
    maxItems: TERTIARY_ATTENDANCE_NFC_BATCH_MAX,
  })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(TERTIARY_ATTENDANCE_NFC_BATCH_MAX)
  @ValidateNested({ each: true })
  @Type(() => TertiaryAttendanceNfcSignalDto)
  signals!: TertiaryAttendanceNfcSignalDto[];
}

export const TERTIARY_ATTENDANCE_NFC_OUTCOMES = [
  'review',
  'quarantined',
  'rejected',
] as const;

export class TertiaryAttendanceNfcSignalVerdictDto {
  @ApiProperty()
  sequence!: number;

  @ApiProperty({ enum: TERTIARY_ATTENDANCE_NFC_OUTCOMES })
  outcome!: (typeof TERTIARY_ATTENDANCE_NFC_OUTCOMES)[number];

  @ApiProperty({ type: String, nullable: true, example: 'sequence_gap' })
  reason!: string | null;

  @ApiProperty({
    type: Boolean,
    example: false,
    description: 'Always false: a card signal never commits a mark',
  })
  commits_mark!: false;

  @ApiProperty({
    type: Boolean,
    example: true,
    description: 'Attributable evidence is retained for every outcome',
  })
  evidence_retained!: true;
}

export class TertiaryAttendanceNfcBatchViewDto {
  @ApiProperty({ format: 'uuid' })
  batch_id!: string;

  @ApiProperty({ format: 'uuid' })
  reader_id!: string;

  @ApiProperty({ format: 'uuid' })
  session_id!: string;

  @ApiProperty({
    type: String,
    nullable: true,
    example: 'TERTIARY_ATTENDANCE_NFC_REJECTED',
  })
  code!: string | null;

  @ApiProperty({
    type: [TertiaryAttendanceNfcSignalVerdictDto],
    description: 'Ordered by device sequence',
  })
  signals!: TertiaryAttendanceNfcSignalVerdictDto[];
}

export const TERTIARY_ATTENDANCE_CARD_REVOKE_REASONS = [
  'lost',
  'shared',
] as const;

export class TertiaryAttendanceNfcCardRevocationDto {
  @ApiProperty({
    format: 'uuid',
    description: 'Client intent; a replay returns the same revocation',
  })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  organization_id!: string;

  @ApiProperty({ enum: TERTIARY_ATTENDANCE_CARD_REVOKE_REASONS })
  @IsIn(TERTIARY_ATTENDANCE_CARD_REVOKE_REASONS)
  reason!: (typeof TERTIARY_ATTENDANCE_CARD_REVOKE_REASONS)[number];

  @ApiPropertyOptional({
    format: 'uuid',
    description:
      'Session the caller teaches and whose roster holds the card holder; omitted by a school-named approver',
  })
  @IsOptional()
  @IsUUID()
  session_id?: string;
}

export class TertiaryAttendanceNfcCardRevocationViewDto {
  @ApiProperty({ format: 'uuid' })
  card_id!: string;

  @ApiProperty({ type: Boolean, example: true })
  revoked!: true;

  @ApiProperty({
    description:
      'Card flagged as shared; its signals stay quarantined until corrected',
  })
  shared!: boolean;

  @ApiProperty({ enum: TERTIARY_ATTENDANCE_CARD_REVOKE_REASONS })
  reason!: (typeof TERTIARY_ATTENDANCE_CARD_REVOKE_REASONS)[number];

  @ApiProperty({
    type: Boolean,
    example: true,
    description: 'Prior evidence is retained, never deleted',
  })
  evidence_retained!: true;
}
