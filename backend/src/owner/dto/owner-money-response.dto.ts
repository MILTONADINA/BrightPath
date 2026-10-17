import { ApiProperty } from '@nestjs/swagger';

const EXACT_MONEY_PATTERN = '^\\d+\\.\\d{2}$';

export class OwnerNetworkStatsResponseDto {
  @ApiProperty()
  totalSchools!: number;

  @ApiProperty()
  totalStudents!: number;

  @ApiProperty()
  totalStaff!: number;
}

export class OwnerNetworkMetricsResponseDto {
  @ApiProperty({ description: 'Dimensionless whole-percent attendance rate' })
  attendance_rate!: number;

  @ApiProperty({ description: 'Dimensionless whole-percent collection rate' })
  collection_rate!: number;

  @ApiProperty({ type: String, pattern: EXACT_MONEY_PATTERN })
  total_revenue!: string;

  @ApiProperty({ type: String, pattern: EXACT_MONEY_PATTERN })
  total_invoiced!: string;

  @ApiProperty({ example: 'KES', pattern: '^[A-Z]{3}$' })
  currency!: string;
}

export class OwnerEnrollmentTrendResponseDto {
  @ApiProperty({ example: '2026-08', pattern: '^\\d{4}-\\d{2}$' })
  month!: string;

  @ApiProperty()
  count!: number;
}

export class OwnerRevenueTrendResponseDto {
  @ApiProperty({ example: '2026-08', pattern: '^\\d{4}-\\d{2}$' })
  month!: string;

  @ApiProperty({ type: String, pattern: EXACT_MONEY_PATTERN })
  amount!: string;
}

export class OwnerAggregatedReportResponseDto {
  @ApiProperty()
  total_schools!: number;

  @ApiProperty()
  total_students!: number;

  @ApiProperty()
  total_staff!: number;

  @ApiProperty({ type: String, pattern: EXACT_MONEY_PATTERN })
  total_revenue!: string;

  @ApiProperty({ example: 'KES', pattern: '^[A-Z]{3}$' })
  currency!: string;

  @ApiProperty({ description: 'Dimensionless whole-percent collection rate' })
  avg_collection_rate!: number;

  @ApiProperty({ description: 'Dimensionless whole-percent attendance rate' })
  avg_attendance_rate!: number;

  @ApiProperty({ description: 'Dimensionless grade-point average' })
  avg_gpa!: number;

  @ApiProperty({ type: [OwnerEnrollmentTrendResponseDto] })
  enrollment_trend!: OwnerEnrollmentTrendResponseDto[];

  @ApiProperty({ type: [OwnerRevenueTrendResponseDto] })
  revenue_trend!: OwnerRevenueTrendResponseDto[];
}
