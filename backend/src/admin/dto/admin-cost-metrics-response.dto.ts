import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class AdminUsageMetricDto {
  @ApiProperty({ description: 'Current non-monetary usage quantity' })
  current!: number;

  @ApiProperty({ description: 'Projected non-monetary usage quantity' })
  estimated!: number;

  @ApiPropertyOptional({
    description: 'Plan usage allowance, or null when no allowance is known',
    nullable: true,
  })
  limit!: number | null;
}

export class AdminCostBreakdownDto {
  @ApiProperty({ type: String, example: '0.00' })
  database!: string;

  @ApiProperty({ type: String, example: '0.00' })
  storage!: string;

  @ApiProperty({ type: String, example: '10.00' })
  api!: string;

  @ApiProperty({ type: String, example: '0.00' })
  realtime!: string;
}

export class AdminCostMetricsResponseDto {
  @ApiProperty({ type: AdminUsageMetricDto })
  apiRequests!: AdminUsageMetricDto;

  @ApiProperty({ type: AdminUsageMetricDto })
  databaseSize!: AdminUsageMetricDto;

  @ApiProperty({ type: AdminUsageMetricDto })
  storage!: AdminUsageMetricDto;

  @ApiProperty({ type: AdminUsageMetricDto })
  realtimeConnections!: AdminUsageMetricDto;

  @ApiProperty({
    type: String,
    example: '35.00',
    description: 'Exact decimal USD estimate; never a JSON number',
  })
  estimatedMonthlyCost!: string;

  @ApiProperty({ type: AdminCostBreakdownDto })
  costBreakdown!: AdminCostBreakdownDto;
}
