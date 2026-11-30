import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  Equals,
  IsBoolean,
  IsIn,
  IsString,
  IsEmail,
  IsUUID,
  Length,
  Matches,
  MaxLength,
} from 'class-validator';
import {
  PROVISIONING_STATES,
  PROVISIONING_TOPOLOGIES,
} from '../../common/graph-domain-persistence-policy-helper';

/**
 * ProvisionTenantDto (feature 14 API Requirements, amended by the CTO decision
 * of 2026-11-28 under OWNER-INVITE-001). The caller cannot set a role, an
 * owner principal or a subject: the bootstrap owner is named only by the
 * contact address the pending invitation is sent to, and the owner's provider
 * subject is bound when that invitation is accepted. The global
 * ValidationPipe (whitelist + forbidNonWhitelisted) refuses any extra key, so
 * privilege injection fails before the handler runs.
 */
export class DomainPersistenceProvisionTenantDto {
  @ApiProperty({
    description:
      'Work email of the bootstrap owner; receives the single-use invitation. Never a subject id.',
    maxLength: 254,
    example: 'principal@school.example',
  })
  @IsEmail()
  @MaxLength(254)
  owner_contact_email!: string;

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
  @IsIn(PROVISIONING_TOPOLOGIES)
  topology!: (typeof PROVISIONING_TOPOLOGIES)[number];

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  intent_id!: string;
}

/** The owner states a provisioning view may show (no secret, no subject). */
export const BOOTSTRAP_OWNER_STATES = [
  'INVITED_NOT_ACCEPTED',
  'ACCEPTED',
  'INVITATION_UNUSABLE',
] as const;

export class DomainPersistenceProvisionResultView {
  @ApiPropertyOptional({ type: String, format: 'uuid', nullable: true })
  tenant_id!: string | null;

  @ApiProperty({ type: [String] })
  organization_ids!: string[];

  @ApiProperty({ enum: PROVISIONING_STATES })
  state!: string;

  @ApiPropertyOptional({ type: String, nullable: true })
  recovery_hint!: string | null;

  @ApiPropertyOptional({
    enum: BOOTSTRAP_OWNER_STATES,
    nullable: true,
    description:
      'Bootstrap owner: INVITED_NOT_ACCEPTED until the invitation is accepted; no principal exists before ACCEPTED',
  })
  owner_state!: (typeof BOOTSTRAP_OWNER_STATES)[number] | null;

  @ApiPropertyOptional({ type: String, format: 'date-time', nullable: true })
  owner_invitation_expires_at!: string | null;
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
