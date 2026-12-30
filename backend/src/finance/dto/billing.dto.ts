import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsNotEmpty,
  IsString,
  IsInt,
  IsOptional,
  Min,
  Max,
  MaxLength,
} from 'class-validator';

export class IncrementUsageDto {
  /**
   * SECURITY (R6-05): this field is accepted ONLY so the global
   * `forbidNonWhitelisted` ValidationPipe does not 400 the existing portal
   * client (which sends `tenantId` in the body). It is IGNORED server-side —
   * the controller derives the tenant exclusively from the authenticated JWT.
   * Trusting it allowed a tenant-scoped ADMIN to mass-assign a write into
   * another tenant's usage_counters. Do NOT read this value in any service.
   */
  @ApiPropertyOptional({
    maxLength: 64,
    description:
      'IGNORED. Tenant is always derived from the authenticated JWT (R6-05).',
    deprecated: true,
  })
  @IsOptional()
  @IsString()
  @MaxLength(64)
  tenantId?: string;

  /**
   * Accepted-but-ignored client correlation id (portal sends it). Whitelisted
   * to keep `forbidNonWhitelisted` from rejecting the legitimate request.
   */
  @ApiPropertyOptional({
    description: 'Client correlation id (optional).',
    maxLength: 255,
  })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  requestId?: string;

  @ApiProperty({
    maxLength: 100,
    description: 'Feature key to increment',
    example: 'bulk_import',
  })
  @IsNotEmpty()
  @IsString()
  @MaxLength(100)
  featureKey!: string;

  @ApiProperty({
    description: 'Amount to increment by',
    example: 1,
    minimum: 1,
    maximum: 100000,
  })
  @IsNotEmpty()
  @IsInt()
  @Min(1)
  @Max(100000)
  increment!: number;
}

export class CheckRateLimitDto {
  @ApiProperty({
    description: 'Operation to check',
    example: 'bulk_import',
    maxLength: 100,
  })
  @IsNotEmpty()
  @IsString()
  @MaxLength(100)
  operation!: string;

  @ApiProperty({
    description: 'Number of operations to check against limit',
    example: 1,
    minimum: 1,
  })
  @IsNotEmpty()
  @IsInt()
  @Min(1)
  @Max(100000)
  count!: number;
}

export class RecordUsageDto {
  @ApiProperty({
    description: 'Operation to record',
    example: 'export',
    maxLength: 100,
  })
  @IsNotEmpty()
  @IsString()
  @MaxLength(100)
  operation!: string;

  @ApiProperty({
    description: 'Number of operations to record',
    example: 1,
    minimum: 1,
  })
  @IsNotEmpty()
  @IsInt()
  @Min(1)
  @Max(100000)
  count!: number;
}
