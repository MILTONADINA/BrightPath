import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

/** One membership's outcome. `row` is the request index. */
export class MembershipBatchOutcomeDto {
  @ApiProperty({
    description: 'Zero-based index of the item in the request',
    example: 0,
  })
  row!: number;

  @ApiProperty({ description: 'The intent id the client sent', format: 'uuid' })
  intent_id!: string;

  @ApiProperty({
    description:
      'created: membership written now. already_recorded: intent committed earlier with the same membership (restart). already_member: the learner already holds a live membership in this section and period. refused: not written; see reason',
    enum: ['created', 'already_recorded', 'already_member', 'refused'],
  })
  outcome!: 'created' | 'already_recorded' | 'already_member' | 'refused';

  @ApiPropertyOptional({
    description:
      'Membership id when created, already_recorded or already_member',
    format: 'uuid',
  })
  enrollment_id?: string;

  @ApiPropertyOptional({
    description: 'Why the membership was refused',
    enum: [
      'intent_conflict',
      'learner_not_found',
      'learner_status_not_permitted',
      'period_not_found',
      'period_closed',
      'section_not_found',
      'section_not_in_period',
      'section_full',
      'active_in_other_section',
    ],
  })
  reason?: string;
}

/** Membership batch result: totals and one outcome per item, in request order. */
export class MembershipBatchResponseDto {
  @ApiProperty({
    description: 'Memberships created by this request',
    example: 0,
  })
  created!: number;

  @ApiProperty({
    description: 'Items already recorded under the same intent',
    example: 0,
  })
  already_recorded!: number;

  @ApiProperty({
    description: 'Items that already held a live membership',
    example: 0,
  })
  already_member!: number;

  @ApiProperty({ description: 'Items not written', example: 0 })
  refused!: number;

  @ApiProperty({
    description: 'One outcome per request item, in request order',
    type: [MembershipBatchOutcomeDto],
  })
  memberships!: MembershipBatchOutcomeDto[];
}
