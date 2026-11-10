import { IsUUID, Matches, MaxLength } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

/**
 * feature-36 FR-002 (BP-QUOTA-RESERVATION-001): operator decision on one HELD
 * seat unit. The decision is taken only from the provisioning saga's proof; the
 * body cannot supply an outcome.
 */
export class ReconcileQuotaReservationDto {
  @ApiProperty({
    description:
      'Stable per operator decision. The decision is recorded with this intent; a replay after the unit is decided returns its state without writing.',
    format: 'uuid',
  })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({
    description: 'Operator reason, recorded with the decision audit fact.',
    maxLength: 500,
  })
  @MaxLength(500)
  @Matches(/\S/, { message: 'reason must not be blank' })
  reason!: string;
}
