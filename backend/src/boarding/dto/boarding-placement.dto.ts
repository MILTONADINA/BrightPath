import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsDateString,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
} from 'class-validator';

/**
 * Reviewed accommodation placement (BP-BOARDING-PLACE-001, US-06.2). The bed
 * is identified by room and bed number: the schema has no separate bed entity.
 * Refusals are typed by the service: BED_TAKEN (409), NOT_ELIGIBLE (400),
 * PLACEMENT_POLICY_NOT_CONFIGURED and SAFEGUARDING_REVIEW_REQUIRED (409).
 */
export class PlaceLearnerDto {
  @ApiProperty({ description: 'Learner to place', format: 'uuid' })
  @IsUUID()
  learner_id!: string;

  @ApiProperty({ description: 'Dormitory room', format: 'uuid' })
  @IsUUID()
  room_id!: string;

  @ApiProperty({ description: 'Bed label inside the room', maxLength: 50 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  bed_number!: string;

  @ApiProperty({
    description: 'Placement start date (ISO 8601 date)',
    example: '2026-01-15',
  })
  @IsDateString()
  start_date!: string;

  @ApiProperty({
    description: 'Short placement reason (not welfare or health detail)',
    maxLength: 500,
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  reason!: string;

  @ApiPropertyOptional({
    description:
      'Safeguarding or inclusive review note, required when the school policy asks for one',
    maxLength: 500,
  })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  review_note?: string;

  @ApiProperty({
    description: 'Client intent id: one placement effect per intent (FR-012)',
    format: 'uuid',
  })
  @IsUUID()
  intent_id!: string;
}

/** Ending a placement keeps its history (BP-BOARDING-PLACE-001). */
export class EndPlacementDto {
  @ApiProperty({ description: 'Placement end date (ISO 8601 date)' })
  @IsDateString()
  end_date!: string;
}
