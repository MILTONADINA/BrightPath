import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsIn,
  IsOptional,
  IsString,
  MaxLength,
  ValidateNested,
} from 'class-validator';

/**
 * Feature 35 (surface contracts) FR-013 / US-35.5 - response contract of the
 * read-only operator release readiness viewer. No field ever carries a
 * secret, environment-variable value, file path, connection string or tenant
 * identifier (spec Security "Abuse/limits").
 */

const DIGEST = '^sha256:[0-9a-f]{64}$';
const GIT_OBJECT_ID = '^(?:[0-9a-f]{40}|[0-9a-f]{64})$';

export class SurfaceContractsReleaseProvenanceDto {
  @ApiProperty({ pattern: GIT_OBJECT_ID })
  @IsString()
  @MaxLength(64)
  sourceTreeHash!: string;

  @ApiProperty({ maxLength: 256 })
  @IsString()
  @MaxLength(256)
  builder!: string;

  @ApiProperty({ maxLength: 256 })
  @IsString()
  @MaxLength(256)
  receiptRef!: string;
}

export class SurfaceContractsReleaseCompatibilityDto {
  @ApiProperty({ example: '1.0.0' })
  @IsString()
  @MaxLength(64)
  min!: string;

  @ApiProperty({ example: '1.9.0' })
  @IsString()
  @MaxLength(64)
  max!: string;
}

export class SurfaceContractsReleaseMemberDto {
  @ApiProperty({
    example: 'backend_build',
    description: 'Artifact member kind',
  })
  @IsString()
  @MaxLength(64)
  kind!: string;

