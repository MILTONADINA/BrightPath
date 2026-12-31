import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

/** The student columns the record lists include (see students-profile-records.helper.ts). */
export class StudentRecordOwnerResponseDto {
  @ApiProperty()
  first_name!: string;

  @ApiProperty()
  last_name!: string;

  @ApiProperty()
  admission_number!: string;
}

/**
 * `@db.Date` columns serialize as an ISO-8601 timestamp (midnight UTC), not a
 * bare date, because Prisma returns a JS Date.
 */
export class StudentCertificateResponseDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'uuid' })
  tenant_id!: string;

  @ApiProperty({ format: 'uuid' })
  student_id!: string;

  @ApiProperty()
  certificate_type!: string;

  @ApiProperty()
  title!: string;

  @ApiProperty({ type: String, nullable: true })
  description!: string | null;

  @ApiProperty({ format: 'date-time' })
  issued_date!: string;

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  issued_by!: string | null;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  valid_until!: string | null;

  @ApiProperty({ type: String, nullable: true })
  certificate_number!: string | null;

  @ApiProperty({ type: String, nullable: true })
  certificate_url!: string | null;

  @ApiProperty({ type: String, nullable: true })
  verification_code!: string | null;

  @ApiProperty({ type: Boolean, nullable: true })
  is_verified!: boolean | null;

  @ApiProperty({
    type: 'object',
    additionalProperties: true,
    nullable: true,
  })
  metadata!: Record<string, unknown> | null;

  @ApiProperty({ format: 'date-time' })
  created_at!: string;

  @ApiProperty({ format: 'date-time' })
  updated_at!: string;

  @ApiPropertyOptional({
    format: 'uuid',
    description: 'Version a governed record in force was read from',
  })
  source_version_id?: string;

  @ApiPropertyOptional({ type: 'integer' })
  source_version?: number;

  @ApiProperty({ type: StudentRecordOwnerResponseDto })
  students!: StudentRecordOwnerResponseDto;
}

export class StudentAchievementResponseDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'uuid' })
  tenant_id!: string;

  @ApiProperty({ format: 'uuid' })
  student_id!: string;

  @ApiProperty()
  achievement_type!: string;

  @ApiProperty()
  title!: string;

  @ApiProperty({ type: String, nullable: true })
  description!: string | null;

  @ApiProperty({ format: 'date-time' })
  achievement_date!: string;

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  academic_year_id!: string | null;

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  term_id!: string | null;

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  awarded_by!: string | null;

  @ApiProperty({ type: String, nullable: true })
  award_name!: string | null;

  @ApiProperty({ type: String, nullable: true })
  competition_level!: string | null;

  @ApiProperty({ type: String, nullable: true })
  position!: string | null;

  @ApiProperty({ type: Number, nullable: true })
  points_earned!: number | null;

  @ApiProperty({ type: String, nullable: true })
  certificate_url!: string | null;

  @ApiProperty({ type: Boolean, nullable: true })
  is_public!: boolean | null;

  @ApiProperty({ format: 'date-time' })
  created_at!: string;

  @ApiProperty({ format: 'date-time' })
  updated_at!: string;

  @ApiPropertyOptional({
    format: 'uuid',
    description: 'Version a governed record in force was read from',
  })
  source_version_id?: string;

  @ApiPropertyOptional({ type: 'integer' })
  source_version?: number;

  @ApiProperty({ type: StudentRecordOwnerResponseDto })
  students!: StudentRecordOwnerResponseDto;
}
