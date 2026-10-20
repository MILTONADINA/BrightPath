import { ApiProperty } from '@nestjs/swagger';

/** One persisted import audit row (the shape DataImportLogController writes). */
export class ImportHistoryEntryDto {
  @ApiProperty({ type: String, format: 'uuid' })
  id!: string;

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  tenant_id!: string | null;

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  user_id!: string | null;

  @ApiProperty({ example: 'import_students' })
  action!: string;

  @ApiProperty({ example: 'import' })
  resource_type!: string;

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  resource_id!: string | null;

  @ApiProperty({
    type: 'object',
    additionalProperties: true,
    nullable: true,
    description:
      'import_type, file_name, records_total, records_success, records_failed',
  })
  changes!: Record<string, unknown> | null;

  @ApiProperty({ type: String, nullable: true })
  ip_address!: string | null;

  @ApiProperty({ type: String, nullable: true })
  user_agent!: string | null;

  @ApiProperty({ example: 'success' })
  status!: string;

  @ApiProperty({ type: String, nullable: true })
  error_message!: string | null;

  @ApiProperty({ type: String, format: 'date-time' })
  created_at!: string;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  updated_at!: string | null;
}

export class ImportHistoryMetaDto {
  @ApiProperty({ type: 'integer' })
  total!: number;

  @ApiProperty({ type: 'integer' })
  limit!: number;

  @ApiProperty()
  hasMore!: boolean;

  @ApiProperty({ type: String, nullable: true })
  nextCursor!: string | null;
}

export class ImportHistoryPageDto {
  @ApiProperty({ example: true })
  success!: boolean;

  @ApiProperty({ type: [ImportHistoryEntryDto] })
  data!: ImportHistoryEntryDto[];

  @ApiProperty({ type: ImportHistoryMetaDto })
  meta!: ImportHistoryMetaDto;
}

export class TestDataCleanupResponseDto {
  @ApiProperty({ example: true })
  success!: boolean;

  @ApiProperty({ example: 'Test data cleaned up' })
  message!: string;
}
