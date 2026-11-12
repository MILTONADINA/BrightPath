import { ApiProperty } from '@nestjs/swagger';
import { IsInt, IsUUID, Max, Min } from 'class-validator';

/** POST /university/exams/timetable/:id/seats (FR-010). */
export class ReserveExamSeatDto {
  @ApiProperty({
    description: 'Approved registration (candidate)',
    format: 'uuid',
  })
  @IsUUID()
  registration_id!: string;

  @ApiProperty({
    description: 'Seat number within the venue capacity (1-based)',
    example: 12,
    minimum: 1,
    maximum: 10000,
  })
  @IsInt()
  @Min(1)
  @Max(10000)
  seat_number!: number;

  @ApiProperty({ description: 'Client idempotency key', format: 'uuid' })
  @IsUUID()
  intent_id!: string;
}
