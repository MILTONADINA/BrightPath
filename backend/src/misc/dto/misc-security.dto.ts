import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
  IsDateString,
  IsEnum,
  IsObject,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';

const SEVERITIES = ['low', 'medium', 'high', 'critical'] as const;

export class CreateErrorLogDto {
  @ApiProperty({ description: 'Error category/type' })
  @IsString()
  @MaxLength(100)
  error_type!: string;

  @ApiProperty({ enum: SEVERITIES })
  @IsEnum(SEVERITIES)
  severity!: (typeof SEVERITIES)[number];

  @ApiProperty({ description: 'Human-readable error message' })
  @IsString()
  @MaxLength(5000)
  message!: string;

  @ApiPropertyOptional({ description: 'Stack trace' })
  @IsOptional()
  @IsString()
  @MaxLength(10000)
  stack_trace?: string;

  @ApiPropertyOptional({ description: 'Arbitrary context' })
  @IsOptional()
  @IsObject()
  context?: Record<string, unknown>;
}

export class ErrorLogsQueryDto {
  @ApiPropertyOptional({ default: 100 })
  @IsOptional()
  @IsString()
  limit?: string;
}

export class CreateIpWhitelistDto {
  @ApiProperty({ description: 'IP address or CIDR to allowlist' })
  @IsString()
  @MaxLength(64)
  ip_address!: string;

  @ApiPropertyOptional({ description: 'Description' })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  description?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  is_active?: boolean;

  @ApiPropertyOptional({ description: 'Expiry timestamp' })
  @IsOptional()
  @IsDateString()
  expires_at?: string;
}

export class CheckIpWhitelistDto {
  @ApiProperty({ description: 'IP address to check' })
  @IsString()
  @MaxLength(64)
  ip!: string;
}
