import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsDateString,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  registerDecorator,
  type ValidationOptions,
} from 'class-validator';
import {
  ALUMNI_ACHIEVEMENT_MAX_CHARS,
  ALUMNI_ACHIEVEMENT_MAX_ENTRIES,
  ALUMNI_AUDIENCES,
  ALUMNI_BIO_MAX_CHARS,
  ALUMNI_CONTACT_KINDS,
  ALUMNI_DIRECTORY_STATES,
  ALUMNI_DISCLOSABLE_FIELDS,
  ALUMNI_GRANT_PURPOSES,
  ALUMNI_LINK_DESTINATIONS,
  ALUMNI_PURPOSES,
  freeTextRefusal,
} from '../../common/graph-alumni-profile-consent-policy-helper';

/**
 * BPB-ALUMNI-PROFILE-CONSENT request contracts (feature 50). Every mutation
 * carries `intent_id` (replay) and `expected_version` (compare-and-set). No
 * DTO accepts a Boolean consent, a membership flag or an award label.
 */

/** FR-013: refuses markup, active schemes and bidi/control characters. */
export function IsInertAlumniText(options?: ValidationOptions) {
  return (object: object, propertyName: string) =>
    registerDecorator({
      name: 'isInertAlumniText',
      target: object.constructor,
      propertyName,
      options: {
        message: `${propertyName} must be plain text without markup or control characters`,
        ...options,
      },
      validator: {
        validate: (value: unknown) => {
          const values = Array.isArray(value) ? value : [value];
          return values.every(
            (v) => typeof v === 'string' && freeTextRefusal(v) === null,
          );
        },
      },
    });
}

