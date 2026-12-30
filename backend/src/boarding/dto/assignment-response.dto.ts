import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

/** Deliberately excludes the decision reason and evidence provenance. */
export class AssignmentReceiptDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;
}

export class HrAssignmentReceiptDto extends AssignmentReceiptDto {
  @ApiPropertyOptional({
    type: Date,
    format: 'date-time',
    description:
      'Calendar date a revocation ends the assignment, serialized as midnight UTC.',
  })
  effective_at?: Date;
}

export class AssignmentListItemDto extends AssignmentReceiptDto {
  @ApiProperty({ format: 'date-time' })
  effective_from!: Date;

  @ApiProperty({ nullable: true, type: Date, format: 'date-time' })
  effective_to!: Date | null;

  @ApiProperty({ nullable: true, type: String, format: 'uuid' })
  prior_id!: string | null;

  @ApiProperty({
    nullable: true,
    type: Date,
    format: 'date-time',
    description:
      'Appended ending instant; may be future. History does not imply current authority.',
  })
  ending_at!: Date | null;

  @ApiProperty({
    nullable: true,
    type: String,
    format: 'uuid',
    description: 'Who recorded that ending.',
  })
  ending_recorded_by!: string | null;

  @ApiProperty({
    nullable: true,
    type: Date,
    format: 'date-time',
    description:
      'When it was recorded. An ending at or before effective_from cancelled the row before it started.',
  })
  ending_recorded_at!: Date | null;

  @ApiPropertyOptional({ format: 'uuid' })
  dormitory_id?: string;

  @ApiPropertyOptional({ format: 'uuid' })
  staff_user_id?: string;

  @ApiPropertyOptional()
  capability?: string;

  @ApiPropertyOptional({ nullable: true, type: Date, format: 'date-time' })
  revoked_at?: Date | null;

  @ApiPropertyOptional({ format: 'uuid' })
  employment_id?: string;

  @ApiPropertyOptional()
  kind?: string;

  @ApiPropertyOptional({ format: 'uuid' })
  target_id?: string;

  @ApiPropertyOptional({ nullable: true, type: String })
  staff_name?: string | null;

  @ApiPropertyOptional({
    nullable: true,
    type: String,
    description: 'Staff assignments only: department, class or subject name.',
  })
  target_name?: string | null;
}

export class DutyAssignmentPageMetaDto {
  @ApiProperty({ minimum: 1, maximum: 100 })
  limit!: number;

  @ApiProperty()
  hasMore!: boolean;

  @ApiProperty({ nullable: true, type: String, format: 'uuid' })
  nextCursor!: string | null;
}

export class AssignmentPageDto {
  @ApiProperty({ enum: ['LIVE_KEYSET'] })
  pagination!: 'LIVE_KEYSET';

  @ApiProperty({ enum: ['LIVE_KEYSET'] })
  paging_mode!: 'LIVE_KEYSET';

  @ApiProperty({ type: [AssignmentListItemDto] })
  data!: AssignmentListItemDto[];

  @ApiProperty({ type: DutyAssignmentPageMetaDto })
  meta!: DutyAssignmentPageMetaDto;
}

export class AssignmentStaffOptionDto {
  @ApiProperty({ format: 'uuid', description: 'Staff record id (the cursor)' })
  id!: string;

  @ApiProperty({ format: 'uuid' })
  staff_user_id!: string;

  @ApiProperty({ description: 'Recorded name, else the staff number' })
  name!: string;

  @ApiProperty()
  designation!: string;
}

export class AssignmentStaffOptionPageDto {
  @ApiProperty({ enum: ['LIVE_KEYSET'] })
  pagination!: 'LIVE_KEYSET';

  @ApiProperty({ enum: ['LIVE_KEYSET'] })
  paging_mode!: 'LIVE_KEYSET';

  @ApiProperty({ type: [AssignmentStaffOptionDto] })
  data!: AssignmentStaffOptionDto[];

  @ApiProperty({ type: DutyAssignmentPageMetaDto })
  meta!: DutyAssignmentPageMetaDto;
}
