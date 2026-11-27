import { ApiProperty } from '@nestjs/swagger';

class AdvancedOverviewScopeDto {
  @ApiProperty({ enum: ['organization', 'tenant'] })
  level!: 'organization' | 'tenant';

  @ApiProperty({ type: String, nullable: true })
  organizationId!: string | null;
}

class AdvancedOverviewFiguresDto {
  @ApiProperty()
  totalStudents!: number;

  @ApiProperty()
  newEnrollments!: number;

  @ApiProperty()
  withdrawals!: number;

  @ApiProperty({ type: Number, nullable: true })
  graduationRate!: number | null;

  @ApiProperty()
  completedCohort!: number;

  @ApiProperty({
    type: Number,
    nullable: true,
    description:
      'School attendance rate. null when the caller holds no school-leadership role or the covered scope has no entries (INV-TENANCY-020).',
  })
  attendanceRate!: number | null;

  @ApiProperty()
  averageGPA!: number;

  @ApiProperty()
  collectionRate!: number;

  @ApiProperty()
  topPerformers!: number;

  @ApiProperty()
  passRate!: number;
}

class AdvancedStudentRankingDto {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  name!: string;

  @ApiProperty()
  score!: number;

  @ApiProperty()
  rank!: number;
}

export class AdvancedAnalyticsOverviewResponseDto {
  @ApiProperty({ type: AdvancedOverviewScopeDto })
  scope!: AdvancedOverviewScopeDto;

  @ApiProperty({ type: AdvancedOverviewFiguresDto })
  overview!: AdvancedOverviewFiguresDto;

  @ApiProperty({ type: [AdvancedStudentRankingDto] })
  studentRankings!: AdvancedStudentRankingDto[];
}
