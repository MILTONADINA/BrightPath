import { ApiProperty } from '@nestjs/swagger';
import {
  ArrayMaxSize,
  ArrayUnique,
  IsArray,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import {
  ACCOMMODATION_ADJUSTMENTS,
  type AccommodationAdjustment,
} from '../university-exam-accommodation.helper';

/** POST /university/exams/registrations/:id/accommodation-decisions (FR-019). */
export class RecordAccommodationDecisionDto {
  @ApiProperty({
    description:
      'Latest decision version the caller read (0 when none exists); a stale value is refused',
    minimum: 0,
  })
  @IsInt()
  @Min(0)
  @Max(100000)
  expected_version!: number;

  @ApiProperty({ enum: ['approved', 'withdrawn'] })
  @IsIn(['approved', 'withdrawn'])
  decision_status!: 'approved' | 'withdrawn';

  @ApiProperty({
    description: 'Operational adjustments only; no clinical detail is accepted',
    enum: ACCOMMODATION_ADJUSTMENTS,
    isArray: true,
  })
  @IsArray()
  @ArrayUnique()
  @ArrayMaxSize(ACCOMMODATION_ADJUSTMENTS.length)
  @IsIn(ACCOMMODATION_ADJUSTMENTS, { each: true })
  operational_adjustments!: AccommodationAdjustment[];

  @ApiProperty({ description: 'Reason for the decision', maxLength: 500 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  reason!: string;

  @ApiProperty({ description: 'Client idempotency key', format: 'uuid' })
  @IsUUID()
  intent_id!: string;
}
