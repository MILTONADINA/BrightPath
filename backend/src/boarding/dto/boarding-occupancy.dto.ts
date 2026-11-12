import { ApiProperty } from '@nestjs/swagger';
import {
  IsDateString,
  IsIn,
  IsNotEmpty,
  IsString,
  IsUUID,
  MaxLength,
} from 'class-validator';
import { PHYSICAL_STATE } from '../boarding-physical-state.helper';

/**
 * A deliberate physical-occupancy observation (BP-BOARDING-OCCUPANCY-001).
 * The observed state is PRESENT or ABSENT at a named location; it is never
 * inferred from a placement or from granted leave.
 */
export class RecordOccupancyDto {
  @ApiProperty({ description: 'Learner observed', format: 'uuid' })
  @IsUUID()
  learner_id!: string;

  @ApiProperty({
    description: 'Where the learner was observed (e.g. "Hall A - room 3")',
    maxLength: 120,
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  location!: string;

  @ApiProperty({
    description: 'Observed physical state',
    enum: [PHYSICAL_STATE.PRESENT, PHYSICAL_STATE.ABSENT],
  })
  @IsIn([PHYSICAL_STATE.PRESENT, PHYSICAL_STATE.ABSENT])
  physical_state!: typeof PHYSICAL_STATE.PRESENT | typeof PHYSICAL_STATE.ABSENT;

  @ApiProperty({
    description: 'When the learner was observed (ISO 8601)',
    format: 'date-time',
  })
  @IsDateString()
  observed_at!: string;

  @ApiProperty({
    description: 'Client-generated idempotency key for this observation',
    format: 'uuid',
  })
  @IsUUID()
  intent_id!: string;
}
