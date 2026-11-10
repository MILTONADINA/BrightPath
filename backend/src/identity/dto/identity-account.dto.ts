import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsIn,
  IsISO8601,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
} from 'class-validator';
import {
  ACCOUNT_STATUSES,
  type AccountStatus,
} from '../identity-account-status.rules';

/**
 * Feature 21 account-level request contracts (US-21.1, US-21.4, US-21.5,
 * US-21.6, US-21.7). Actor, tenant and school are never read from these.
 */

const OPAQUE_REF = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/;
const REASON_CODE = /^[a-z][a-z0-9_]{0,63}$/;

export class IdentityAccountStatusTransitionDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ enum: ACCOUNT_STATUSES })
  @IsIn(ACCOUNT_STATUSES)
  to_status!: AccountStatus;

  @ApiProperty({
    description: 'Closed reason code (no free text)',
    maxLength: 64,
  })
  @IsString()
  @MaxLength(64)
  @Matches(REASON_CODE)
  reason_code!: string;
}

export const CONTACT_CHANNELS = ['email', 'phone'] as const;

export class IdentityContactChangeDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ enum: CONTACT_CHANNELS })
  @IsIn(CONTACT_CHANNELS)
  channel!: (typeof CONTACT_CHANNELS)[number];
}

export class IdentityContextSelectDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  intent_id!: string;

  @ApiPropertyOptional({
    description:
      'Leaf school to select; omitted selects the tenant-wide context',
    format: 'uuid',
  })
  @IsOptional()
  @IsUUID()
  organization_id?: string;
}

export class IdentityPrincipalBindingDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({
    description: 'Opaque ceremony reference (invitation or linking proof)',
  })
  @IsString()
  @MaxLength(128)
  @Matches(OPAQUE_REF)
  ceremony_ref!: string;
}

export class IdentityAuthorityTransitionDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ description: 'Instant the adult authority model applies' })
  @IsISO8601({ strict: true })
  effective_at!: string;

  @ApiProperty({ description: 'Opaque jurisdiction rule reference' })
  @IsString()
  @MaxLength(128)
  @Matches(OPAQUE_REF)
  jurisdiction_ref!: string;
}

export class IdentityContextDto {
  @ApiProperty({ format: 'uuid' })
  tenant_id!: string;

  @ApiProperty({ format: 'uuid', nullable: true, type: String })
  organization_id!: string | null;
}

export class IdentityContextListDto {
  @ApiProperty({ type: [IdentityContextDto] })
  items!: IdentityContextDto[];

  @ApiProperty({
    description: 'Always true: the live membership set is bounded',
  })
  complete!: boolean;
}
