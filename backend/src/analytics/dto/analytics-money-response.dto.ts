import { ApiProperty } from '@nestjs/swagger';

const EXACT_MONEY_PATTERN = '^\\d+\\.\\d{2}$';

export class AnalyticsInsightResponseDto {
  @ApiProperty({ enum: ['attendance', 'academic', 'finance'] })
  category!: 'attendance' | 'academic' | 'finance';

  @ApiProperty({ enum: ['info', 'warning', 'critical'] })
  severity!: 'info' | 'warning' | 'critical';

  @ApiProperty()
  title!: string;

  @ApiProperty()
  description!: string;

  @ApiProperty({ description: 'Dimensionless number of affected records' })
  affectedCount!: number;

  @ApiProperty({
    enum: ['AI', 'RULES', 'UNAVAILABLE'],
    description: 'Set by the server: model answer, rules or no answer',
  })
  source!: 'AI' | 'RULES' | 'UNAVAILABLE';
}

export class AnalyticsInsightsResponseDto {
  @ApiProperty({ type: [AnalyticsInsightResponseDto] })
  insights!: AnalyticsInsightResponseDto[];
}

export class AnalyticsInsightsRefreshResponseDto {
  @ApiProperty({ description: 'Whether a tenant-scoped cache was cleared' })
  cleared!: boolean;
}

export class AnalyticsFinancialTrendResponseDto {
  @ApiProperty({ example: '2026-08', pattern: '^\\d{4}-\\d{2}$' })
  month!: string;

  @ApiProperty({ example: 'KES', pattern: '^[A-Z]{3}$' })
  currency!: string;

  @ApiProperty({ type: String, pattern: EXACT_MONEY_PATTERN })
  invoiced!: string;

  @ApiProperty({ type: String, pattern: EXACT_MONEY_PATTERN })
  collected!: string;

  @ApiProperty({ type: String, pattern: EXACT_MONEY_PATTERN })
  outstanding!: string;
}
