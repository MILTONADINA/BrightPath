import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsUUID, Max, Min } from 'class-validator';

export class LinkablePaymentQueryDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  organization_id!: string;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  after?: string;

  @ApiPropertyOptional({ minimum: 1, maximum: 100 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;
}

export class LinkablePaymentView {
  @ApiProperty({ format: 'uuid' })
  finance_settlement_id!: string;

  @ApiProperty({ format: 'uuid' })
  alumni_id!: string;

  @ApiProperty({ type: String, nullable: true })
  alumni_name!: string | null;

  @ApiProperty({ format: 'uuid' })
  relationship_version_id!: string;

  @ApiProperty()
  receipt_number!: string;

  @ApiProperty({ format: 'date' })
  payment_date!: string;

  @ApiProperty({ description: 'Exact decimal from the ledger' })
  amount!: string;

  @ApiProperty()
  currency!: string;
}

export class LinkablePaymentPageView {
  @ApiProperty({ enum: ['LIVE_KEYSET'] })
  pagination!: 'LIVE_KEYSET';

  @ApiProperty({ type: [LinkablePaymentView] })
  data!: LinkablePaymentView[];

  @ApiProperty({ type: String, nullable: true })
  next_cursor!: string | null;
}
