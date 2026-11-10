import { ApiProperty } from '@nestjs/swagger';
import {
  IsDateString,
  IsEnum,
  IsNotEmpty,
  IsString,
  IsUUID,
  MaxLength,
} from 'class-validator';
import { REQUIRED_VENUE_EVIDENCE } from '../university-exam-venue-safety.helper';

/** POST /university/exams/venues/:id/evidence (FR-009). */
export class RecordVenueEvidenceDto {
  @ApiProperty({
    description: 'Evidence kind',
    enum: REQUIRED_VENUE_EVIDENCE,
  })
  @IsEnum(REQUIRED_VENUE_EVIDENCE)
  evidence_kind!: (typeof REQUIRED_VENUE_EVIDENCE)[number];

  @ApiProperty({
    description: 'Inspection or certificate reference',
    maxLength: 200,
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  evidence_ref!: string;

  @ApiProperty({ description: 'Evidence valid from (ISO 8601 instant)' })
  @IsDateString()
  valid_from!: string;

  @ApiProperty({
    description: 'Evidence valid until (ISO 8601 instant, exclusive)',
  })
  @IsDateString()
  valid_until!: string;

  @ApiProperty({ description: 'Client idempotency key', format: 'uuid' })
  @IsUUID()
  intent_id!: string;
}
