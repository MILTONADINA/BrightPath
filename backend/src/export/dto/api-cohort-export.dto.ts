import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsIn,
  IsInt,
  IsISO8601,
  IsObject,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Matches,
  Max,
  Min,
} from 'class-validator';
import {
  COHORT_EXPORT_PURPOSE_KEYS,
  COHORT_EXPORT_STATES,
  type CohortExportPurpose,
  type CohortExportState,
} from '../api-cohort-export.helper';

/** BPB-API-COHORT-EXPORT request/response DTOs (feature 52). */

export class CohortExportRequestDto {
  @ApiProperty({ enum: COHORT_EXPORT_PURPOSE_KEYS })
  @IsIn(COHORT_EXPORT_PURPOSE_KEYS)
  purpose!: CohortExportPurpose;

  @ApiProperty({
    format: 'uuid',
    description: 'The one school leaf the cohort belongs to',
  })
  @IsUUID()
  organization_id!: string;

  @ApiProperty({
    description: 'Allow-listed filters per purpose; unknown keys are refused',
    type: 'object',
    additionalProperties: { type: 'string' },
  })
  @IsObject()
  filters!: Record<string, string>;

  @ApiProperty({ enum: ['csv'] })
  @IsIn(['csv'])
  format!: 'csv';

  @ApiProperty({ example: 'en-KE' })
  @IsString()
  @Matches(/^[a-z]{2,3}(-[A-Z]{2})?$/)
  locale!: string;

  @ApiProperty({
    type: [String],
    format: 'uuid',
    description: 'Confirmed recipients',
  })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(10)
  @ArrayUnique()
  @IsUUID('all', { each: true })
  recipient_ids!: string[];

  @ApiProperty({
    format: 'uuid',
    description: 'Client intent id, bound to the request digest',
  })
  @IsUUID()
  intent_id!: string;
}

export class CohortExportIntentDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  intent_id!: string;
}

export class CohortExportRetrievalRequestDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ enum: COHORT_EXPORT_PURPOSE_KEYS })
  @IsIn(COHORT_EXPORT_PURPOSE_KEYS)
  purpose!: CohortExportPurpose;

  @ApiPropertyOptional({
    description: 'Expected artifact digest (substitution pin)',
  })
  @IsOptional()
  @Matches(/^[0-9a-f]{64}$/)
  expected_digest?: string;
}

export class CohortExportListQueryDto {
  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 25 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  @ApiPropertyOptional({ description: 'Opaque keyset cursor (export id)' })
  @IsOptional()
  @IsUUID()
  cursor?: string;
}

export class CohortExportContentQueryDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  retrieval_id!: string;

  @ApiPropertyOptional({
    minimum: 0,
    description: 'Chunk index (1 MiB boundary)',
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(1_000_000)
  chunk?: number;
}

export class CohortExportTruncationDto {
  @ApiProperty() cohort_row_count!: number;
  @ApiProperty() rendered_row_count!: number;
  @ApiProperty() row_cap!: number;
}

export class CohortExportJobDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ enum: COHORT_EXPORT_PURPOSE_KEYS })
  purpose!: CohortExportPurpose;
  @ApiProperty() catalogue_operation_id!: string;
  @ApiProperty({ enum: COHORT_EXPORT_STATES }) state!: CohortExportState;
  @ApiPropertyOptional({ nullable: true, type: String }) failure_reason!:
    string | null;
  @ApiPropertyOptional({ enum: ['COMPLETE', 'PARTIAL'], nullable: true })
  completeness!: 'COMPLETE' | 'PARTIAL' | null;
  @ApiPropertyOptional({ nullable: true, type: Number }) cohort_row_count!:
    number | null;
  @ApiPropertyOptional({ type: CohortExportTruncationDto, nullable: true })
  truncation_evidence!: CohortExportTruncationDto | null;
  @ApiPropertyOptional({ nullable: true, type: String }) as_of!: string | null;
  @ApiPropertyOptional({ nullable: true, type: String }) expires_at!:
    string | null;
  @ApiProperty() state_age_seconds!: number;
  @ApiPropertyOptional({ nullable: true, type: String }) document_state!:
    string | null;
  @ApiProperty() irreversibility_notice_key!: string;
}

export class CohortExportListDto {
  @ApiProperty({ type: [CohortExportJobDto] }) items!: CohortExportJobDto[];
  @ApiProperty() page_count!: number;
  @ApiProperty({ enum: ['LIVE'] }) completeness!: 'LIVE';
  @ApiPropertyOptional({ nullable: true, type: Number }) cohort_total!: null;
  @ApiProperty() scope_digest!: string;
  @ApiPropertyOptional({ nullable: true, type: String }) next_cursor!:
    string | null;
}

/**
 * FR-016: the minimum notice a digital delivery may carry. It names no learner, no file
 * name, no bytes and no storage path; only the export reference, its purpose and the
 * explicitly accepted expiry of the purpose-bound capability.
 */
export class CohortExportDeliveryNoticeDto {
  @ApiProperty({ format: 'uuid' }) export_id!: string;
  @ApiProperty({ enum: COHORT_EXPORT_PURPOSE_KEYS })
  purpose!: CohortExportPurpose;
  @ApiProperty({ description: 'Accepted capability expiry (ISO 8601)' })
  capability_expires_at!: string;
  @ApiProperty() expiry_statement!: string;
  @ApiProperty() irreversibility_notice_key!: string;
}

export class CohortExportRetrievalDto {
  @ApiProperty({ format: 'uuid' }) retrieval_id!: string;
  @ApiProperty({ enum: ['PROXY'] }) grant_kind!: 'PROXY';
  @ApiProperty({ enum: COHORT_EXPORT_PURPOSE_KEYS })
  purpose!: CohortExportPurpose;
  @ApiProperty() expires_at!: string;
  @ApiProperty({
    enum: ['CHUNK'],
    description: 'Proxy cutoff boundary; revocation stops at the next one',
  })
  cutoff_boundary!: 'CHUNK';
  @ApiProperty() artifact_digest!: string;
  @ApiProperty() chunk_bytes!: number;
  @ApiProperty() irreversibility_notice_key!: string;
  @ApiProperty() irreversibility_notice!: string;
  @ApiProperty({ type: CohortExportDeliveryNoticeDto })
  delivery_notice!: CohortExportDeliveryNoticeDto;
}

/**
 * FR-016 physical issue request. The handing-over staff member is server-derived from
 * the authenticated actor and never accepted from the client.
 */
export class CohortExportPhysicalIssueRequestDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ format: 'uuid', description: 'Confirmed export recipient' })
  @IsUUID()
  recipient_id!: string;

  @ApiProperty({ description: 'Hand-over time (ISO 8601)' })
  @IsISO8601({ strict: true })
  handed_over_at!: string;

  @ApiProperty({ description: 'Custody receipt reference', maxLength: 128 })
  @IsString()
  @Length(1, 128)
  @Matches(/^[A-Za-z0-9._\/-]+$/)
  custody_receipt_ref!: string;
}

export class CohortExportPhysicalIssueDto {
  @ApiProperty({ format: 'uuid' }) export_id!: string;
  @ApiProperty({ format: 'uuid' }) recipient_id!: string;
  @ApiProperty({ format: 'uuid' }) handed_over_by!: string;
  @ApiProperty() handed_over_at!: string;
  @ApiProperty() custody_receipt_ref!: string;
}
