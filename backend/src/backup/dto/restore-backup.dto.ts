import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsObject,
  IsString,
  IsNumber,
  IsBoolean,
  IsOptional,
  IsDateString,
  MaxLength,
  ValidateNested,
  Min,
  Validate,
  Equals,
  IsNotEmpty,
  IsUUID,
  ValidatorConstraint,
  ValidatorConstraintInterface,
} from 'class-validator';
import { Type } from 'class-transformer';
import { RESTORE_CONFIRMATION_LITERAL } from '../backup-restore-hardening.helper';

/**
 * Structural guard for the heterogeneous `tables` map. Each table is restored
 * by a per-table column allowlist in BackupRestoreService, so we cannot pin a
 * single nested DTO here — but we DO reject anything that isn't a map of
 * table-name -> array-of-plain-objects, so malformed/scalar payloads fail at
 * the DTO boundary rather than deep inside Prisma.
 */
@ValidatorConstraint({ name: 'isTableDataMap', async: false })
export class IsTableDataMapConstraint implements ValidatorConstraintInterface {
  validate(value: unknown): boolean {
    if (value === null || typeof value !== 'object' || Array.isArray(value)) {
      return false;
    }
    for (const rows of Object.values(value as Record<string, unknown>)) {
      if (!Array.isArray(rows)) return false;
      for (const row of rows) {
        if (row === null || typeof row !== 'object' || Array.isArray(row)) {
          return false;
        }
      }
    }
    return true;
  }

  defaultMessage(): string {
    return 'tables must be a map of table name to an array of row objects';
  }
}

class BackupMetadataDto {
  @ApiProperty({ description: 'Backup format version' })
  @IsString()
  @MaxLength(50)
  version!: string;

  @ApiProperty({ description: 'Number of tables included' })
  @IsNumber()
  @Min(0)
  tableCount!: number;

  @ApiProperty({ description: 'Total records across all tables' })
  @IsNumber()
  @Min(0)
  totalRecords!: number;

  // The export unconditionally emits metadata.complete; without this the
  // whitelist pipe 400'd a restore of a freshly-exported backup.
  @ApiPropertyOptional({ description: 'Whether the export captured all rows' })
  @IsOptional()
  @IsBoolean()
  complete?: boolean;
}

export class RestoreBackupDto {
  @ApiProperty({ description: 'Timestamp when the export was created' })
  @IsDateString()
  exportedAt!: string;

  @ApiProperty({ description: 'Tenant ID from the backup' })
  @IsString()
  @IsNotEmpty()
  // 'loose': tenants.id is @db.Uuid, which also holds hand-assigned ids that
  // carry no RFC version or variant (supabase/seed.sql).
  @IsUUID('loose')
  @MaxLength(255)
  tenantId!: string;

  @ApiProperty({ description: 'Table data keyed by table name' })
  @IsObject()
  @Validate(IsTableDataMapConstraint)
  tables!: Record<string, unknown[]>;

  @ApiProperty({ description: 'Backup metadata' })
  @ValidateNested()
  @Type(() => BackupMetadataDto)
  metadata!: BackupMetadataDto;

  /**
   * Feature 81 FR-003 / INV-SEC-013: typed destructive confirmation, the
   * exact literal only (no truthiness or coercion).
   */
  @ApiProperty({
    enum: [RESTORE_CONFIRMATION_LITERAL],
    description: 'Exact literal confirming the destructive restore',
  })
  @IsString()
  @MaxLength(RESTORE_CONFIRMATION_LITERAL.length)
  @Equals(RESTORE_CONFIRMATION_LITERAL)
  confirmation!: typeof RESTORE_CONFIRMATION_LITERAL;
}
