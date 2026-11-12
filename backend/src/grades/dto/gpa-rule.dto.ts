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
      'Treatment elements keyed by name. Every element is required; each value must be one of the closed set: publication_states=published; periods=all_terms; attempted_vs_earned=earned_credits|attempted_credits; transfer=include|exclude; failed=include_zero; withdrawn=include|exclude; incomplete=exclude; repeats=latest_attempt|all_attempts; amnesty=none; programme_change=carry_forward; rounding=half_up_2dp. Unknown keys and out-of-set values are refused (422 GPA.RULE.INVALID_VALUE).',
  })
  @IsObject()
  treatments!: Record<string, unknown>;
}
