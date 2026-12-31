import { ApiProperty } from '@nestjs/swagger';

/** Feature 48 SL-1: one settlement a person can pick to allocate from. */
export class RestrictedFundSettlementOptionView {
  @ApiProperty({ format: 'uuid' }) settlement_id!: string;
  @ApiProperty({ format: 'uuid' }) contribution_family_id!: string;
  @ApiProperty() receipt_number!: string;
  @ApiProperty({ example: '2026-12-01' }) payment_date!: string;
  @ApiProperty({ example: 'KES' }) currency!: string;
  @ApiProperty({
    type: String,
    nullable: true,
    description: 'Minor units; null when blocked',
  })
  settled_minor!: string | null;
  @ApiProperty({
    type: String,
    nullable: true,
    description: 'Unallocated minor units; null when blocked',
  })
  remaining_minor!: string | null;
  @ApiProperty({
    type: String,
    nullable: true,
    description: 'Why it cannot be allocated; null when it can',
  })
  blocked!: string | null;
}

export class RestrictedFundSettlementPageView {
  @ApiProperty({ enum: ['LIVE_KEYSET'] }) pagination!: 'LIVE_KEYSET';
  @ApiProperty({ type: [RestrictedFundSettlementOptionView] })
  data!: RestrictedFundSettlementOptionView[];
  @ApiProperty({ type: String, nullable: true }) next_cursor!: string | null;
}
