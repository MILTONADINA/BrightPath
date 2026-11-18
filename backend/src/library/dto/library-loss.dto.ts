import {
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

/**
 * US-23.7 (FR-018): an explicit recording of a lost or damaged copy. The copy's
 * custody version is the one the caller read; a stale read is refused.
 */
export class RecordLossDto {
  @ApiProperty({
    description: 'Physical copy that is lost or damaged',
    format: 'uuid',
  })
  @IsUUID()
  copy_id!: string;

  @ApiProperty({ description: 'Finding', enum: ['lost', 'damaged'] })
  @IsIn(['lost', 'damaged'])
  kind!: 'lost' | 'damaged';

  @ApiProperty({
    description: 'Copy custody version the caller last read',
    minimum: 1,
  })
  @IsInt()
  @Min(1)
  @Max(1000000)
  expected_version!: number;

  @ApiPropertyOptional({
    description: 'Loan the copy was on, if any',
    format: 'uuid',
  })
  @IsOptional()
  @IsUUID()
  loan_id?: string;

  @ApiPropertyOptional({
    description: 'Short reason for the record',
    maxLength: 500,
  })
  @IsOptional()
  @MaxLength(500)
  note?: string;

  @ApiProperty({
    description: 'Client intent ID (FR-003); a retry reuses this value',
    format: 'uuid',
  })
  @IsUUID()
  intent_id!: string;
}

/** US-23.7: a distinct reviewer decides the recorded finding. */
export class ReviewLossDto {
  @ApiProperty({
    description: 'Review decision',
    enum: ['confirmed', 'dismissed'],
  })
  @IsIn(['confirmed', 'dismissed'])
  decision!: 'confirmed' | 'dismissed';

  @ApiProperty({
    description: 'Client intent ID (FR-003); a retry reuses this value',
    format: 'uuid',
  })
  @IsUUID()
  intent_id!: string;
}

/**
 * US-23.7 / BP-LIBRARY-LOSS-CORRECTION-001: a correction names the finding
 * version the reviewer read (base_version), the corrected kind and a reason. A
 * stale base_version is refused as STALE_VERSION.
 */
export class CorrectLossDto {
  @ApiProperty({
    description:
      'Latest loss version the corrector read (STALE_VERSION if moved)',
    minimum: 1,
  })
  @IsInt()
  @Min(1)
  @Max(1000000)
  base_version!: number;

  @ApiProperty({ description: 'Corrected finding', enum: ['lost', 'damaged'] })
  @IsIn(['lost', 'damaged'])
  kind!: 'lost' | 'damaged';

  @ApiProperty({ description: 'Why the finding is corrected', maxLength: 500 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  reason!: string;

  @ApiProperty({
    description: 'Client intent ID (FR-003); a retry reuses this value',
    format: 'uuid',
  })
  @IsUUID()
  intent_id!: string;
}
