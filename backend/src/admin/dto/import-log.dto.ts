import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsString, IsOptional, IsInt, Min, MaxLength } from 'class-validator';

/**
 * Body for POST /data/import/log. The portal records the outcome of a bulk
 * import (staff/students) here; the entry is persisted as an audit_logs row so
 * the existing GET /admin/import-history (action contains "import") surfaces it.
 */
export class ImportLogDto {
  @ApiPropertyOptional({ description: 'Always "log_history" from the portal.' })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  action?: string;

  @ApiProperty({ description: 'Kind of import, e.g. "staff" or "students".' })
  @IsString()
  @MaxLength(100)
  import_type!: string;

  @ApiProperty({ description: 'Source file name (or "Manual Import").' })
  @IsString()
  @MaxLength(255)
  file_name!: string;

  @ApiProperty({ description: 'Total records in the import batch.' })
  @IsInt()
  @Min(0)
  records_total!: number;

  @ApiProperty({ description: 'Records imported successfully.' })
  @IsInt()
  @Min(0)
  records_success!: number;

  @ApiProperty({ description: 'Records that failed to import.' })
  @IsInt()
  @Min(0)
  records_failed!: number;
}
