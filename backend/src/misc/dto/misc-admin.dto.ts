import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
  IsDateString,
  IsEmail,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
} from 'class-validator';

// ============ EMAIL WHITELIST ============

export class CreateEmailWhitelistDto {
  @ApiProperty({ description: 'Email address to pre-approve' })
  @IsEmail()
  @MaxLength(320)
  email!: string;

  @ApiPropertyOptional({ description: 'User type (staff, student, ...)' })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  user_type?: string;

  @ApiPropertyOptional({ description: 'First name' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  first_name?: string;

  @ApiPropertyOptional({ description: 'Last name' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  last_name?: string;

  @ApiPropertyOptional({ description: 'Optional expiry timestamp' })
  @IsOptional()
  @IsDateString()
  expires_at?: string | null;
}

// ============ CONTRACT OVERRIDES ============

export class CreateContractOverrideDto {
  @ApiProperty({
    format: 'uuid',
    description: 'Target tenant (cross-tenant admin)',
  })
  @IsUUID()
  tenant_id!: string;

  @ApiProperty({ description: 'Feature / limit key being overridden' })
  @IsString()
  @MaxLength(100)
  feature_key!: string;

  @ApiProperty({ description: 'Whether the override is enabled' })
  @IsBoolean()
  is_enabled!: boolean;

  @ApiPropertyOptional({
    description: 'Numeric override value',
    nullable: true,
  })
  @IsOptional()
  @IsNumber()
  override_value?: number | null;

  @ApiPropertyOptional({
    description: 'Reason for the override',
    nullable: true,
  })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  reason?: string | null;

  @ApiPropertyOptional({ description: 'Expiry date', nullable: true })
  @IsOptional()
  @IsDateString()
  expires_at?: string | null;
}

export class UpdateContractOverrideDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(100)
  feature_key?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  is_enabled?: boolean;

  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @IsNumber()
  override_value?: number | null;

  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  reason?: string | null;

  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @IsDateString()
  expires_at?: string | null;
}

export class ContractOverridesQueryDto {
  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  tenantId?: string;
}
