import { ApiPropertyOptional, ApiProperty } from '@nestjs/swagger';
import {
  IsString,
  IsOptional,
  IsInt,
  Min,
  Max,
  IsIn,
  IsArray,
  MaxLength,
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

/** Body for creating a tenant API key. */
export class CreateApiKeyDto {
  @ApiProperty({ description: 'Human-readable name for the key' })
  @IsString()
  @MaxLength(255)
  name!: string;

  @ApiProperty({ description: 'Permission scopes', type: [String] })
  @IsArray()
  @IsString({ each: true })
  permissions!: string[];

  @ApiPropertyOptional({ description: 'Requests-per-hour rate limit' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  rate_limit?: number;

  @ApiPropertyOptional({ description: 'ISO expiry timestamp' })
  @IsOptional()
  @IsString()
  expires_at?: string;
}
