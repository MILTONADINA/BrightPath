import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  Equals,
  IsBoolean,
  IsIn,
  IsInt,
  IsISO8601,
  IsObject,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

/** Feature 78 (BP-AUDIT-EXPORT-001) request contracts. */
export const SECURITY_AUDIT_EXPORT_PURPOSES = [
  'RETENTION',
  'LEGAL_HOLD',
] as const;
export const SECURITY_AUDIT_GRANT_PURPOSES = [
  'INCIDENT_INVESTIGATION',
  'LEGAL_HOLD',
  'RIGHTS_REQUEST',
] as const;

export class SecurityAuditTenantQueryDto {
  @ApiPropertyOptional({
    format: 'uuid',
    description:
      'Target tenant; only a support principal under an exceptional grant supplies it. A tenant principal always acts in its session tenant.',
  })
  @IsOptional()
  @IsUUID('4')
  tenant_id?: string;
}

export class SecurityAuditCreateExportDto extends SecurityAuditTenantQueryDto {
  @ApiProperty({
    format: 'uuid',
    description: 'Durable idempotency key for this export intent',
  })
  @IsUUID('4')
  intent_id!: string;

  @ApiProperty({ enum: SECURITY_AUDIT_EXPORT_PURPOSES })
  @IsIn(SECURITY_AUDIT_EXPORT_PURPOSES)
  purpose!: (typeof SECURITY_AUDIT_EXPORT_PURPOSES)[number];

  @ApiProperty({
    description: 'Case, retention or legal-hold reference',
    maxLength: 200,
  })
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  purpose_reference!: string;

  @ApiPropertyOptional({
    format: 'uuid',
    description:
      'Leaf school (ADR-006). Omit for a tenant-wide export, which needs tenant-wide authority.',
  })
  @IsOptional()
  @IsUUID('4')
  organization_id?: string;

  @ApiProperty({ format: 'date-time' })
  @IsISO8601({ strict: true })
  window_start!: string;

  @ApiProperty({ format: 'date-time' })
  @IsISO8601({ strict: true })
  window_end!: string;

  @ApiProperty({
    description: 'Confirmed recipient of the evidence',
    maxLength: 200,
  })
  @IsString()
  @Matches(/\S/)
  @MaxLength(200)
  recipient!: string;

  @ApiProperty({
    description: 'Confirmed destination of the evidence',
    maxLength: 200,
  })
  @IsString()
  @Matches(/\S/)
  @MaxLength(200)
  destination!: string;

  @ApiProperty({
    description:
      'The caller confirmed the irreversible-disclosure warning. Must be true.',
  })
  @IsBoolean()
  @Equals(true)
  irreversible_disclosure_acknowledged!: boolean;
}

export class SecurityAuditVerifyDto extends SecurityAuditTenantQueryDto {
  @ApiPropertyOptional({
    type: 'object',
    additionalProperties: true,
    description:
      'A downloaded export manifest to verify against the live store',
  })
  @IsOptional()
  @IsObject()
  manifest?: Record<string, unknown>;

  @ApiPropertyOptional({
    maximum: Number.MAX_SAFE_INTEGER,
    minimum: 1,
    description: 'Live range start (when no manifest)',
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(Number.MAX_SAFE_INTEGER)
  from_sequence?: number;

  @ApiPropertyOptional({
    maximum: Number.MAX_SAFE_INTEGER,
    minimum: 1,
    description: 'Live range end (at most 100,000 facts per call)',
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(Number.MAX_SAFE_INTEGER)
  through_sequence?: number;
}

export class SecurityAuditRequestGrantDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID('4')
  intent_id!: string;

  @ApiProperty({
    format: 'uuid',
    description: 'Tenant the exceptional disclosure covers',
  })
  @IsUUID('4')
  tenant_id!: string;

  @ApiProperty({
    format: 'uuid',
    description: 'Support principal who would receive the grant',
  })
  @IsUUID('4')
  grantee_id!: string;

  @ApiProperty({ enum: SECURITY_AUDIT_GRANT_PURPOSES })
  @IsIn(SECURITY_AUDIT_GRANT_PURPOSES)
  purpose!: (typeof SECURITY_AUDIT_GRANT_PURPOSES)[number];

  @ApiProperty({ maxLength: 200 })
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  purpose_reference!: string;

  @ApiProperty({
    minimum: 1,
    maximum: 60,
    description: 'Grant lifetime in minutes (O-05-2)',
  })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(60)
  duration_minutes!: number;
}

export class SecurityAuditApproveGrantDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID('4')
  tenant_id!: string;
}
