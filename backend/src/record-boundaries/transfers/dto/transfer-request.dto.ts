import { ApiProperty } from '@nestjs/swagger';
import { IsISO8601, IsUUID, Matches } from 'class-validator';

/**
 * Body for POST /transfers (BP-TRANSFER-INTERNAL-001, FR-035). Opens one
 * internal transfer of a learner from the source leaf school to a sibling leaf
 * school of the same tenant. Tenant and actor come from the JWT. No profile,
 * guardian, payer, debt or conduct field exists in this contract.
 */
export class RecordBoundariesTransferCreateRequestDto {
  @ApiProperty({
    description: 'Source leaf school (organization) the learner belongs to',
    format: 'uuid',
  })
  @IsUUID()
  organization_id!: string;

  @ApiProperty({
    description: 'Destination sibling leaf school (organization)',
    format: 'uuid',
  })
  @IsUUID()
  destination_organization_id!: string;

  @ApiProperty({
    description: 'Learner (student) id at the source school',
    format: 'uuid',
  })
  @IsUUID()
  learner_id!: string;

  @ApiProperty({
    description: 'Requested effective date (school-local calendar date)',
    example: '2027-01-11',
  })
  @IsISO8601({ strict: true })
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  effective_date!: string;

  @ApiProperty({
    description:
      'Client intent id. A retry with the same intent returns the same transfer with no second request.',
    format: 'uuid',
  })
  @IsUUID()
  intent_id!: string;
}
