import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsIn,
  IsInt,
  IsOptional,
  IsUUID,
  Matches,
  Max,
  Min,
} from 'class-validator';
import {
  SURFACES,
  type Surface,
} from '../../common/deployment-artifact-identity.helper';

export const EVIDENCE_KINDS = [
  'SCAN',
  'PROVENANCE',
  'HEADERS',
  'SBOM',
  'DEPLOYMENT',
] as const;
export type EvidenceKindName = (typeof EVIDENCE_KINDS)[number];

export const EVIDENCE_RESULTS = ['PASS', 'FAIL'] as const;
export type EvidenceResult = (typeof EVIDENCE_RESULTS)[number];

export const SHA256_HEX = /^[0-9a-f]{64}$/;
export const TREE_HASH = /^[0-9a-f]{40}$/;
/** PostgreSQL int4 upper bound. */
const MAX_POPULATION = 2_147_483_647;

/** The catalogue digest, recorder and time are never accepted from a caller. */
export class RecordReleaseEvidenceDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID('4')
  intent_id!: string;

  @ApiProperty({ description: 'Digest of an admitted release manifest' })
  @Matches(SHA256_HEX)
  release_manifest_digest!: string;

  @ApiProperty({ description: "Must equal the release's artifact digest" })
  @Matches(SHA256_HEX)
  artifact_digest!: string;

  @ApiProperty({ enum: SURFACES })
  @IsIn(SURFACES)
  surface!: Surface;

  @ApiProperty({ description: 'Git tree hash of the built source' })
  @Matches(TREE_HASH)
  tree_hash!: string;

  @ApiProperty({ enum: EVIDENCE_KINDS })
  @IsIn(EVIDENCE_KINDS)
  kind!: EvidenceKindName;

  @ApiProperty({ enum: EVIDENCE_RESULTS })
  @IsIn(EVIDENCE_RESULTS)
  result!: EvidenceResult;

  @ApiProperty({ minimum: 0 })
  @IsInt()
  @Min(0)
  @Max(MAX_POPULATION)
  population_count!: number;

  @ApiPropertyOptional({
    format: 'uuid',
    description: 'The record this one corrects',
  })
  @IsOptional()
  @IsUUID('4')
  supersedes_id?: string;
}

export class ReleaseEvidenceRecordDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ nullable: true, type: String })
  release_manifest_digest!: string | null;
  @ApiProperty() artifact_digest!: string;
  @ApiProperty() catalogue_digest!: string;
  @ApiProperty({ enum: SURFACES }) surface!: string;
  @ApiProperty() tree_hash!: string;
  @ApiProperty({ enum: EVIDENCE_KINDS }) kind!: string;
  @ApiProperty({ enum: EVIDENCE_RESULTS }) result!: string;
  @ApiProperty() population_count!: number;
  @ApiProperty({ nullable: true, type: String }) recorded_by!: string | null;
  @ApiProperty({ nullable: true, type: String })
  recorded_by_kind!: string | null;
  @ApiProperty() captured_at!: string;
  @ApiProperty({ nullable: true, type: String }) supersedes_id!: string | null;
}
