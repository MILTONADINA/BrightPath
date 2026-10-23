import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

/** One assignment row in the GET /assignments page (scalar metadata only). */
export class AssignmentListItemDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'uuid' })
  tenant_id!: string;

  @ApiProperty()
  title!: string;

  @ApiProperty()
  description!: string;

  @ApiPropertyOptional({ nullable: true })
  instructions?: string | null;

  @ApiProperty({ enum: ['published', 'draft'] })
  status!: 'published' | 'draft';

  @ApiProperty()
  is_published!: boolean;

  @ApiPropertyOptional({ format: 'uuid', nullable: true })
  course_id?: string | null;

  @ApiPropertyOptional({ format: 'uuid', nullable: true })
  subject_id?: string | null;

  @ApiPropertyOptional({ format: 'uuid', nullable: true })
  class_id?: string | null;

  @ApiPropertyOptional({ format: 'uuid', nullable: true })
  term_id?: string | null;

  @ApiPropertyOptional({ nullable: true })
  assignment_type?: string | null;

  @ApiPropertyOptional({
    nullable: true,
    description: 'Decimal(6,2) serialized as a JSON string.',
  })
  max_score?: string | null;

  @ApiPropertyOptional({ format: 'date-time', nullable: true })
  due_date?: string | null;

  @ApiProperty({ format: 'uuid' })
  created_by!: string;

  @ApiProperty({ format: 'date-time' })
  created_at!: string;

  @ApiProperty({ format: 'date-time' })
  updated_at!: string;
}

/** Cursor-page metadata emitted by toCursorPage. */
export class AssignmentListMetaDto {
  @ApiProperty({ description: 'Rows matching the filters, across all pages.' })
  total!: number;

  @ApiProperty({ minimum: 1, maximum: 100 })
  limit!: number;

  @ApiProperty()
  hasMore!: boolean;

  @ApiProperty({
    nullable: true,
    type: String,
    description: 'Pass as `after` to fetch the next page; null on the last.',
  })
  nextCursor!: string | null;
}

/** GET /assignments success envelope. */
export class AssignmentListResponseDto {
  @ApiProperty()
  success!: boolean;

  @ApiProperty({ type: [AssignmentListItemDto] })
  data!: AssignmentListItemDto[];

  @ApiPropertyOptional({ type: AssignmentListMetaDto })
  meta?: AssignmentListMetaDto;
}
