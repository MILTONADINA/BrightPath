import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, IsUUID, MaxLength } from 'class-validator';

/**
 * Record an emergency or break-glass action. There is no alert, verification or
 * diagnosis field: an application alert cannot be recorded as safety or as
 * authority for treatment (BP-HEALTH-EMERGENCY-ACTION-001).
 */
export class RecordEmergencyActionDto {
  @ApiProperty({ format: 'uuid', description: 'Learner UUID' })
  @IsUUID()
  learner_id!: string;

  @ApiProperty({ format: 'uuid', description: 'Client intent id for replay' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ maxLength: 500, description: 'Why the action was taken' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  reason!: string;

  @ApiProperty({
    maxLength: 64,
    description: 'Minimum disclosure scope (vocabulary set by the school)',
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(64)
  disclosure_scope!: string;
}
