import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsString,
  IsOptional,
  IsInt,
  Min,
  Max,
  IsIn,
  MaxLength,
  IsUUID,
} from 'class-validator';
import { Type } from 'class-transformer';

/** Query params for the visitor-log list endpoint. */
export class ListVisitorsDto {
  @ApiPropertyOptional({ description: 'Free-text search on visitor name' })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  search?: string;

  @ApiPropertyOptional({ description: 'Max rows (1–100)', default: 50 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;
}

/** Query params for the gate-pass list endpoint. */
export class ListGatePassesDto {
  @ApiPropertyOptional({
    description: 'Filter by status',
    enum: ['pending', 'approved', 'rejected', 'used'],
  })
  @IsOptional()
  @IsString()
  @IsIn(['pending', 'approved', 'rejected', 'used'])
  status?: string;
}

/** Query params for the incidents list endpoint. */
export class ListIncidentsDto {
  @ApiPropertyOptional({ description: 'Max rows (1–100)', default: 30 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;
}

/** Stable keyset page for a complete tenant API-key inventory. */
export class ListApiKeysDto {
  @ApiPropertyOptional({ description: 'Last API-key UUID from the prior page' })
  @IsOptional()
  @IsUUID()
  cursor?: string;

  @ApiPropertyOptional({ description: 'Page size (1–100)', default: 50 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;
}
