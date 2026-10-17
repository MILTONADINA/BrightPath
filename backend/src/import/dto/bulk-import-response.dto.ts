import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class BulkImportOrganizationDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  name!: string;
}

export class BulkImportOrganizationsResponseDto {
  @ApiProperty({ type: [BulkImportOrganizationDto] })
  organizations!: BulkImportOrganizationDto[];

  @ApiProperty()
  hasMore!: boolean;
}

export class BulkImportIssueResponseDto {
  @ApiProperty({ minimum: 2 })
  row!: number;

  @ApiProperty()
  field!: string;

  @ApiProperty()
  message!: string;

  @ApiPropertyOptional({
    oneOf: [
      { type: 'string' },
      { type: 'number' },
      { type: 'boolean' },
      { type: 'object', additionalProperties: true },
      { type: 'array', items: {} },
    ],
  })
  value?: unknown;
}

export class BulkImportDuplicateResponseDto {
  @ApiProperty({ minimum: 2 })
  row!: number;

  @ApiProperty()
  type!: string;

  @ApiProperty()
  key!: string;
}

export class BulkImportValidationResponseDto {
  @ApiProperty()
  valid!: boolean;

  @ApiProperty({ minimum: 1, maximum: 500 })
  totalRows!: number;

  @ApiProperty({ minimum: 0, maximum: 500 })
  validRows!: number;

  @ApiProperty({ minimum: 0, maximum: 500 })
  invalidRows!: number;

  @ApiProperty({ type: [BulkImportIssueResponseDto] })
  errors!: BulkImportIssueResponseDto[];

  @ApiProperty({ type: [BulkImportDuplicateResponseDto] })
  duplicates!: BulkImportDuplicateResponseDto[];

  @ApiProperty({ type: [BulkImportIssueResponseDto] })
  warnings!: BulkImportIssueResponseDto[];

  @ApiProperty({ minimum: 0 })
  errorsTotal!: number;

  @ApiProperty({ minimum: 0 })
  warningsTotal!: number;

  @ApiProperty()
  errorsTruncated!: boolean;

  @ApiProperty()
  warningsTruncated!: boolean;
}

export class BulkImportJobErrorResponseDto {
  @ApiProperty({ minimum: 2 })
  row!: number;

  @ApiProperty()
  message!: string;
}

export class BulkImportJobResponseDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ enum: ['students', 'staff'] })
  entityType!: 'students' | 'staff';

  @ApiProperty({ type: String, nullable: true })
  fileName!: string | null;

  @ApiProperty({
    enum: [
      'pending',
      'processing',
      'cancel_requested',
      'cancelled',
      'completed',
      'completed_with_errors',
      'failed',
      'reconciliation_required',
    ],
  })
  status!: string;

  @ApiProperty({ minimum: 1, maximum: 500 })
  totalRows!: number;

  @ApiProperty({ minimum: 0, maximum: 500 })
  processedRows!: number;

  @ApiProperty({ minimum: 0, maximum: 500 })
  createdRows!: number;

  @ApiProperty({ minimum: 0, maximum: 500 })
  failedRows!: number;

  @ApiProperty({ type: [BulkImportJobErrorResponseDto] })
  errors!: BulkImportJobErrorResponseDto[];

  @ApiProperty({ minimum: 0 })
  errorsTotal!: number;

  @ApiProperty()
  errorsTruncated!: boolean;

  @ApiProperty()
  canCancel!: boolean;

  @ApiProperty()
  canRetry!: boolean;

  @ApiProperty({ format: 'date-time' })
  createdAt!: string;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  completedAt!: string | null;
}

export class BulkImportErrorsMetaDto {
  @ApiProperty({ minimum: 0 })
  total!: number;

  @ApiProperty({ minimum: 1 })
  page!: number;

  @ApiProperty({ minimum: 1, maximum: 100 })
  limit!: number;

  @ApiProperty()
  hasMore!: boolean;
}

export class BulkImportErrorsResponseDto {
  @ApiProperty({ type: [BulkImportJobErrorResponseDto] })
  data!: BulkImportJobErrorResponseDto[];

  @ApiProperty({ type: BulkImportErrorsMetaDto })
  meta!: BulkImportErrorsMetaDto;
}
