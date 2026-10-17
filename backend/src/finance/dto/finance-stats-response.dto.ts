import { ApiProperty } from '@nestjs/swagger';

const FIXED_2 = '^\\d+\\.\\d{2}$';

export class FinanceStatsResponseDto {
  @ApiProperty({ type: String, minLength: 3, maxLength: 3, nullable: true })
  currency!: string | null;

  @ApiProperty({ type: String, pattern: FIXED_2 })
  totalInvoiced!: string;

  @ApiProperty({ type: String, pattern: FIXED_2 })
  totalCollected!: string;

  @ApiProperty({ type: String, pattern: FIXED_2 })
  totalPending!: string;

  @ApiProperty({ type: 'integer', minimum: 0 })
  totalInvoices!: number;

  @ApiProperty({ type: 'integer', minimum: 0 })
  paidCount!: number;

  @ApiProperty({ type: 'integer', minimum: 0 })
  pendingCount!: number;

  @ApiProperty({ type: 'integer', minimum: 0 })
  overdueCount!: number;
}

export class FinanceSummaryStatsResponseDto {
  @ApiProperty({ type: String, minLength: 3, maxLength: 3, nullable: true })
  currency!: string | null;

  @ApiProperty({ type: String, pattern: FIXED_2 })
  totalRevenue!: string;

  @ApiProperty({ type: String, pattern: FIXED_2 })
  totalPending!: string;

  @ApiProperty({ type: String, pattern: FIXED_2 })
  totalOutstanding!: string;

  @ApiProperty({ type: 'integer', minimum: 0 })
  paidCount!: number;

  @ApiProperty({ type: 'integer', minimum: 0 })
  pendingCount!: number;

  @ApiProperty({ type: 'integer', minimum: 0 })
  overdueCount!: number;
}
