import { ApiProperty } from '@nestjs/swagger';

/**
 * Feature 48 FR-005 / FR-006 (INV-CONTRACT-023): the `project` view of one
 * `alumni_fund_allocations` row (restricted-fund-allocation.helper.ts), the
 * same on the first write and on a replay. The BigInt minor-unit amount is an
 * exact integer string.
 */
export class RestrictedFundAllocationView {
  @ApiProperty({ type: String, format: 'uuid' }) id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) fund_id!: string;
  @ApiProperty({
    type: String,
    format: 'uuid',
    nullable: true,
    description: 'The corrected allocation; null on an original allocation',
  })
  corrects_id!: string | null;
  @ApiProperty({ type: String, example: 'KES' }) currency!: string;
  @ApiProperty({
    type: String,
    example: '150000',
    description: 'Signed minor units (BigInt) as an exact integer string',
  })
  amount_minor!: string;
  @ApiProperty({ type: String, format: 'date-time' }) created_at!: string;
}
