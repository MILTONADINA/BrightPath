import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsIn,
  IsInt,
  IsISO8601,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  Validate,
  ValidatorConstraint,
  isEmail,
  type ValidationArguments,
  type ValidatorConstraintInterface,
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

/** E.164 phone number. */
const E164 = /^\+[1-9][0-9]{6,14}$/;
const CONTACT_CODE = /^[0-9]{6}$/;

/** The contact must match its channel: an email for email, E.164 for phone. */
@ValidatorConstraint({ name: 'contactMatchesChannel', async: false })
export class ContactMatchesChannel implements ValidatorConstraintInterface {
  validate(value: unknown, args: ValidationArguments): boolean {
    if (typeof value !== 'string') return false;
    const channel = (args.object as { channel?: unknown }).channel;
    if (channel === 'email') return isEmail(value.trim());
    if (channel === 'phone') return E164.test(value.trim());
    return false;
  }

  defaultMessage(): string {
    return 'new_contact must match the channel';
  }
}
export const CONTACT_CHANGE_VIEW_STATES = [
  'open',
  'old_proven',
  'new_proven',
  'completed',
  'disputed',
  'cancelled',
  'expired',
] as const;
export const OLD_PROOF_METHODS = ['code', 'operator_assisted'] as const;

/**
 * US-21.4 / FR-027 start. The principal is the verified session subject; the
 * new contact is used only to send its code and is stored only as a digest.
 */
export class IdentityContactChangeStartDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ enum: CONTACT_CHANNELS })
  @IsIn(CONTACT_CHANNELS)
  channel!: (typeof CONTACT_CHANNELS)[number];

  @ApiProperty({
    description: 'New email (channel email) or E.164 number (channel phone)',
    maxLength: 254,
  })
  @IsString()
  @MaxLength(254)
  @Validate(ContactMatchesChannel)
  new_contact!: string;

  @ApiPropertyOptional({
    description:
      'The old channel is lost: prove it by operator-assisted evidence instead of a code',
    default: false,
  })
  @IsOptional()
  @IsBoolean()
  old_channel_lost?: boolean;
}

export class IdentityContactChangeProveOldDto {
  @ApiProperty({
    description: 'Six-digit single-use code',
    pattern: '^[0-9]{6}$',
  })
  @IsString()
  @Matches(CONTACT_CODE)
  code!: string;
}

export class IdentityContactChangeProveNewDto {
  @ApiProperty({
    description: 'Six-digit single-use code',
    pattern: '^[0-9]{6}$',
  })
  @IsString()
  @Matches(CONTACT_CODE)
  code!: string;

  @ApiProperty({
    description: 'The same new contact given at start (matched by digest)',
    maxLength: 254,
  })
  @IsString()
  @MaxLength(254)
  new_contact!: string;
}

export class IdentityContactChangeOperatorEvidenceDto {
  @ApiProperty({
    description:
      'Opaque reference of the call-back to the number in the signed agreement (LB-06-F08)',
  })
  @IsString()
  @MaxLength(128)
  @Matches(OPAQUE_REF)
  callback_ref!: string;
}

export class IdentityContactChangeViewDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ enum: CONTACT_CHANGE_VIEW_STATES })
  state!: (typeof CONTACT_CHANGE_VIEW_STATES)[number];

  @ApiProperty({ enum: CONTACT_CHANNELS })
  channel!: (typeof CONTACT_CHANNELS)[number];

  @ApiProperty({ enum: OLD_PROOF_METHODS })
  old_proof_method!: (typeof OLD_PROOF_METHODS)[number];

  @ApiProperty({
    description:
      'Operator evidence recorded; a second administrator must confirm',
  })
  awaiting_second_administrator!: boolean;

  @ApiProperty({ format: 'date-time' })
  expires_at!: string;

  @ApiProperty()
  version!: number;
}

export class IdentityContactChangeCurrentDto {
  @ApiProperty({
    type: IdentityContactChangeViewDto,
    nullable: true,
    description: "The caller's one open change, or null",
  })
  item!: IdentityContactChangeViewDto | null;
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

/** GET identity/contexts paging: at most 100 contexts per page. */
export class IdentityContextListQueryDto {
  @ApiPropertyOptional({ default: 100, minimum: 1, maximum: 100 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  @ApiPropertyOptional({
    format: 'uuid',
    description:
      'next_cursor of the previous page: the school id of its last context',
  })
  @IsOptional()
  @IsUUID()
  cursor?: string;
}

export class IdentityContextListDto {
  @ApiProperty({ type: [IdentityContextDto] })
  items!: IdentityContextDto[];

  @ApiProperty({
    description:
      'False when more contexts exist than this page returned (at most 100 per page): pass next_cursor to read the rest',
  })
  complete!: boolean;

  @ApiProperty({
    format: 'uuid',
    nullable: true,
    type: String,
    description: 'Pass as `cursor` for the next page; null on the last page',
  })
  next_cursor!: string | null;
}
