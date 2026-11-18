import { ApiProperty } from '@nestjs/swagger';
import { IsString, Matches, MaxLength } from 'class-validator';

/** Body of POST runs/:runId/instructions: one intent per initiation (FR-016). */
export class PayrollInitiationDto {
  @ApiProperty({
    example: 'intent-initiate-2026-11',
    description: 'Idempotency intent; the same run never accepts a second one',
  })
  @IsString()
  @MaxLength(128)
  @Matches(/^[A-Za-z0-9._:-]+$/)
  intentId!: string;
}
