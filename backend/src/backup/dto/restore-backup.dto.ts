import { ApiProperty } from '@nestjs/swagger';
import {
  IsObject,
  IsString,
  IsNumber,
  IsDateString,
  MaxLength,
  ValidateNested,
  Min,
} from 'class-validator';
import { Type } from 'class-transformer';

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
}

export class RestoreBackupDto {
  @ApiProperty({ description: 'Timestamp when the export was created' })
  @IsDateString()
  exportedAt!: string;

  @ApiProperty({ description: 'Tenant ID from the backup' })
  @IsString()
  @MaxLength(255)
  tenantId!: string;

  @ApiProperty({ description: 'Table data keyed by table name' })
  @IsObject()
  tables!: Record<string, unknown[]>;

  @ApiProperty({ description: 'Backup metadata' })
  @ValidateNested()
  @Type(() => BackupMetadataDto)
  metadata!: BackupMetadataDto;
}
