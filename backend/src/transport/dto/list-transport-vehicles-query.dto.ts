import { publishEnforcedBounds } from './transport-published-bounds';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  IsBoolean,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export class ListTransportVehiclesQueryDto {
  @ApiPropertyOptional({
    type: Number,
    minimum: 1,
    maximum: 100000,
    default: 1,
  })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100000)
  page = 1;

  @ApiPropertyOptional({ type: Number, minimum: 1, maximum: 100, default: 100 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit = 100;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(50)
  status?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(100)
  search?: string;

  @ApiPropertyOptional({
    type: Boolean,
    description: 'Only vehicles whose next service date has arrived or passed',
  })
  @IsOptional()
  @Transform(({ value }): unknown => {
    const input: unknown = value;
    return input === 'true' ? true : input === 'false' ? false : input;
  })
  @IsBoolean()
  serviceDue?: boolean;
}

publishEnforcedBounds(ListTransportVehiclesQueryDto);
