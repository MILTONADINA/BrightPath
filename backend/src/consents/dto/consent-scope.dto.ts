import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  ArrayMaxSize,
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Matches,
  Max,
  Min,
} from 'class-validator';
import { CONSENT_SUBJECT_KINDS } from '../consent-age-basis';
import type { ConsentSubjectKind } from '../consent-age-basis';

/** Bounded catalogue-style token: no free text, no payloads. */
const TOKEN = /^[a-z0-9][a-z0-9._:-]*$/;
const AUTHORITIES = ['SUBJECT', 'REPRESENTATIVE'] as const;
const AGE_BASES = ['ADULT', 'MINOR', 'UNKNOWN'] as const;
const DEFECT_CODES = [
  'CONSENT.GRANT.ABSENT',
  'CONSENT.GRANT.WITHDRAWN',
  'CONSENT.PURPOSE.MISMATCH',
  'CONSENT.FIELD.OUT_OF_SCOPE',
  'CONSENT.AUDIENCE.MISMATCH',
  'CONSENT.NOTICE.STALE',
  'CONSENT.AUTHORITY.INVALID',
  'CONSENT.AGE_BASIS.UNKNOWN',
  'CONSENT.GRANT.FUTURE',
] as const;

/** FR-007: a grant for one exact purpose, field set, audience and notice. */
export class ConsentScopeGrantDto {
  @ApiProperty({
    format: 'uuid',
    description: 'Client intent id (replay-safe)',
  })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ enum: CONSENT_SUBJECT_KINDS })
  @IsIn(CONSENT_SUBJECT_KINDS)
  subject_kind!: ConsentSubjectKind;

  @ApiProperty({
    format: 'uuid',
    description: 'USER: the caller. STUDENT: the represented student.',
  })
  @IsUUID()
  subject_ref!: string;

  @ApiProperty({
    enum: AUTHORITIES,
    description: 'Claimed authority; verified server-side, never trusted',
  })
  @IsIn(AUTHORITIES)
  authority!: (typeof AUTHORITIES)[number];

  @ApiProperty({ maxLength: 100, description: 'Registered purpose id' })
  @IsString()
  @Length(1, 100)
  @Matches(TOKEN)
  purpose!: string;

  @ApiProperty({
    type: [String],
    minItems: 1,
    maxItems: 50,
    description: 'Exact field set; must lie inside the registered purpose',
  })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(50)
  @ArrayUnique()
  @IsString({ each: true })
  @Length(1, 100, { each: true })
  @Matches(TOKEN, { each: true })
  fields!: string[];

  @ApiProperty({ maxLength: 100, description: 'Registered audience id' })
  @IsString()
  @Length(1, 100)
  @Matches(TOKEN)
  audience!: string;

  @ApiProperty({
    maxLength: 100,
    description: 'The notice version shown to the grantor',
  })
  @IsString()
  @Length(1, 100)
  notice_version!: string;

  @ApiPropertyOptional({
    format: 'uuid',
    description:
      'School for a USER subject when the caller holds several; ignored scope is refused',
  })
  @IsOptional()
  @IsUUID()
  organization_id?: string;
}

export class ConsentScopeWithdrawDto {
  @ApiProperty({
    format: 'uuid',
    description: 'Client intent id (replay-safe)',
  })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({
    maximum: 2147483647,
    minimum: 1,
    description: 'Version read before withdrawing',
  })
  @IsInt()
  @Min(1)
  @Max(2147483647)
  expected_version!: number;
}

export class ConsentScopeCheckDto {
  @ApiProperty({
    maxLength: 100,
    description: 'Catalogue id of the consent-dependent operation',
  })
  @IsString()
  @Length(1, 100)
  @Matches(TOKEN)
  operation!: string;

  @ApiProperty({ enum: CONSENT_SUBJECT_KINDS })
  @IsIn(CONSENT_SUBJECT_KINDS)
  subject_kind!: ConsentSubjectKind;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  subject_ref!: string;
}

export class ConsentScopeGrantViewDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) organization_id!: string;
  @ApiProperty({ enum: CONSENT_SUBJECT_KINDS }) subject_kind!: string;
  @ApiProperty({ format: 'uuid' }) subject_ref!: string;
  @ApiProperty({ enum: AUTHORITIES }) authority!: string;
  @ApiProperty({ enum: AGE_BASES }) age_basis!: string;
  @ApiProperty() purpose!: string;
  @ApiProperty({ type: [String] }) fields!: string[];
  @ApiProperty() audience!: string;
  @ApiProperty() notice_version!: string;
  @ApiProperty({ type: String, format: 'date-time' }) granted_at!: Date;
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  withdrawn_at!: Date | null;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  superseded_by!: string | null;
  @ApiProperty() version!: number;
}

export class ConsentScopeCheckResultDto {
  @ApiProperty() valid!: boolean;
  @ApiProperty({ enum: DEFECT_CODES, nullable: true, type: String })
  code!: (typeof DEFECT_CODES)[number] | null;
}
