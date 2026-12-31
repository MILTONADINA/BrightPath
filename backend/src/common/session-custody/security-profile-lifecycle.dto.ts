import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayUnique,
  IsArray,
  IsInt,
  IsObject,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateBy,
} from 'class-validator';
import { withinProfileSizeLimits } from './security-profile-columns.helper';

const PROFILE_ID = /^[A-Za-z0-9_.-]{1,100}$/;
/** The int4 ceiling of the column: a storage bound, not a policy. */
const INT4_MAX = 2147483647;
/** The closed top level of Feature 34's schema; the service checks inside. */
const PARAMETER_KEYS = ['entries', 'required_provider_features'];

export class SecurityProfileDraftDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ maxLength: 500 })
  @IsString()
  @Matches(/\S/)
  @MaxLength(500)
  reason!: string;

  @ApiProperty({ maxLength: 100 })
  @IsString()
  @Matches(PROFILE_ID)
  profile_id!: string;

  @ApiProperty({
    type: Object,
    description:
      'Feature 34 closed schema: entries, required_provider_features',
  })
  @IsObject()
  @ValidateBy({
    name: 'securityProfileParametersSize',
    validator: {
      validate: (value: unknown) => withinProfileSizeLimits(value),
      defaultMessage: () => 'parameters exceed the size limits',
    },
  })
  @ValidateBy({
    name: 'securityProfileParametersKeys',
    validator: {
      validate: (value: unknown) =>
        Object.keys(value ?? {}).every((key) => PARAMETER_KEYS.includes(key)),
      defaultMessage: () => 'parameters carry an unknown section',
    },
  })
  parameters!: object;

  @ApiProperty({ minimum: 1 })
  @IsInt()
  @Min(1)
  @Max(INT4_MAX)
  evidence_max_age_seconds!: number;
}

export class SecurityProfilePublicationDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ maxLength: 500 })
  @IsString()
  @Matches(/\S/)
  @MaxLength(500)
  reason!: string;

  @ApiPropertyOptional({
    type: [String],
    description: 'Every setting on which this version is weaker',
  })
  @IsOptional()
  @IsArray()
  @ArrayUnique()
  @ArrayMaxSize(100)
  @IsString({ each: true })
  @MaxLength(200, { each: true })
  acknowledged_weakenings?: string[];
}

export class SecurityProfileQueryDto {
  @ApiProperty({ maxLength: 100 })
  @IsString()
  @Matches(PROFILE_ID)
  profile_id!: string;

  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 25 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  cursor?: string;
}

export class SecurityProfileDraftView {
  @ApiProperty() id!: string;
  @ApiProperty() profile_id!: string;
  @ApiProperty({ type: Object }) parameters!: object;
  @ApiProperty() evidence_max_age_seconds!: number;
  @ApiProperty() base_version!: number;
  @ApiProperty() reason!: string;
  @ApiProperty() drafted_by!: string;
  @ApiProperty() created_at!: Date;
}

export class SecurityProfilePublicationView {
  @ApiProperty() id!: string;
  @ApiProperty() draft_id!: string;
  @ApiProperty() profile_id!: string;
  @ApiProperty() version!: number;
  @ApiProperty({ type: [String] }) weakened_settings!: string[];
  @ApiProperty() approved_by!: string;
  @ApiProperty() published_at!: Date;
}

export class SecurityProfileVersionRowView {
  @ApiProperty() id!: string;
  @ApiProperty() profile_id!: string;
  @ApiProperty() version!: number;
  @ApiProperty({ type: Object }) parameters!: object;
  @ApiProperty() evidence_max_age_seconds!: number;
  @ApiProperty() approved_by!: string;
  @ApiProperty() approved_at!: Date;
  @ApiProperty({ type: String, nullable: true }) supersedes!: string | null;
}

class ProfilePageDto {
  @ApiProperty() has_more!: boolean;
  @ApiProperty({ type: String, nullable: true }) next_cursor!: string | null;
  @ApiProperty({ enum: ['LIVE_KEYSET'] }) pagination!: 'LIVE_KEYSET';
}

export class SecurityProfileDraftPage extends ProfilePageDto {
  @ApiProperty({ type: [SecurityProfileDraftView] })
  data!: SecurityProfileDraftView[];
}

export class SecurityProfileVersionPage extends ProfilePageDto {
  @ApiProperty({ type: [SecurityProfileVersionRowView] })
  data!: SecurityProfileVersionRowView[];
}

export class SecurityProfileInForceView {
  @ApiProperty() available!: boolean;
  @ApiProperty({ type: Object, nullable: true }) profile!: object | null;
}
