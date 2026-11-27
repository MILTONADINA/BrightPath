import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  Equals,
  IsBoolean,
  IsIn,
  IsString,
  IsUUID,
  Length,
  Matches,
} from 'class-validator';
import {
  PROVISIONING_STATES,
  PROVISIONING_TOPOLOGIES,
} from '../../common/graph-domain-persistence-policy-helper';

/**
 * ProvisionTenantDto (feature 14 API Requirements). The caller cannot set a
 * role, an owner or a subject: the subject comes only from the verified proof,
 * and the global ValidationPipe (whitelist + forbidNonWhitelisted) refuses any
 * extra key, so privilege injection fails before the handler runs.
 */
export class DomainPersistenceProvisionTenantDto {
  @ApiProperty({
    description:
      'Opaque proof of the verified provider subject (BFF-issued); never a raw subject id',
    maxLength: 4096,
  })
  @IsString()
  @Length(16, 4096)
  provider_subject_proof!: string;

  @ApiProperty({
    description: 'ISO 3166-1 alpha-2 country code',
    example: 'KE',
  })
  @Matches(/^[A-Z]{2}$/)
  country_code!: string;

  @ApiProperty({ description: 'Institution type', maxLength: 50 })
  @Matches(/^[a-z][a-z0-9_]{1,49}$/)
  institution_type!: string;

  @ApiProperty({
    description:
      'Institution display name (tenant and school name). Not in the spec DTO; required because tenants.name is NOT NULL (open question).',
    maxLength: 255,
  })
  @IsString()
  @Length(2, 255)
  institution_name!: string;

  @ApiProperty({
    description: 'Legal acknowledgement; must be true',
    example: true,
  })
  @IsBoolean()
  @Equals(true)
  legal_ack!: boolean;

  @ApiProperty({ enum: PROVISIONING_TOPOLOGIES })
  @IsIn(PROVISIONING_TOPOLOGIES as unknown as string[])
  topology!: (typeof PROVISIONING_TOPOLOGIES)[number];

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  intent_id!: string;
}

export class DomainPersistenceProvisionResultView {
  @ApiPropertyOptional({ type: String, format: 'uuid', nullable: true })
  tenant_id!: string | null;

  @ApiProperty({ type: [String] })
  organization_ids!: string[];

  @ApiProperty({ enum: PROVISIONING_STATES })
  state!: string;

  @ApiPropertyOptional({ type: String, nullable: true })
  recovery_hint!: string | null;
}

export class DomainPersistenceProvisionIntentParamsDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  intentId!: string;
}

export const PROVISION_RECOVERY_HINTS: Record<string, string | null> = {
  PENDING: 'Retry the same intent_id to resume the same provisioning.',
  FAILED: 'Retry the same intent_id; no partial tenant was kept.',
  ABANDONED: 'The intent expired; start a new intent_id.',
  COMMITTED: null,
};
