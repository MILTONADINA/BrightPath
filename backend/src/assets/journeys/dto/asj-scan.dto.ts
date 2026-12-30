import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsDateString,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Matches,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';
import { QUANTITY_PATTERN } from './asj-common.dto';

/** FR-013: one typed offline scan intent. No credential or scope field exists. */
export class AssetJourneyScanItemDto {
  @ApiProperty({ example: 1 })
  @IsInt()
  @Min(1)
  @Max(1000)
  schemaVersion!: number;

  @ApiProperty({ format: 'uuid', description: 'Capturing principal' })
  @IsUUID()
  principalId!: string;

  @ApiProperty({ maxLength: 100 })
  @IsString()
  @Length(1, 100)
  deviceId!: string;

  @ApiProperty({ maximum: Number.MAX_SAFE_INTEGER, minimum: 0 })
  @IsInt()
  @Min(0)
  @Max(Number.MAX_SAFE_INTEGER)
  deviceSequence!: number;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  assetId?: string;

  @ApiProperty({
    maxLength: 255,
    description: 'Barcode or tag: an identity hint only',
  })
  @IsString()
  @Length(1, 255)
  identityHint!: string;

  @ApiProperty({
    maximum: 2147483647,
    minimum: 1,
    description: 'Custody version seen at capture',
  })
  @IsInt()
  @Min(1)
  @Max(2147483647)
  baseVersion!: number;

  @ApiProperty({ example: '1' })
  @Matches(QUANTITY_PATTERN)
  quantity!: string;

  @ApiProperty({ maxLength: 20 })
  @IsString()
  @Length(1, 20)
  unit!: string;

  @ApiProperty({ format: 'date-time' })
  @IsDateString()
  capturedAt!: string;
}

/**
 * FR-013: bounded batch (at most 100 items, 20 KB). The bound is enforced by
 * the service so an oversize batch answers 413 with no partial effect.
 */
export class AssetJourneyScanBatchDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  organizationId!: string;

  @ApiProperty({ type: [AssetJourneyScanItemDto], maxItems: 100 })
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => AssetJourneyScanItemDto)
  @ArrayMaxSize(100)
  items!: AssetJourneyScanItemDto[];
}
