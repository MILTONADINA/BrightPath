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
    nullable: true,
    enum: ['students', 'staff', 'grades'],
  })
  import_type!: string | null;

  @ApiPropertyOptional({ nullable: true })
  file_name!: string | null;

  @ApiPropertyOptional({ nullable: true })
  records_total!: number | null;

  @ApiPropertyOptional({ nullable: true })
  records_success!: number | null;

  @ApiPropertyOptional({ nullable: true })
  records_failed!: number | null;

  @ApiProperty()
  status!: string;

  @ApiProperty({ format: 'date-time' })
  started_at!: Date;
}
