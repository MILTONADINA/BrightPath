import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  LIBRARY_TARGET_KINDS,
  type LibraryTargetKind,
} from '../../common/graph-library-policy-helper';
import {
  IsString,
  IsOptional,
  IsDateString,
  IsBoolean,
  IsInt,
  IsUUID,
  IsIn,
  Matches,
  MaxLength,
  IsNotEmpty,
  Min,
  Max,
  ValidateIf,
} from 'class-validator';
import {
  LibraryIntentDto,
  CALENDAR_DAY,
  LIBRARY_COPY_CONDITIONS,
  LIBRARY_LOSS_KINDS,
  LIBRARY_BORROWER_TYPES,
} from './library-intent.dto';
import {
  IsRealCalendarDay,
  IsRealIsoDatePart,
  MAX_ISO_DATE_TIME_LENGTH,
} from './library-calendar-day.validator';

export class CreateReservationDto extends LibraryIntentDto {
  @ApiProperty({ enum: LIBRARY_TARGET_KINDS })
  @IsIn(LIBRARY_TARGET_KINDS)
  target_kind!: LibraryTargetKind;

  @ApiProperty({
    description: 'The copy or licence being claimed',
    format: 'uuid',
  })
  @IsUUID()
  target_id!: string;

  @ApiPropertyOptional({
    description:
      'Borrower for a delegated librarian action; omitted means the verified caller',
    enum: LIBRARY_BORROWER_TYPES,
  })
  @IsOptional()
  @IsIn(LIBRARY_BORROWER_TYPES)
  borrower_type?: (typeof LIBRARY_BORROWER_TYPES)[number];

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  borrower_id?: string;

  @ApiProperty({
    description: 'When the hold ends (school policy; never defaulted)',
    format: 'date-time',
    maxLength: MAX_ISO_DATE_TIME_LENGTH,
  })
  @IsDateString()
  @IsRealIsoDatePart()
  expires_at!: string;

  @ApiPropertyOptional({
    type: 'integer',
    description: 'Custody version the (possibly offline) claimant saw',
    minimum: 1,
    maximum: 2147483647,
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(2147483647)
  expected_version?: number;
}

export class CancelReservationQueryDto extends LibraryIntentDto {}

export class CommitLibraryLoanDto extends LibraryIntentDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  copy_id!: string;

  @ApiProperty({ enum: LIBRARY_BORROWER_TYPES })
  @IsIn(LIBRARY_BORROWER_TYPES)
  borrower_type!: (typeof LIBRARY_BORROWER_TYPES)[number];

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  borrower_id!: string;

  @ApiProperty({
    description: 'School-local calendar day',
    example: '2026-04-15',
    format: 'date',
    pattern: CALENDAR_DAY.source,
  })
  @IsString()
  @Matches(CALENDAR_DAY)
  @IsRealCalendarDay()
  due_on!: string;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  reservation_id?: string;

  @ApiPropertyOptional({
    type: 'integer',
    description: 'Custody version the (possibly offline) claimant saw',
    minimum: 1,
    maximum: 2147483647,
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(2147483647)
  expected_version?: number;
}

export class RecordLibraryReturnDto extends LibraryIntentDto {
  @ApiPropertyOptional({ enum: LIBRARY_COPY_CONDITIONS })
  @IsOptional()
  @IsIn(LIBRARY_COPY_CONDITIONS)
  condition?: (typeof LIBRARY_COPY_CONDITIONS)[number];

  @ApiPropertyOptional({
    description: 'Disputed condition is recorded as a separate fact',
  })
  @IsOptional()
  @IsBoolean()
  condition_disputed?: boolean;

  @ApiPropertyOptional({ maxLength: 1000 })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  condition_note?: string;
}

export class RecordLibraryLossDto extends LibraryIntentDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  copy_id!: string;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  loan_id?: string;

  @ApiProperty({ enum: LIBRARY_LOSS_KINDS })
  @IsIn(LIBRARY_LOSS_KINDS)
  kind!: (typeof LIBRARY_LOSS_KINDS)[number];

  @ApiProperty({ maxLength: 2000 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(2000)
  notes!: string;
}

export class ReviewLibraryLossDto extends LibraryIntentDto {
  @ApiProperty({
    type: 'integer',
    description: 'The loss version this review saw',
    minimum: 1,
    maximum: 2147483647,
  })
  @IsInt()
  @Min(1)
  @Max(2147483647)
  expected_version!: number;

  @ApiProperty({ enum: ['CONFIRM', 'CORRECT'] })
  @IsIn(['CONFIRM', 'CORRECT'])
  decision!: 'CONFIRM' | 'CORRECT';

  @ApiPropertyOptional({
    enum: LIBRARY_LOSS_KINDS,
    description:
      'REQUIRED when decision is CORRECT (the corrected kind); ignored for CONFIRM',
  })
  @ValidateIf(
    (o: ReviewLibraryLossDto) =>
      o.decision === 'CORRECT' || o.corrected_kind != null,
  )
  @IsIn(LIBRARY_LOSS_KINDS)
  corrected_kind?: (typeof LIBRARY_LOSS_KINDS)[number];

  @ApiProperty({ maxLength: 2000 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(2000)
  notes!: string;
}
