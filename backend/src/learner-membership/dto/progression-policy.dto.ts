import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayUnique,
  IsArray,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Matches,
  Max,
  Min,
  ValidateIf,
} from 'class-validator';

/**
 * Bodies, query and views of the progression policy lifecycle (feature-22
 * FR-012 publication, J165). Tenant, school, drafter and approver are never
 * fields: the server takes them from the verified session. References are
 * opaque school records, never personal payloads.
 */
const LOCAL_DATE = /^\d{4}-\d{2}-\d{2}$/;
const STATUSES = ['draft', 'approved', 'superseded'] as const;

/** The school's decision record; together at most 500 characters. */
export class ProgressionPolicyRecordDto {
  @ApiProperty({ minLength: 1, maxLength: 200 })
  @IsString()
  @Length(1, 200)
  reason_ref!: string;

  @ApiProperty({ minLength: 1, maxLength: 200 })
  @IsString()
  @Length(1, 200)
  evidence_ref!: string;

  @ApiProperty({ minLength: 1, maxLength: 200 })
  @IsString()
  @Length(1, 200)
  provenance_ref!: string;
}

export class ProgressionPolicyDraftDto extends ProgressionPolicyRecordDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ format: 'date', example: '2027-01-01' })
  @Matches(LOCAL_DATE)
  @Length(10, 10)
  effective_from!: string;

  @ApiPropertyOptional({
    format: 'date',
    nullable: true,
    type: String,
    description: 'Half-open end date; omit or null for an open interval',
  })
  @IsOptional()
  @Matches(LOCAL_DATE)
  @Length(10, 10)
  effective_to?: string | null;

  @ApiProperty({ minLength: 1, maxLength: 200 })
  @IsString()
  @Length(1, 200)
  rule_ref!: string;

  @ApiProperty({ type: [String], maxItems: 100, uniqueItems: true })
  @IsArray()
  @ArrayMaxSize(100)
  @ArrayUnique()
  @IsString({ each: true })
  @Length(1, 200, { each: true })
  required_evidence!: string[];

  @ApiProperty({ minLength: 1, maxLength: 200 })
  @IsString()
  @Length(1, 200)
  notice_ref!: string;

  @ApiProperty({ minLength: 1, maxLength: 200 })
  @IsString()
  @Length(1, 200)
  appeal_ref!: string;
}

export class ProgressionPolicyApprovalDto extends ProgressionPolicyRecordDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({
    format: 'uuid',
    nullable: true,
    type: String,
    description:
      'The approved version this one replaces; null when the school has none',
  })
  @ValidateIf((body: ProgressionPolicyApprovalDto) => {
    return body.base_version_id !== null;
  })
  @IsUUID()
  base_version_id!: string | null;
}

export class ProgressionPolicyListQueryDto {
  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 50 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  @ApiPropertyOptional({
    minimum: 1,
    maximum: 2147483647,
    description: 'next_cursor of the previous page',
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(2147483647)
  cursor?: number;
}

export class ProgressionPolicyViewDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty() version!: number;
  @ApiProperty({ enum: STATUSES }) status!: (typeof STATUSES)[number];
  @ApiProperty({ format: 'date' }) effective_from!: string;
  @ApiProperty({ format: 'date', nullable: true, type: String })
  effective_to!: string | null;
  @ApiProperty() rule_ref!: string;
  @ApiProperty({ type: [String], maxItems: 100 })
  required_evidence!: string[];
  @ApiProperty({ nullable: true, type: String }) notice_ref!: string | null;
  @ApiProperty({ nullable: true, type: String }) appeal_ref!: string | null;
}

export class ProgressionPolicyPageDto {
  /** INV-VERIFY-202: cursor paged by version number over live rows. */
  @ApiProperty({ enum: ['LIVE_KEYSET'] })
  pagination!: 'LIVE_KEYSET';

  @ApiProperty({ type: [ProgressionPolicyViewDto], maxItems: 100 })
  data!: ProgressionPolicyViewDto[];
  @ApiProperty({ nullable: true, type: Number })
  next_cursor!: number | null;
  @ApiProperty({ description: 'True when no further page exists' })
  complete!: boolean;
}
