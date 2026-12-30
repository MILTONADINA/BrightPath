import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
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
  ValidateNested,
} from 'class-validator';
import { CohortProfilesIntentDto } from './cohort-profiles-common.dto';

export class CohortProfilesSignatureDto {
  @ApiProperty() @IsString() @Length(1, 128) key_id!: string;
  @ApiProperty({ example: 'ed25519' })
  @IsString()
  @Length(1, 32)
  algorithm!: string;
  @ApiProperty({ description: 'Base64 signature over the exact payload bytes' })
  @IsString()
  @Matches(/^[A-Za-z0-9+/]{86}==$/)
  signature!: string;
}

export class CohortProfilesAdmitManifestDto extends CohortProfilesIntentDto {
  @ApiProperty({
    description: 'Exact signed manifest bytes (UTF-8 JSON text)',
    maxLength: 65536,
  })
  @IsString()
  @Length(2, 65_536)
  manifest!: string;

  @ApiProperty({ type: [CohortProfilesSignatureDto] })
  @IsArray()
  @ArrayMaxSize(10)
  @ValidateNested({ each: true })
  @Type(() => CohortProfilesSignatureDto)
  signatures!: CohortProfilesSignatureDto[];
}

/** Feature 30 FR-062: the manifest bytes one operator drafts for signing. */
export class CohortProfilesDraftManifestDto extends CohortProfilesIntentDto {
  @ApiProperty({
    description:
      'Exact manifest bytes (UTF-8 JSON text) as they will be signed',
    maxLength: 65536,
  })
  @IsString()
  @Length(2, 65_536)
  manifest!: string;
}

export const MANIFEST_STATES = [
  'ADMITTED',
  'ACTIVE',
  'SUSPENDED',
  'REVOKED',
  'SUPERSEDED',
] as const;
export type ManifestState = (typeof MANIFEST_STATES)[number];
export const TRANSITION_TARGETS = ['ACTIVE', 'SUSPENDED', 'REVOKED'] as const;

export class CohortProfilesTransitionDto extends CohortProfilesIntentDto {
  @ApiProperty({ enum: TRANSITION_TARGETS })
  @IsIn(TRANSITION_TARGETS)
  target_state!: (typeof TRANSITION_TARGETS)[number];

  @ApiProperty({
    enum: MANIFEST_STATES,
    description: 'State the caller decided from (compare-and-set)',
  })
  @IsIn(MANIFEST_STATES)
  expected_state!: ManifestState;

  @ApiProperty({
    type: [CohortProfilesSignatureDto],
    description:
      'Signatures over "<manifest_digest>:<expected_state>-><target_state>:<intent_id>"',
  })
  @IsArray()
  @ArrayMaxSize(10)
  @ValidateNested({ each: true })
  @Type(() => CohortProfilesSignatureDto)
  signatures!: CohortProfilesSignatureDto[];
}

export class CohortProfilesControlPageQueryDto {
  @ApiPropertyOptional({
    description: 'Opaque cursor: id of the last row of the previous page',
  })
  @IsOptional()
  @IsUUID()
  cursor?: string;

  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 25 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;
}

export class CohortProfilesManifestIdParamDto {
  @ApiProperty() @IsUUID() id!: string;
}
