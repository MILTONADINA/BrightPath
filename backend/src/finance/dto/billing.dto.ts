import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsNotEmpty,
  IsString,
  IsNumber,
  IsOptional,
  Min,
} from 'class-validator';

export class IncrementUsageDto {
  @ApiPropertyOptional({
    description: 'Tenant UUID (defaults to authenticated user tenant)',
  })
  @IsOptional()
  @IsString()
  tenantId?: string;

  @ApiProperty({
    description: 'Feature key to increment',
    example: 'bulk_import',
  })
  @IsNotEmpty()
  @IsString()
  featureKey!: string;

  @ApiProperty({
    description: 'Amount to increment by',
    example: 1,
    minimum: 1,
  })
  @IsNotEmpty()
  @IsNumber()
  @Min(1)
  increment!: number;
}

export class CheckRateLimitDto {
  @ApiProperty({ description: 'Operation to check', example: 'bulk_import' })
  @IsNotEmpty()
  @IsString()
  operation!: string;

  @ApiProperty({
    description: 'Number of operations to check against limit',
    example: 1,
    minimum: 1,
  })
  @IsNotEmpty()
  @IsNumber()
  @Min(1)
  count!: number;
}

export class RecordUsageDto {
  @ApiProperty({ description: 'Operation to record', example: 'export' })
  @IsNotEmpty()
  @IsString()
  operation!: string;

  @ApiProperty({
    description: 'Number of operations to record',
    example: 1,
    minimum: 1,
  })
  @IsNotEmpty()
  @IsNumber()
  @Min(1)
  count!: number;
}
