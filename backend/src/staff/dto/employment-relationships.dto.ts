import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import type { SchemaObject } from '@nestjs/swagger/dist/interfaces/open-api-spec.interface';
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

  @ApiProperty({
    description: 'Proof date (YYYY-MM-DD)',
    example: '2026-12-01',
  })
  @Matches(ISO_DATE)
  proof_date!: string;
}

/** POST /hr/employments (BP-EMPLOYMENT-TERMS-001). */
export class EmploymentRelationshipsCreateDto extends EmploymentRelationshipsProofFields {
  @ApiProperty({
    description: 'Client intent id; a replay returns the same record',
  })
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

  @ApiPropertyOptional({
    description: 'Opaque reference to the terms document',
    maxLength: 200,
  })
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

  @ApiProperty({
    maximum: 2147483647,
    description: 'Version the actor last read',
    minimum: 1,
  })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(2147483647)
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
  @ApiProperty({
    description: 'Declared purpose, recorded in the audit fact',
    maxLength: 200,
  })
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

  @ApiProperty({
    description: 'The employment version that was read; 409 when it changed',
    minimum: 1,
  })
  @IsInt()
  @Min(1)
  @Max(2147483647)
  expected_version!: number;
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

/**
 * Attribute CLASSES a possible-duplicate signal may name (US-17.4, FR-015).
 * Only the class name ever leaves the server, never the matching value.
 */
export const EMPLOYMENT_MATCH_CLASSES = [
  'email',
  'name',
  'phone',
  'national_id',
] as const;
export type EmploymentMatchClass = (typeof EMPLOYMENT_MATCH_CLASSES)[number];

/**
 * OpenAPI item schema for one matching class. x-enum-varnames renames only the
 * generated client member: the wire value 'name' would otherwise collide with
 * the generated Dart EnumClass.name member. Wire values are unchanged.
 */
const EMPLOYMENT_MATCH_CLASS_ITEM_SCHEMA: SchemaObject & {
  'x-enum-varnames': string[];
} = {
  type: 'string',
  enum: [...EMPLOYMENT_MATCH_CLASSES],
  'x-enum-varnames': ['email', 'personName', 'phone', 'nationalId'],
};

/**
 * Linkage states. Every stored hr_linkages row already carries its own proof
 * and a distinct verifier, so it is `verified`; no pending row is stored, so
 * `pending` always answers an empty page (the review queue is the signals).
 */
export const EMPLOYMENT_LINKAGE_STATES = ['pending', 'verified'] as const;
export type EmploymentLinkageState = (typeof EMPLOYMENT_LINKAGE_STATES)[number];

/** Shared keyset query for the linkage review reads (limit 1..100, default 25). */
export class EmploymentRelationshipsLinkageReviewQueryDto {
  @ApiProperty({ description: 'Exact school (ADR-006 leaf) to review' })
  @IsUUID()
  organization_id!: string;

  @ApiPropertyOptional({
    description: 'Opaque cursor from the previous page',
    maxLength: 80,
  })
  @IsOptional()
  @IsString()
  @Matches(/^[0-9a-f-]{36}(:[0-9a-f-]{36})?$/i)
  cursor?: string;

  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 25 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;
}

/** GET /hr/linkages */
export class EmploymentRelationshipsLinkageListQueryDto extends EmploymentRelationshipsLinkageReviewQueryDto {
  @ApiPropertyOptional({ enum: EMPLOYMENT_LINKAGE_STATES })
  @IsOptional()
  @IsIn(EMPLOYMENT_LINKAGE_STATES)
  state?: EmploymentLinkageState;
}

/** GET /hr/linkages/possible-duplicates */
export class EmploymentRelationshipsDuplicateSignalsQueryDto extends EmploymentRelationshipsLinkageReviewQueryDto {}

export class EmploymentRelationshipsPageMetaDto {
  @ApiProperty()
  limit!: number;

  @ApiProperty()
  hasMore!: boolean;

  @ApiProperty({ type: String, nullable: true })
  nextCursor!: string | null;

  @ApiPropertyOptional({
    description: 'True when the bounded scan stopped early (signals only)',
  })
  truncated?: boolean;
}

/** One reviewer signal: two opaque staff ids and the matching classes only. */
export class EmploymentRelationshipsDuplicateSignalDto {
  @ApiProperty({ description: 'Opaque staff directory id (lower of the pair)' })
  left_staff_id!: string;

  @ApiProperty({
    description: 'Opaque staff directory id (higher of the pair)',
  })
  right_staff_id!: string;

  @ApiProperty({ type: 'array', items: EMPLOYMENT_MATCH_CLASS_ITEM_SCHEMA })
  matching_classes!: EmploymentMatchClass[];

  @ApiProperty()
  left_name!: string;

  @ApiProperty()
  right_name!: string;
}

export class EmploymentRelationshipsDuplicateSignalPageDto {
  @ApiProperty({ enum: ['LIVE_KEYSET'] })
  pagination!: 'LIVE_KEYSET';
  @ApiProperty({ type: [EmploymentRelationshipsDuplicateSignalDto] })
  data!: EmploymentRelationshipsDuplicateSignalDto[];

  @ApiProperty({ type: EmploymentRelationshipsPageMetaDto })
  meta!: EmploymentRelationshipsPageMetaDto;
}

export class EmploymentRelationshipsLinkageViewDto {
  @ApiProperty()
  id!: string;

  @ApiProperty({ enum: EMPLOYMENT_LINKAGE_KINDS })
  kind!: EmploymentLinkageKind;

  @ApiProperty({ enum: EMPLOYMENT_LINKAGE_SCOPES })
  scope_kind!: (typeof EMPLOYMENT_LINKAGE_SCOPES)[number];

  @ApiProperty()
  left_ref!: string;

  @ApiProperty()
  right_ref!: string;

  @ApiProperty({ enum: EMPLOYMENT_LINKAGE_STATES })
  state!: EmploymentLinkageState;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  created_at!: string | null;

  @ApiProperty()
  left_name!: string;

  @ApiProperty()
  right_name!: string;
}

export class EmploymentRelationshipsLinkagePageDto {
  @ApiProperty({ enum: ['LIVE_KEYSET'] })
  pagination!: 'LIVE_KEYSET';
  @ApiProperty({ type: [EmploymentRelationshipsLinkageViewDto] })
  data!: EmploymentRelationshipsLinkageViewDto[];

  @ApiProperty({ type: EmploymentRelationshipsPageMetaDto })
  meta!: EmploymentRelationshipsPageMetaDto;
}
