import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsDateString,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Length,
  Max,
  Min,
} from 'class-validator';

/** Purposes an evidence item may be bound to (feature-92 FR-008). */
export const LOGBOOK_EVIDENCE_PURPOSES = ['timestamped_photo', 'document'];

/** POST /tvet/logbook/:id/evidence body (feature-92 FR-008). */
export class AttachLogbookEvidenceDto {
  @ApiProperty({
    maximum: 2147483647,
    description:
      'The entry version the learner read; a stale value is refused with PLACEMENT.ENTRY_VERSION.STALE',
    minimum: 1,
    example: 1,
  })
  @IsInt()
  @Min(1)
  @Max(2147483647)
  entry_version!: number;

  @ApiProperty({
    description:
      'Client intent identity; a retry with the same value returns the stored evidence item',
    maxLength: 128,
    example: 'intent-logbook-evidence-01',
  })
  @IsString()
  @Length(1, 128)
  intent_id!: string;

  @ApiProperty({
    enum: LOGBOOK_EVIDENCE_PURPOSES,
    description:
      'Purpose the file was uploaded for; the item is quarantined and counts toward nothing until released',
  })
  @IsIn(LOGBOOK_EVIDENCE_PURPOSES)
  purpose!: string;

  @ApiProperty({
    description:
      'Storage path issued to this learner by an unexpired upload intent',
    maxLength: 512,
    example: 'tenant-a/placement-logs/entry-1/photo-01.jpg',
  })
  @IsString()
  @Length(1, 512)
  storage_path!: string;
}

/** POST /tvet/logbook/:id/correct body (feature-92 FR-008). */
export class CorrectLogbookEntryDto {
  @ApiProperty({
    maximum: 2147483647,
    description:
      'The entry version the learner read; a stale value is refused with PLACEMENT.ENTRY_VERSION.STALE',
    minimum: 1,
    example: 1,
  })
  @IsInt()
  @Min(1)
  @Max(2147483647)
  entry_version!: number;

  @ApiProperty({
    description:
      'Client intent identity; a retry with the same value returns the superseding entry',
    maxLength: 128,
    example: 'intent-logbook-correct-01',
  })
  @IsString()
  @Length(1, 128)
  intent_id!: string;

  @ApiProperty({ description: 'Corrected entry date (ISO 8601)' })
  @IsDateString()
  entry_date!: string;

  @ApiProperty({ maxLength: 5000 })
  @IsString()
  @Length(1, 5000)
  activities_description!: string;

  @ApiPropertyOptional({ maxLength: 5000 })
  @IsOptional()
  @IsString()
  @Length(0, 5000)
  skills_learned?: string;

  @ApiPropertyOptional({ minimum: 0 })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(2147483647)
  hours_worked?: number;

  @ApiPropertyOptional({ minimum: 1 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(2147483647)
  week_number?: number;
}
