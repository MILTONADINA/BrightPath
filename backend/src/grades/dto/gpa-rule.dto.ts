import { IsObject, IsUUID } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

/**
 * FR-008: an activated GPA rule must state every treatment element. The
 * treatments object carries institution-stated values only; the service refuses
 * unknown keys and any element left unstated.
 */
export class ActivateGpaRuleDto {
  @ApiProperty({
    format: 'uuid',
    description:
      'Client idempotency key. A retry with the same key returns the same rule version.',
  })
  @IsUUID('4')
  intent_id!: string;

  @ApiProperty({
    type: 'object',
    additionalProperties: true,
    description:
      'Treatment elements keyed by name: publication_states, periods, attempted_vs_earned, transfer, failed, withdrawn, incomplete, repeats, amnesty, programme_change, rounding. Every element is required.',
  })
  @IsObject()
  treatments!: Record<string, unknown>;
}
