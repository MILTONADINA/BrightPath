import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsDateString,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateIf,
} from 'class-validator';
import {
  INCIDENT_STATES,
  TRACKED_ITEMS,
  type IncidentState,
  type TrackedItem,
} from '../../common/graph-security-operations-incidents-policy-helper';

/**
 * Feature 81 privacy/security incident register DTOs (US-81.5, US-81.6).
 * The caller never selects tenant or school scope for the incident itself;
 * the only scope a body names is the exact content scope of a grant, which
 * the grant issuer's capability authorizes (FR-013).
 */

export class PrivacyIncidentReportDto {
  @ApiProperty({ format: 'uuid', description: 'Client intent id (idempotency)' })
  @IsUUID('4')
  intent_id!: string;

  @ApiProperty({
    description:
      'Operator summary of the suspected incident. Opaque references only; never paste school content.',
    minLength: 1,
    maxLength: 2000,
  })
  @IsString()
  @MinLength(1)
  @MaxLength(2000)
  summary!: string;
}

export class PrivacyIncidentTransitionDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID('4')
  intent_id!: string;

  @ApiProperty({ enum: INCIDENT_STATES })
  @IsIn(INCIDENT_STATES as unknown as string[])
  to!: IncidentState;

  @ApiProperty({ maximum: 2147483647, minimum: 1, description: 'Version the caller last read' })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(2147483647)
  baseVersion!: number;

  @ApiPropertyOptional({ maxLength: 1000 })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  reason?: string;

  @ApiPropertyOptional({
    maxLength: 200,
    description: 'Digest of the evidence that verified the account, if any',
  })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  evidence_digest?: string;
}

export const PRIVACY_INCIDENT_ITEM_STATUSES = [
  'UNRESOLVED',
  'CHANGED',
  'RESOLVED',
  'LAWFULLY_EXCEPTED',
] as const;

export class PrivacyIncidentItemDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID('4')
  intent_id!: string;

  @ApiProperty({ enum: TRACKED_ITEMS })
  @IsIn(TRACKED_ITEMS as unknown as string[])
  item!: TrackedItem;

  @ApiProperty({ enum: PRIVACY_INCIDENT_ITEM_STATUSES })
  @IsIn(PRIVACY_INCIDENT_ITEM_STATUSES as unknown as string[])
  status!: (typeof PRIVACY_INCIDENT_ITEM_STATUSES)[number];

  @ApiPropertyOptional({
    maxLength: 300,
    description: 'Required reference for LAWFULLY_EXCEPTED',
  })
  @ValidateIf((o: PrivacyIncidentItemDto) => o.status === 'LAWFULLY_EXCEPTED')
  @IsString()
  @MinLength(1)
  @MaxLength(300)
  exception_ref?: string;

  @ApiProperty({ maximum: 2147483647, minimum: 1 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(2147483647)
  baseVersion!: number;
}

export const PRIVACY_INCIDENT_GRANT_PURPOSES = [
  'VIEW_INCIDENT',
  'HANDLE_INCIDENT',
  'READ_SCHOOL_CONTENT',
] as const;

export class PrivacyIncidentGrantDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID('4')
  intent_id!: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  grantee_id!: string;

  @ApiProperty({ enum: PRIVACY_INCIDENT_GRANT_PURPOSES, isArray: true })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(3)
  @ArrayUnique()
  @IsIn(PRIVACY_INCIDENT_GRANT_PURPOSES as unknown as string[], { each: true })
  purposes!: (typeof PRIVACY_INCIDENT_GRANT_PURPOSES)[number][];

  @ApiProperty({ format: 'date-time', description: 'Mandatory expiry (time-bounded grant)' })
  @IsDateString()
  expires_at!: string;

  @ApiProperty({ minLength: 1, maxLength: 1000 })
  @IsString()
  @MinLength(1)
  @MaxLength(1000)
  reason!: string;

  @ApiPropertyOptional({ format: 'uuid', description: 'Exact tenant for READ_SCHOOL_CONTENT' })
  @ValidateIf((o: PrivacyIncidentGrantDto) => o.purposes?.includes('READ_SCHOOL_CONTENT'))
  @IsUUID()
  content_tenant_id?: string;

  @ApiPropertyOptional({ format: 'uuid', description: 'Exact school leaf for READ_SCHOOL_CONTENT' })
  @ValidateIf((o: PrivacyIncidentGrantDto) => o.purposes?.includes('READ_SCHOOL_CONTENT'))
  @IsUUID()
  content_organization_id?: string;
}

export class PrivacyIncidentDecisionDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID('4')
  intent_id!: string;

  @ApiProperty({ maxLength: 300, description: 'Competent authority reference' })
  @IsString()
  @MinLength(1)
  @MaxLength(300)
  authority_ref!: string;

  @ApiProperty({ maxLength: 200 })
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  jurisdiction_profile_version!: string;

  @ApiProperty({ enum: ['NOTIFY', 'NO_NOTIFICATION_REQUIRED'] })
  @IsIn(['NOTIFY', 'NO_NOTIFICATION_REQUIRED'])
  decision!: 'NOTIFY' | 'NO_NOTIFICATION_REQUIRED';

  @ApiProperty({ type: [String], maxItems: 50, description: 'Recipient references from the authority' })
  @IsArray()
  @ArrayMaxSize(50)
  @IsString({ each: true })
  @MaxLength(300, { each: true })
  recipients!: string[];

  @ApiPropertyOptional({ maxLength: 300 })
  @IsOptional()
  @IsString()
  @MaxLength(300)
  content_ref?: string;

  @ApiProperty({ maximum: 2147483647, minimum: 1 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(2147483647)
  baseVersion!: number;
}

export class PrivacyIncidentListQueryDto {
  @ApiPropertyOptional({ format: 'uuid', description: 'Keyset cursor (last id)' })
  @IsOptional()
  @IsUUID()
  cursor?: string;

  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 25 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number = 25;
}
