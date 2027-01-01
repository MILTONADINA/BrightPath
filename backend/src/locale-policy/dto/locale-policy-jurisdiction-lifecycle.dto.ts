import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsISO8601,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
} from 'class-validator';
import {
  LocalePolicyIntentDto,
  LocalePolicyPageMetaDto,
} from './locale-policy-common.dto';
import {
  LocalePolicyApproveDraftDto,
  LocalePolicyRecordPageQueryDto,
} from './locale-policy-lifecycle-common.dto';

/**
 * J127. Every value is a reference into the approved legal matrix, entered by a
 * person: no country, period or deadline is supplied by the product.
 */
export class LocalePolicyDraftJurisdictionDto extends LocalePolicyIntentDto {
  @ApiProperty({
    format: 'uuid',
    description: 'The tenant this profile is about',
  })
  @IsUUID('4')
  tenant_id!: string;

  @ApiProperty({ pattern: '^[A-Z]{2}$' })
  @Matches(/^[A-Z]{2}$/)
  country_code!: string;

  @ApiProperty({ maxLength: 50 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  matrix_version!: string;

  @ApiProperty({ maxLength: 200 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  rights_deadline_policy_ref!: string;

  @ApiProperty({ maxLength: 200 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  retention_policy_ref!: string;

  @ApiPropertyOptional({
    format: 'uuid',
    description: 'The profile of this tenant that the draft replaces',
  })
  @IsOptional()
  @IsUUID('4')
  supersedes_profile_id?: string;

  @ApiProperty({ format: 'date-time' })
  @IsISO8601({ strict: true })
  effective_from!: string;

  @ApiProperty({ maxLength: 500 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  reason!: string;

  @ApiProperty({
    maxLength: 200,
    description: 'Who supplied the legal matrix the references point into',
  })
  @IsString()
  @Matches(/\S/)
  @MaxLength(200)
  supplied_by!: string;
}

export class LocalePolicyApproveJurisdictionDto extends LocalePolicyApproveDraftDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID('4')
  tenant_id!: string;
}

export class LocalePolicyJurisdictionPageQueryDto extends LocalePolicyRecordPageQueryDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID('4')
  tenant_id!: string;
}

export class LocalePolicyJurisdictionDraftDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) tenant_id!: string;
  @ApiProperty() country_code!: string;
  @ApiProperty() matrix_version!: string;
  @ApiProperty() rights_deadline_policy_ref!: string;
  @ApiProperty() retention_policy_ref!: string;

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  supersedes_profile_id!: string | null;

  @ApiProperty({ format: 'date-time' }) effective_from!: string;
  @ApiProperty() reason!: string;

  @ApiProperty({ type: String, nullable: true })
  supplied_by!: string | null;

  @ApiProperty({ format: 'uuid' }) drafted_by!: string;
  @ApiProperty({ format: 'date-time' }) created_at!: string;
  @ApiPropertyOptional({
    description: 'List only: false when a newer draft of the line exists',
  })
  is_newest?: boolean;
}

export class LocalePolicyJurisdictionPublicationDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) tenant_id!: string;
  @ApiProperty({ format: 'uuid' }) profile_id!: string;
  @ApiProperty({ format: 'uuid' }) draft_id!: string;

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  supersedes_profile_id!: string | null;

  @ApiProperty({ format: 'date-time' }) effective_from!: string;
  @ApiProperty() decision_ref!: string;
  @ApiProperty({ format: 'uuid' }) drafted_by!: string;
  @ApiProperty({ format: 'uuid' }) published_by!: string;
  @ApiProperty({ format: 'date-time' }) created_at!: string;
}

export class LocalePolicyJurisdictionDraftPageDto {
  @ApiProperty({ enum: ['LIVE_KEYSET'] }) pagination!: 'LIVE_KEYSET';

  @ApiProperty({ type: [LocalePolicyJurisdictionDraftDto] })
  data!: LocalePolicyJurisdictionDraftDto[];

  @ApiProperty({ type: LocalePolicyPageMetaDto })
  meta!: LocalePolicyPageMetaDto;
}

export class LocalePolicyJurisdictionPublicationPageDto {
  @ApiProperty({ enum: ['LIVE_KEYSET'] }) pagination!: 'LIVE_KEYSET';

  @ApiProperty({ type: [LocalePolicyJurisdictionPublicationDto] })
  data!: LocalePolicyJurisdictionPublicationDto[];

  @ApiProperty({ type: LocalePolicyPageMetaDto })
  meta!: LocalePolicyPageMetaDto;
}

/** A tenant the operator may draft a profile for: picked, never typed. */
export class LocalePolicyJurisdictionTenantDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty() name!: string;
}

export class LocalePolicyJurisdictionTenantPageDto {
  @ApiProperty({ enum: ['LIVE_KEYSET'] }) pagination!: 'LIVE_KEYSET';

  @ApiProperty({ type: [LocalePolicyJurisdictionTenantDto] })
  data!: LocalePolicyJurisdictionTenantDto[];

  @ApiProperty({ type: LocalePolicyPageMetaDto })
  meta!: LocalePolicyPageMetaDto;
}
