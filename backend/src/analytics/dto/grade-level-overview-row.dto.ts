import { ApiProperty } from '@nestjs/swagger';

export class GradeLevelOverviewRowDto {
  @ApiProperty({ format: 'uuid' })
  gradeLevelId!: string;

  @ApiProperty({ example: 'Grade 1' })
  name!: string;

  @ApiProperty()
  level!: number;

  @ApiProperty()
  students!: number;

  @ApiProperty()
  classes!: number;

  @ApiProperty({
    nullable: true,
    type: Number,
    description:
      'Present percentage over the last 30 days. Null when the caller holds no school-leadership role for this grade school (INV-TENANCY-020).',
  })
  avgAttendance!: number | null;
}