  @ApiProperty({ type: String, nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(256)
  name!: string | null;

  @ApiProperty({ type: String, nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(128)
  mediaType!: string | null;

  @ApiProperty({ type: String, nullable: true, pattern: DIGEST })
  @IsOptional()
  @IsString()
  @MaxLength(71)
  digest!: string | null;

  @ApiProperty({ type: SurfaceContractsReleaseProvenanceDto, nullable: true })
  @IsOptional()
  @ValidateNested()
  @Type(() => SurfaceContractsReleaseProvenanceDto)
  provenance!: SurfaceContractsReleaseProvenanceDto | null;

  @ApiProperty({
    type: SurfaceContractsReleaseCompatibilityDto,
    nullable: true,
  })
  @IsOptional()
  @ValidateNested()
  @Type(() => SurfaceContractsReleaseCompatibilityDto)
  compatibility!: SurfaceContractsReleaseCompatibilityDto | null;

  @ApiProperty({
    type: String,
    nullable: true,
    description: 'Target environment name declared by the manifest',
  })
  @IsOptional()
  @IsString()
  @MaxLength(64)
  environment!: string | null;

  @ApiProperty({ enum: ['declared', 'not_applicable'] })
  @IsIn(['declared', 'not_applicable'])
  status!: 'declared' | 'not_applicable';

  @ApiProperty({
    type: String,
    nullable: true,
    pattern: '^N/A:\\S+$',
    description: 'Decision receipt for an absent surface',
  })
  @IsOptional()
  @IsString()
  @MaxLength(256)
  naReceipt!: string | null;
}

export class SurfaceContractsReleaseManifestSummaryDto {
  @ApiProperty()
  @IsString()
  @MaxLength(64)
  environment!: string;

  @ApiProperty({ pattern: GIT_OBJECT_ID, description: 'Git tree hash' })
  @IsString()
  @MaxLength(64)
  treeHash!: string;

  @ApiProperty({ pattern: DIGEST })
  @IsString()
  @MaxLength(71)
  catalogueDigest!: string;

  @ApiProperty({ pattern: DIGEST })
  @IsString()
  @MaxLength(71)
  manifestDigest!: string;

  @ApiProperty({
    enum: ['unverified'],
    description: 'No key registry exists while ADR-007 is Proposed',
  })
  @IsIn(['unverified'])
  signatureState!: 'unverified';

  @ApiProperty({ enum: ['not_admitted'] })
  @IsIn(['not_admitted'])
  admission!: 'not_admitted';
}

export class SurfaceContractsReleaseFindingDto {
  @ApiProperty({ example: 'artifact_member_substituted' })
  @IsString()
  @MaxLength(256)
  reason!: string;

  @ApiProperty({ example: 'RELEASE.ARTIFACT.SUBSTITUTED' })
  @IsString()
  @MaxLength(128)
  code!: string;

  @ApiProperty({
    example: 'manifest_digest',
    description: 'Non-secret locator (kind, member name or structural path)',
  })
  @IsString()
  @MaxLength(256)
  subject!: string;
}

export class SurfaceContractsReleaseErrorDto {
  @ApiProperty({ example: 'artifact_member_substituted' })
  @IsString()
  @MaxLength(256)
  reason!: string;

  @ApiProperty({ example: 'RELEASE.ARTIFACT.SUBSTITUTED' })
  @IsString()
  @MaxLength(128)
  code!: string;

  @ApiProperty({ type: [SurfaceContractsReleaseFindingDto], maxItems: 50 })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => SurfaceContractsReleaseFindingDto)
  @ArrayMaxSize(50)
  findings!: SurfaceContractsReleaseFindingDto[];
}

export class SurfaceContractsReleaseReadinessResponseDto {
  @ApiProperty({ enum: ['empty', 'error', 'ready'] })
  @IsIn(['empty', 'error', 'ready'])
  state!: 'empty' | 'error' | 'ready';

  @ApiProperty({ example: 'no admitted set' })
  @IsString()
  @MaxLength(256)
  message!: string;

  @ApiProperty({
    enum: ['down'],
    description: 'Release authority stays down while ADR-007 is unaccepted',
  })
  @IsIn(['down'])
  releaseAuthority!: 'down';

  @ApiProperty({
    type: SurfaceContractsReleaseManifestSummaryDto,
    nullable: true,
  })
  @IsOptional()
  @ValidateNested()
  @Type(() => SurfaceContractsReleaseManifestSummaryDto)
  manifest!: SurfaceContractsReleaseManifestSummaryDto | null;

  @ApiProperty({ type: [SurfaceContractsReleaseMemberDto], maxItems: 200 })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => SurfaceContractsReleaseMemberDto)
  @ArrayMaxSize(200)
  members!: SurfaceContractsReleaseMemberDto[];

  @ApiProperty({ type: SurfaceContractsReleaseErrorDto, nullable: true })
  @IsOptional()
  @ValidateNested()
  @Type(() => SurfaceContractsReleaseErrorDto)
  error!: SurfaceContractsReleaseErrorDto | null;
}

export class SurfaceContractsReleaseHealthIdentityDto {
  @ApiProperty({ type: String, nullable: true, pattern: GIT_OBJECT_ID })
  @IsOptional()
  @IsString()
  @MaxLength(64)
  artifactTreeHash!: string | null;

  @ApiProperty({ type: String, nullable: true, pattern: DIGEST })
  @IsOptional()
  @IsString()
  @MaxLength(71)
  catalogueDigest!: string | null;

  @ApiProperty({ type: String, nullable: true, pattern: DIGEST })
  @IsOptional()
  @IsString()
  @MaxLength(71)
  manifestDigest!: string | null;

  @ApiProperty({ enum: ['empty', 'error', 'ready'] })
  @IsIn(['empty', 'error', 'ready'])
  readiness!: 'empty' | 'error' | 'ready';

  @ApiProperty({ enum: ['down'] })
  @IsIn(['down'])
  releaseAuthority!: 'down';
}

/**
 * 200 body of the existing GET /platform/system/health, documented here
 * because feature 35 US-35.5 adds the `release` identity block.
 */
export class SurfaceContractsSystemHealthResponseDto {
  @ApiProperty({ enum: ['healthy', 'down'] })
  @IsIn(['healthy', 'down'])
  database!: 'healthy' | 'down';

  @ApiProperty({ enum: ['healthy', 'unconfigured'] })
  @IsIn(['healthy', 'unconfigured'])
  storage!: 'healthy' | 'unconfigured';

  @ApiProperty({ enum: ['healthy', 'down'] })
  @IsIn(['healthy', 'down'])
  functions!: 'healthy' | 'down';

  @ApiProperty({ type: () => SurfaceContractsReleaseHealthIdentityDto })
  @ValidateNested()
  @Type(() => SurfaceContractsReleaseHealthIdentityDto)
  release!: SurfaceContractsReleaseHealthIdentityDto;

  @ApiProperty({ type: String, format: 'date-time' })
  @IsString()
  @MaxLength(64)
  lastChecked!: string;
}
