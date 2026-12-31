import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsIn,
  IsISO8601,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Matches,
} from 'class-validator';
import { CohortProfilesIntentDto } from './cohort-profiles-common.dto';
import { IDENTIFIER } from '../../release-authority/release-authority-canonical.helper';
import { CohortProfilesControlPageQueryDto } from './cohort-profiles-release.dto';

// PROVISIONAL: both immutable membership tables still use varchar(64).
// Reject rather than truncate a signed id until the widening is authorized.
export const MEMBERSHIP_KEY_LIMIT = 64;
export const MEMBERSHIP_STATUSES = ['ACTIVE', 'REMOVED'] as const;

export class CohortProfilesMembershipDraftDto extends CohortProfilesIntentDto {
  @ApiProperty({ format: 'uuid' }) @IsUUID() tenant_id!: string;

  @ApiProperty()
  @IsString()
  @Matches(IDENTIFIER)
  @Length(1, MEMBERSHIP_KEY_LIMIT)
  cohort_key!: string;

  @ApiProperty({ enum: MEMBERSHIP_STATUSES })
  @IsIn(MEMBERSHIP_STATUSES)
  status!: (typeof MEMBERSHIP_STATUSES)[number];

  @ApiProperty({ description: 'Why this membership change is proposed' })
  @IsString()
  @Matches(/\S/)
  @Length(1, 500)
  reason!: string;
}

export class CohortProfilesMembershipPublishDto extends CohortProfilesIntentDto {
  @ApiProperty({
    format: 'uuid',
    description: 'Tenant of the draft; another tenant finds no draft',
  })
  @IsUUID()
  tenant_id!: string;

  @ApiProperty({
    description: 'Reference of the signed change receipt for this draft',
  })
  @IsString()
  @Matches(/\S/)
  @Length(1, 256)
  receipt_ref!: string;

  @ApiPropertyOptional({
    description: 'ISO 8601 time, now or later; default: publication time',
  })
  @IsOptional()
  @IsISO8601({ strict: true })
  effective_from?: string;
}

export class CohortProfilesMembershipListQueryDto extends CohortProfilesControlPageQueryDto {
  @ApiProperty({ format: 'uuid' }) @IsUUID() tenant_id!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @Matches(IDENTIFIER)
  @Length(1, MEMBERSHIP_KEY_LIMIT)
  cohort_key?: string;
}

export class CohortProfilesMembershipTenantQueryDto {
  @ApiProperty({ format: 'uuid' }) @IsUUID() tenant_id!: string;
}