export class AlumniProfileConsentWriteBase {
  // 100, not 128: a publication derives `<intent>:grant` / `<intent>:revoke`.
  @ApiProperty({
    description: 'Client intent identifier for replay',
    maxLength: 100,
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  intent_id!: string;

  @ApiProperty({
    description: 'Version the client last read (0 when none exists)',
    minimum: 0,
  })
  @IsInt()
  @Min(0)
  @Max(1_000_000)
  expected_version!: number;
}

export class AlumniProfileConsentPurposeParamDto {
  @ApiProperty({ enum: ALUMNI_PURPOSES })
  @IsIn(ALUMNI_PURPOSES)
  purpose!: (typeof ALUMNI_PURPOSES)[number];
}

export class AlumniProfileConsentFieldParamDto {
  @ApiProperty({ enum: ALUMNI_DISCLOSABLE_FIELDS })
  @IsIn(ALUMNI_DISCLOSABLE_FIELDS)
  field!: (typeof ALUMNI_DISCLOSABLE_FIELDS)[number];
}

export class AlumniProfileConsentContactKindParamDto {
  @ApiProperty({ enum: ALUMNI_CONTACT_KINDS })
  @IsIn(ALUMNI_CONTACT_KINDS)
  kind!: (typeof ALUMNI_CONTACT_KINDS)[number];
}

export class AlumniProfileConsentGrantDto extends AlumniProfileConsentWriteBase {
  @ApiProperty({ enum: ALUMNI_AUDIENCES })
  @IsIn(ALUMNI_AUDIENCES)
  audience!: (typeof ALUMNI_AUDIENCES)[number];

  @ApiProperty({ format: 'date-time' })
  @IsDateString({ strict: true })
  window_start!: string;

  @ApiProperty({ format: 'date-time' })
  @IsDateString({ strict: true })
  window_end!: string;
}

export class AlumniProfileConsentRevokeDto extends AlumniProfileConsentWriteBase {}

export class AlumniProfileConsentVisibilityDto extends AlumniProfileConsentGrantDto {
  @ApiProperty({ enum: ALUMNI_GRANT_PURPOSES })
  @IsIn(ALUMNI_GRANT_PURPOSES)
  purpose!: (typeof ALUMNI_GRANT_PURPOSES)[number];
}

export class AlumniProfileConsentVisibilityRevokeDto extends AlumniProfileConsentWriteBase {
  @ApiProperty({ enum: ALUMNI_GRANT_PURPOSES })
  @IsIn(ALUMNI_GRANT_PURPOSES)
  purpose!: (typeof ALUMNI_GRANT_PURPOSES)[number];

  @ApiProperty({ enum: ALUMNI_AUDIENCES })
  @IsIn(ALUMNI_AUDIENCES)
  audience!: (typeof ALUMNI_AUDIENCES)[number];
}

export class AlumniProfileConsentPublishDto extends AlumniProfileConsentGrantDto {
  @ApiPropertyOptional({
    description: 'Version of the DIRECTORY grant the client last read',
    minimum: 0,
  })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(1_000_000)
  expected_grant_version?: number;
}

export class AlumniProfileConsentTransitionDto extends AlumniProfileConsentWriteBase {}

export class AlumniProfileConsentContactDto extends AlumniProfileConsentWriteBase {
  @ApiProperty({ description: 'Email address or phone number', maxLength: 255 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  value!: string;

  @ApiProperty({ enum: ALUMNI_GRANT_PURPOSES })
  @IsIn(ALUMNI_GRANT_PURPOSES)
  purpose!: (typeof ALUMNI_GRANT_PURPOSES)[number];
}

export class AlumniProfileConsentBiographyDto extends AlumniProfileConsentWriteBase {
  @ApiProperty({ maxLength: ALUMNI_BIO_MAX_CHARS })
  @IsString()
  @MaxLength(ALUMNI_BIO_MAX_CHARS)
  @IsInertAlumniText()
  text!: string;
}

export class AlumniProfileConsentAchievementsDto extends AlumniProfileConsentWriteBase {
  @ApiProperty({
    type: [String],
    maxItems: ALUMNI_ACHIEVEMENT_MAX_ENTRIES,
    description: `Each entry at most ${ALUMNI_ACHIEVEMENT_MAX_CHARS} characters`,
  })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(ALUMNI_ACHIEVEMENT_MAX_ENTRIES)
  @IsString({ each: true })
  @MaxLength(ALUMNI_ACHIEVEMENT_MAX_CHARS, { each: true })
  @IsInertAlumniText()
  entries!: string[];
}

export class AlumniProfileConsentExternalLinkDto extends AlumniProfileConsentWriteBase {
  @ApiProperty({ enum: Object.keys(ALUMNI_LINK_DESTINATIONS) })
  @IsIn(Object.keys(ALUMNI_LINK_DESTINATIONS))
  destination_class!: string;

  @ApiProperty({
    maxLength: 2048,
    description: 'https URL on an approved host',
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(2048)
  url!: string;
}

export class AlumniProfileConsentAwardLinkDto {
  @ApiProperty({
    description: 'Client intent identifier for replay',
    maxLength: 128,
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(128)
  intent_id!: string;

  @ApiProperty({ description: 'Immutable award reference', maxLength: 255 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  award_ref!: string;

  @ApiProperty({ description: 'Exact immutable award version', minimum: 1 })
  @IsInt()
  @Min(1)
  @Max(1_000_000)
  award_version!: number;

  @ApiPropertyOptional({ maxLength: 255 })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  programme_enrolment_ref?: string;
}

// ============ RESPONSES (Swagger 2xx contracts; no value is ever echoed) ====

const GRANT_STATES = ['NONE', 'GRANTED', 'WITHDRAWN', 'EXPIRED'] as const;
const DIRECTORY_READ_STATES = ['PRIVATE', ...ALUMNI_DIRECTORY_STATES] as const;

/** Staff directory transitions a capability holder may request (FR-011). */
export const ALUMNI_STAFF_DIRECTORY_TRANSITIONS = {
  eligible: 'ELIGIBLE',
  suspend: 'SUSPENDED',
  correct: 'CORRECTED',
} as const;

export class AlumniProfileConsentStaffTransitionParamDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  id!: string;

  @ApiProperty({ enum: Object.keys(ALUMNI_STAFF_DIRECTORY_TRANSITIONS) })
  @IsIn(Object.keys(ALUMNI_STAFF_DIRECTORY_TRANSITIONS))
  transition!: keyof typeof ALUMNI_STAFF_DIRECTORY_TRANSITIONS;
}

export class AlumniProfileConsentGrantViewDto {
  @ApiProperty({ enum: GRANT_STATES })
  state!: (typeof GRANT_STATES)[number];

  @ApiProperty({ description: 'Latest version (0 when none exists)' })
  version!: number;

  @ApiProperty({ enum: ALUMNI_AUDIENCES, nullable: true, type: String })
  audience!: string | null;

  @ApiProperty({ format: 'date-time', nullable: true, type: String })
  window_end!: string | null;
}

export class AlumniProfileConsentPurposeGrantResponseDto extends AlumniProfileConsentGrantViewDto {
  @ApiProperty({ enum: ALUMNI_GRANT_PURPOSES })
  purpose!: string;
}

export class AlumniProfileConsentFieldGrantResponseDto extends AlumniProfileConsentGrantViewDto {
  @ApiProperty({ enum: ALUMNI_DISCLOSABLE_FIELDS })
  field!: string;

  @ApiProperty({ enum: ALUMNI_GRANT_PURPOSES })
  purpose!: string;
}

export class AlumniProfileConsentDirectoryStatusDto {
  @ApiProperty({ enum: DIRECTORY_READ_STATES })
  state!: string;

  @ApiProperty()
  version!: number;

  @ApiProperty({ description: 'Published under a still-effective grant' })
  discoverable!: boolean;
}

export class AlumniProfileConsentDirectoryTransitionResponseDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'uuid' })
  alumni_id!: string;

  @ApiProperty()
  version!: number;

  @ApiProperty({ enum: ALUMNI_DIRECTORY_STATES })
  state!: string;

  @ApiProperty({ nullable: true, type: Number })
  grant_version!: number | null;

  @ApiProperty({ enum: ['SUBJECT', 'STAFF'] })
  actor_kind!: string;

  @ApiProperty({ format: 'uuid', nullable: true, type: String })
  actor_id!: string | null;

  @ApiProperty()
  authority!: string;

  @ApiProperty({ format: 'date-time' })
  effective_at!: Date;
}

export class AlumniProfileConsentContactStateDto {
  @ApiProperty({ enum: ALUMNI_CONTACT_KINDS })
  kind!: string;

  @ApiProperty()
  version!: number;

  @ApiProperty({ enum: ALUMNI_GRANT_PURPOSES })
  purpose!: string;

  @ApiProperty()
  verified!: boolean;
}

export class AlumniProfileConsentFieldVersionDto {
  @ApiProperty({ enum: ['BIO', 'ACHIEVEMENTS'] })
  field!: string;

  @ApiProperty()
  version!: number;
}

export class AlumniProfileConsentExternalLinkVersionDto {
  @ApiProperty({ enum: Object.keys(ALUMNI_LINK_DESTINATIONS) })
  destination_class!: string;

  @ApiProperty()
  version!: number;
}

export class AlumniProfileConsentAwardLabelDto {
  @ApiProperty()
  award_ref!: string;

  @ApiProperty({ description: 'Label from the academic authority' })
  label!: string;

  @ApiProperty()
  issued_period!: string;
}

export class AlumniProfileConsentAwardProjectionDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  award_ref!: string;

  @ApiProperty()
  award_version!: number;

  @ApiProperty({
    type: AlumniProfileConsentAwardLabelDto,
    nullable: true,
    description: 'Null when the academic authority gives no answer',
  })
  projection!: AlumniProfileConsentAwardLabelDto | null;
}

export class AlumniProfileConsentAwardLinkResponseDto extends AlumniProfileConsentAwardLabelDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  award_version!: number;
}

export class AlumniProfileConsentGrantStatesDto {
  @ApiProperty({ format: 'uuid' })
  alumni_id!: string;

  @ApiProperty({ type: [AlumniProfileConsentPurposeGrantResponseDto] })
  grants!: AlumniProfileConsentPurposeGrantResponseDto[];

  @ApiProperty({ type: AlumniProfileConsentDirectoryStatusDto })
  directory!: AlumniProfileConsentDirectoryStatusDto;
}

export class AlumniProfileConsentOwnProfileDto extends AlumniProfileConsentGrantStatesDto {
  @ApiProperty({ type: [AlumniProfileConsentContactStateDto] })
  contacts!: AlumniProfileConsentContactStateDto[];

  @ApiProperty({ type: [AlumniProfileConsentAwardProjectionDto] })
  awards!: AlumniProfileConsentAwardProjectionDto[];
}

export class AlumniProfileConsentIdentityVersionDto {
  @ApiProperty({ format: 'uuid' })
  alumni_id!: string;

  @ApiProperty()
  version!: number;
}

/**
 * FR-014: separately versioned streams. Each array is bounded and newest
 * first; entries carry actor, authority and version, never a value.
 */
export class AlumniProfileConsentHistoryDto {
  @ApiProperty({ type: AlumniProfileConsentIdentityVersionDto })
  identity!: AlumniProfileConsentIdentityVersionDto;

  @ApiProperty({ type: 'array', items: { type: 'object' } })
  awards!: Record<string, unknown>[];

  @ApiProperty({ type: 'array', items: { type: 'object' } })
  contacts!: Record<string, unknown>[];

  @ApiProperty({ type: 'array', items: { type: 'object' } })
  visibility!: Record<string, unknown>[];

  @ApiProperty({ type: 'array', items: { type: 'object' } })
  purpose_grants!: Record<string, unknown>[];

  @ApiProperty({ type: 'array', items: { type: 'object' } })
  directory!: Record<string, unknown>[];

  @ApiProperty({ type: 'array', items: { type: 'object' } })
  free_text!: Record<string, unknown>[];

  @ApiProperty({ type: 'array', items: { type: 'object' } })
  external_profiles!: Record<string, unknown>[];
}
