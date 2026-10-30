import { ApiProperty } from '@nestjs/swagger';

export class CounselingSessionStudentRefDto {
  @ApiProperty()
  first_name!: string;

  @ApiProperty()
  last_name!: string;

  @ApiProperty()
  admission_number!: string;
}

export class CounselingSessionCounselorUserDto {
  @ApiProperty({ type: String, nullable: true })
  first_name!: string | null;

  @ApiProperty({ type: String, nullable: true })
  last_name!: string | null;
}

export class CounselingSessionCounselorDto {
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  deleted_at!: string | null;

  @ApiProperty({ type: CounselingSessionCounselorUserDto, nullable: true })
  users!: CounselingSessionCounselorUserDto | null;
}

/** `@db.Date` / `@db.Time` columns serialize as ISO-8601 timestamps. */
export class CounselingSessionResponseDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'uuid' })
  tenant_id!: string;

  @ApiProperty({ format: 'uuid' })
  student_id!: string;

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  counselor_id!: string | null;

  @ApiProperty({ type: String, nullable: true })
  session_type!: string | null;

  @ApiProperty({ format: 'date-time' })
  session_date!: string;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  session_time!: string | null;

  @ApiProperty({ type: 'integer', nullable: true })
  duration_minutes!: number | null;

  @ApiProperty()
  reason!: string;

  @ApiProperty({ type: String, nullable: true })
  notes!: string | null;

  @ApiProperty({ type: String, nullable: true })
  recommendations!: string | null;

  @ApiProperty({ type: Boolean, nullable: true })
  follow_up_required!: boolean | null;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  follow_up_date!: string | null;

  @ApiProperty({ type: String, nullable: true })
  status!: string | null;

  @ApiProperty({ type: Boolean, nullable: true })
  parent_notified!: boolean | null;

  @ApiProperty({ type: Boolean, nullable: true })
  confidential!: boolean | null;

  @ApiProperty({ format: 'date-time' })
  created_at!: string;

  @ApiProperty({ format: 'date-time' })
  updated_at!: string;

  @ApiProperty({ type: CounselingSessionStudentRefDto })
  students!: CounselingSessionStudentRefDto;

  @ApiProperty({ type: CounselingSessionCounselorDto, nullable: true })
  staff!: CounselingSessionCounselorDto | null;
}
