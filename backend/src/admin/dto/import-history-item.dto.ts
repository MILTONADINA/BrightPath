import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

/**
 * One import-history row. Counts and file name are lifted out of the audit
 * row's `changes` JSON so clients read them at top level.
 */
export class ImportHistoryItemDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ example: 'import_staff' })
  action!: string;

  @ApiPropertyOptional({
    type: String,
    nullable: true,
    enum: ['students', 'staff', 'grades'],
  })
  import_type!: string | null;

  @ApiPropertyOptional({ type: String, nullable: true })
  file_name!: string | null;

  @ApiPropertyOptional({ type: 'integer', nullable: true })
  records_total!: number | null;

  @ApiPropertyOptional({ type: 'integer', nullable: true })
  records_success!: number | null;

  @ApiPropertyOptional({ type: 'integer', nullable: true })
  records_failed!: number | null;

  @ApiProperty()
  status!: string;

  @ApiProperty({ format: 'date-time' })
  started_at!: Date;
}
