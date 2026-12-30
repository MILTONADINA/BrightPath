import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsISO8601,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

/** PROVISIONAL (feature 57): the closed report kinds that may be retained. */
export const RETAINED_REPORT_KINDS = ['finance.export'] as const;
export const RETAINED_REPORT_MAX_TTL_HOURS = 72;

export class SyncRetainedReportCreateDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  organizationId!: string;

  @ApiProperty({ enum: RETAINED_REPORT_KINDS })
  @IsIn(RETAINED_REPORT_KINDS)
  reportKind!: string;

  @ApiProperty({ maxLength: 200 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  asOfIdentity!: string;

  @ApiProperty({ format: 'date-time' })
  @IsISO8601({ strict: true })
  asOfObservedAt!: string;

  @ApiProperty({ minimum: 1, maximum: RETAINED_REPORT_MAX_TTL_HOURS })
  @IsInt()
  @Min(1)
  @Max(RETAINED_REPORT_MAX_TTL_HOURS)
  ttlHours!: number;
}

export class SyncRetainedReportListQueryDto {
  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  cursor?: string;

  @ApiPropertyOptional({ minimum: 1, maximum: 100 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;
}
