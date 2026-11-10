import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsISO8601,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Matches,
  Max,
  Min,
} from 'class-validator';
import {
  STAFF_DATA_PARTITIONS,
  type StaffDataPartition,
} from '../../common/capabilities/employment-relationships.capabilities';

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Contract-proof classes accepted while no file upload is enabled. The spec's
 * Assumptions and OWNER-EXPORT-FILE-SUCCESSORS fix the shape: a typed
 * reference class plus issuer and date, naming paper held by the school.
 */
export const EMPLOYMENT_PROOF_CLASSES = ['paper_held_by_school'] as const;
export type EmploymentProofClass = (typeof EMPLOYMENT_PROOF_CLASSES)[number];

export const EMPLOYMENT_LINKAGE_KINDS = [
  'person_account',
  'person_employment',
  'employment_payee',
] as const;
export type EmploymentLinkageKind = (typeof EMPLOYMENT_LINKAGE_KINDS)[number];

export const EMPLOYMENT_LINKAGE_SCOPES = ['LEAF', 'TENANT'] as const;

/** Shared contract-proof fields (typed reference, issuer, date). */
export class EmploymentRelationshipsProofFields {
  @ApiProperty({ enum: EMPLOYMENT_PROOF_CLASSES })
  @IsIn(EMPLOYMENT_PROOF_CLASSES)
  proof_class!: EmploymentProofClass;

  @ApiProperty({ description: 'Who issued the proof', maxLength: 200 })
  @IsString()
  @Length(1, 200)
  proof_issuer!: string;

  @ApiProperty({ description: 'Proof date (YYYY-MM-DD)', example: '2026-12-01' })
  @Matches(ISO_DATE)
  proof_date!: string;
}

/** POST /hr/employments (BP-EMPLOYMENT-TERMS-001). */
export class EmploymentRelationshipsCreateDto extends EmploymentRelationshipsProofFields {
  @ApiProperty({ description: 'Client intent id; a replay returns the same record' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ description: 'Staff directory record of the employed person' })
  @IsUUID()
  staff_id!: string;

  @ApiProperty({ description: 'Exact school (ADR-006 leaf) of the employment' })
  @IsUUID()
  organization_id!: string;

  @ApiProperty({ description: 'Start date (YYYY-MM-DD)' })
  @Matches(ISO_DATE)
  effective_from!: string;

  @ApiPropertyOptional({ description: 'End date, exclusive (YYYY-MM-DD)' })
  @IsOptional()
  @Matches(ISO_DATE)
  effective_to?: string;

  @ApiPropertyOptional({ description: 'Opaque reference to the terms document', maxLength: 200 })
  @IsOptional()
  @IsString()
  @Length(1, 200)
  terms_ref?: string;
}

/** POST /hr/employments/:id/versions (compare-and-set on expected_version). */
export class EmploymentRelationshipsVersionDto extends EmploymentRelationshipsProofFields {
  @ApiProperty()
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ description: 'Version the actor last read', minimum: 1 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  expected_version!: number;

  @ApiProperty({ description: 'Start date of this version (YYYY-MM-DD)' })
  @Matches(ISO_DATE)
  effective_from!: string;

  @ApiPropertyOptional({ description: 'End date, exclusive (YYYY-MM-DD)' })
  @IsOptional()
  @Matches(ISO_DATE)
  effective_to?: string;

  @ApiPropertyOptional({ maxLength: 200 })
  @IsOptional()
  @IsString()
  @Length(1, 200)
  terms_ref?: string;

  @ApiProperty({ description: 'Why the terms changed', maxLength: 500 })
  @IsString()
  @Length(1, 500)
  reason!: string;
}

/** GET /hr/employments keyset page (limit 1..100, default 25). */
export class EmploymentRelationshipsListQueryDto {
  @ApiPropertyOptional({ description: 'Return rows after this id' })
  @IsOptional()
  @IsUUID()
  after?: string;

  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 25 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;
}

/** GET /hr/staff/:id/partitions/:partition */
export class EmploymentRelationshipsPartitionParamsDto {
  @ApiProperty()
  @IsUUID()
  id!: string;

  @ApiProperty({ enum: STAFF_DATA_PARTITIONS })
  @IsIn(STAFF_DATA_PARTITIONS)
  partition!: StaffDataPartition;
}

export class EmploymentRelationshipsPartitionQueryDto {
  @ApiProperty({ description: 'Declared purpose, recorded in the audit fact', maxLength: 200 })
  @IsString()
  @Length(1, 200)
  purpose!: string;
}

/** POST /hr/employments/:id/exit */
export class EmploymentRelationshipsExitDto {
  @ApiProperty()
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ description: 'Effective instant (ISO 8601 with offset)' })
  @IsISO8601({ strict: true })
  effective_at!: string;

  @ApiProperty({ maxLength: 500 })
  @IsString()
  @Length(1, 500)
  reason!: string;
}

/** DELETE /hr/employments/:id/exit */
export class EmploymentRelationshipsCancelExitDto {
  @ApiProperty()
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ maxLength: 500 })
  @IsString()
  @Length(1, 500)
  reason!: string;
}

/** POST /hr/linkages (BP-EMPLOYMENT-IDENTITY-LINK-001). */
export class EmploymentRelationshipsLinkageDto {
  @ApiProperty()
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ enum: EMPLOYMENT_LINKAGE_KINDS })
  @IsIn(EMPLOYMENT_LINKAGE_KINDS)
  kind!: EmploymentLinkageKind;

  @ApiProperty({ enum: EMPLOYMENT_LINKAGE_SCOPES })
  @IsIn(EMPLOYMENT_LINKAGE_SCOPES)
  scope_kind!: (typeof EMPLOYMENT_LINKAGE_SCOPES)[number];

  @ApiProperty({ description: 'School that verified the link' })
  @IsUUID()
  organization_id!: string;

  @ApiProperty()
  @IsUUID()
  left_ref!: string;

  @ApiProperty()
  @IsUUID()
  right_ref!: string;

  @ApiProperty({ description: 'Opaque proof reference', maxLength: 200 })
  @IsString()
  @Length(1, 200)
  proof_ref!: string;

  @ApiProperty({ description: 'Verifier; must differ from the requester' })
  @IsUUID()
  verified_by!: string;
}
