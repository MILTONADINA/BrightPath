import { Transform, Type } from 'class-transformer';
import {
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';

export const SECURITY_AUDIT_SEVERITIES = [
  'low',
  'medium',
  'high',
  'critical',
] as const;

export type SecurityAuditSeverity = (typeof SECURITY_AUDIT_SEVERITIES)[number];

export class SecurityAuditLogPageQueryDto {
  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 5 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number = 5;

  @ApiPropertyOptional({ description: 'Opaque cursor from the previous page' })
  @IsOptional()
  @IsString()
  @MaxLength(2048)
  after?: string;

  @ApiPropertyOptional({ type: Boolean })
  @IsOptional()
  @Transform(({ value }): unknown => {
    const input: unknown = value;
    if (input === true || input === 'true') return true;
    if (input === false || input === 'false') return false;
    return input;
  })
  @IsBoolean()
  resolved?: boolean;

  @ApiPropertyOptional({ enum: SECURITY_AUDIT_SEVERITIES })
  @IsOptional()
  @IsIn(SECURITY_AUDIT_SEVERITIES)
  severity?: SecurityAuditSeverity;
}
