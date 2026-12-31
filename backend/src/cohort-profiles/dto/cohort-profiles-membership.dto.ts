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
import {
  CohortProfilesIntentDto,
  SLUG_PATTERN,
} from './cohort-profiles-common.dto';
import { CohortProfilesControlPageQueryDto } from './cohort-profiles-release.dto';

export const MEMBERSHIP_STATUSES = ['ACTIVE', 'REMOVED'] as const;

export class CohortProfilesMembershipDraftDto extends CohortProfilesIntentDto {
  @ApiProperty({ format: 'uuid' }) @IsUUID() tenant_id!: string;

  @ApiProperty() @IsString() @Matches(SLUG_PATTERN) cohort_key!: string;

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
  @Matches(SLUG_PATTERN)
  cohort_key?: string;
}

export class CohortProfilesMembershipTenantQueryDto {
  @ApiProperty({ format: 'uuid' }) @IsUUID() tenant_id!: string;
}
