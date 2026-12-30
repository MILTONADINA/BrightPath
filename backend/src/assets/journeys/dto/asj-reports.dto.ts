import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsDateString,
  IsInt,
  IsISO4217CurrencyCode,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Max,
  Min,
} from 'class-validator';
import {
  AssetJourneyIntentDto,
  AssetJourneyPageQueryDto,
} from './asj-common.dto';
import {
  ASSET_REPORT_FIELD_ALLOWLIST,
  ASSET_REPORT_MAX_FIELDS,
  parseReportFields,
} from '../asj-reports-identity.helper';

/** FR-010: report filters; every list is keyset-paged at most 100. */
export class AssetJourneyReportQueryDto extends AssetJourneyPageQueryDto {
  @ApiPropertyOptional({
    format: 'date-time',
    description: 'As-of instant (default now)',
  })
  @IsOptional()
  @IsDateString()
  asOf?: string;

  @ApiPropertyOptional({ example: 'KES' })
  @IsOptional()
  @IsISO4217CurrencyCode()
  currency?: string;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  categoryId?: string;

  @ApiPropertyOptional({
    type: [String],
    enum: ASSET_REPORT_FIELD_ALLOWLIST,
    isArray: true,
    maxItems: ASSET_REPORT_MAX_FIELDS,
    description:
      'Extra columns (closed allowlist, comma-separated or repeated). Identity columns need ' +
      'asset.report.identity.view; without it the request is denied (403 ASSET.REPORT.IDENTITY_FIELD_DENIED).',
  })
  @IsOptional()
  @Transform(({ value }) => parseReportFields(value))
  @IsArray()
  @ArrayMaxSize(ASSET_REPORT_MAX_FIELDS)
  @IsIn(ASSET_REPORT_FIELD_ALLOWLIST, { each: true })
  fields?: string[];
}

/** FR-011: the operating inputs an asset class needs before activation. */
export class AssetJourneyClassActivationDto extends AssetJourneyIntentDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  assetCategoryId!: string;

  @ApiProperty({ maxLength: 200 })
  @IsString()
  @Length(1, 200)
  deviceNetwork!: string;

  @ApiProperty({ minimum: 0, maximum: 3650 })
  @IsInt()
  @Min(0)
  @Max(3650)
  partLeadTimeDays!: number;

  @ApiProperty({ minimum: 0, maximum: 3650 })
  @IsInt()
  @Min(0)
  @Max(3650)
  maintenanceLeadTimeDays!: number;

  @ApiProperty({ maxLength: 200 })
  @IsString()
  @Length(1, 200)
  powerEnvironment!: string;

  @ApiProperty()
  @IsBoolean()
  scannerAvailable!: boolean;

  @ApiProperty({ maxLength: 20 })
  @IsString()
  @Length(1, 20)
  localUnit!: string;

  @ApiProperty({ example: 'KES' })
  @IsISO4217CurrencyCode()
  localCurrency!: string;

  @ApiProperty({ maxLength: 200 })
  @IsString()
  @Length(1, 200)
  procurementAccountingRef!: string;

  @ApiProperty({ maxLength: 200 })
  @IsString()
  @Length(1, 200)
  specialistSafetyRef!: string;
}
