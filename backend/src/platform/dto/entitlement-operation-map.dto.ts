import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { PriceListApproveDto } from '../../platform-pricing/dto/price-list.dto';

export class OperationMapEntryDto {
  @ApiProperty()
  @Matches(/^[a-z0-9][a-z0-9._-]{0,99}$/)
  entitlement_key!: string;

  @ApiProperty()
  @IsString()
  @MaxLength(128)
  operation_id!: string;
}

export class OperationMapDraftDto extends PriceListApproveDto {
  @ApiProperty()
  @Matches(/\S/)
  @MaxLength(200)
  reason!: string;

  @ApiProperty({ type: [OperationMapEntryDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(1000)
  @ValidateNested({ each: true })
  @Type(() => OperationMapEntryDto)
  entries!: OperationMapEntryDto[];
}

export class OperationMapQueryDto {
  @ApiPropertyOptional({ minimum: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(2147483647)
  cursor?: number;

  @ApiPropertyOptional({ minimum: 1, maximum: 100 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;
}

export class OperationMapChoiceQueryDto {
  @ApiProperty({ enum: ['feature', 'operation'] })
  @IsIn(['feature', 'operation'])
  kind!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(128)
  cursor?: string;

  @ApiPropertyOptional({ minimum: 1, maximum: 100 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;
}

export class OperationMapSummaryDto {
  @ApiProperty() map_version!: number;
  @ApiProperty({ enum: ['draft', 'approved', 'retired'] }) state!: string;
  @ApiProperty() reason!: string;
  @ApiProperty() entry_count!: number;
  @ApiProperty({ type: String, nullable: true }) drafted_by!: string | null;
  @ApiProperty({ format: 'date-time' }) drafted_at!: string;
  @ApiProperty({ type: String, nullable: true }) approved_by!: string | null;
  @ApiProperty({ type: String, nullable: true }) approved_at!: string | null;
}

export class OperationMapDetailDto extends OperationMapSummaryDto {
  @ApiProperty({ type: [OperationMapEntryDto] })
  entries!: OperationMapEntryDto[];
}

export class OperationMapPageDto {
  @ApiProperty({ format: 'uuid' }) operator_id!: string;
  @ApiProperty({ type: [OperationMapSummaryDto] })
  items!: OperationMapSummaryDto[];
  @ApiProperty({ type: Number, nullable: true }) next_cursor!: number | null;
  @ApiProperty({ enum: ['LIVE_KEYSET'] }) pagination!: 'LIVE_KEYSET';
}
