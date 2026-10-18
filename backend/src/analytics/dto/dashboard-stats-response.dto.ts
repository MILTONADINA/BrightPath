import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class DashboardStatsResponseDto {
  @ApiProperty()
  totalStudents!: number;

  @ApiProperty()
  activeStudents!: number;

  @ApiProperty()
  totalStaff!: number;

  @ApiProperty()
  totalClasses!: number;

  @ApiProperty({ nullable: true })
  attendanceRate!: number | null;

  @ApiProperty()
  passRate!: number;

  @ApiProperty()
  pendingInvites!: number;

  @ApiPropertyOptional({
    description: 'Dimensionless whole-percent collection rate',
  })
  collectionRate?: number;

  @ApiPropertyOptional({
    type: String,
    example: '90071992547409.93',
    description: 'Exact decimal collected revenue; never a JSON number',
  })
  revenue?: string;

  @ApiPropertyOptional({ example: 'KES' })
  currency?: string;
}
