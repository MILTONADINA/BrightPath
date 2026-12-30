import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  ArrayMaxSize,
  ArrayUnique,
  IsArray,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { ALUMNI_PURPOSES } from '../../common/graph-alumni-onboarding-events-contribution-policy-helper';

/**
 * Feature 48 onboarding DTOs (FR-001..FR-004). No DTO carries an audience
 * filter, a graduation year, a name or any student field: the audience and
 * the graduate are always derived on the server. Unknown keys are refused by
 * the global whitelist pipe (forbidNonWhitelisted).
 */

const INTENT_PATTERN = /^[A-Za-z0-9._:-]{8,128}$/;

export class AlumniOnboardIntentDto {
  @ApiProperty({
    description:
      'Client-generated logical mutation id; a replay returns the committed result',
    minLength: 8,
    maxLength: 128,
  })
  @IsString()
  @Matches(INTENT_PATTERN)
  intent_id!: string;
}

export class AlumniOnboardIssueInvitationDto extends AlumniOnboardIntentDto {
  @ApiProperty({
    description: 'Leaf school (ADR-006) that holds the eligibility',
    format: 'uuid',
  })
  @IsUUID()
  organization_id!: string;

  @ApiProperty({
    description: 'Private eligibility record to invite',
    format: 'uuid',
  })
  @IsUUID()
  eligibility_id!: string;

  @ApiProperty({
    description:
      'Reference to an already verified destination (never a raw address)',
    maxLength: 128,
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(128)
  destination_ref!: string;
}

export class AlumniOnboardAcceptInvitationDto extends AlumniOnboardIntentDto {
  @ApiProperty({
    description:
      'Single-use invitation secret delivered to the verified destination',
    minLength: 32,
    maxLength: 128,
  })
  @IsString()
  @Matches(/^[A-Za-z0-9_-]{32,128}$/)
  invitation_secret!: string;

  @ApiProperty({
    description:
      'Reference to the completed profile-approved identity ceremony',
    maxLength: 128,
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(128)
  ceremony_evidence_ref!: string;
}

export class AlumniOnboardFieldPublicationDto extends AlumniOnboardIntentDto {
  @ApiProperty({
    description: 'Leaf school of the alumnus relationship',
    format: 'uuid',
  })
  @IsUUID()
  organization_id!: string;

  @ApiProperty({
    description:
      'Value the graduate supplies or confirms (never copied from the student record)',
    maxLength: 500,
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  value!: string;

  @ApiProperty({
    description:
      'Requested audience; PRIVATE is the default and needs no review',
    maxLength: 64,
  })
  @IsString()
  @Matches(/^[A-Z_]{3,64}$/)
  audience!: string;

  @ApiProperty({
    description:
      'Independent, revocable purposes this field may serve (empty means none)',
    enum: ALUMNI_PURPOSES,
    isArray: true,
  })
  @IsArray()
  @ArrayUnique()
  @ArrayMaxSize(ALUMNI_PURPOSES.length)
  @IsIn(ALUMNI_PURPOSES, { each: true })
  purposes!: string[];

  @ApiPropertyOptional({
    maximum: 2147483647,
    description:
      'Version of the current choice for compare-and-set (0 when none exists)',
    minimum: 0,
  })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(2147483647)
  expected_version?: number;
}

export class AlumniOnboardFieldParamDto {
  @ApiProperty({ description: 'Catalogue field name', maxLength: 64 })
  @IsString()
  @Matches(/^[a-z][a-z0-9_]{1,63}$/)
  field!: string;
}

export class AlumniOnboardInvitationResultDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ enum: ['ISSUED'] }) state!: string;
  @ApiProperty({ type: String, format: 'date-time' }) expires_at!: string;
}

export class AlumniOnboardBindingResultDto {
  @ApiProperty({ format: 'uuid' }) binding_id!: string;
  @ApiProperty() version!: number;
}
