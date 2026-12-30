import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { LMS_SUBMISSION_FORMATS } from '../lms-submission-format.constants';
import { LMS_FILE_CATEGORIES } from '../lms-assignment-policy.helper';

/** Longest closed-vocabulary file category (the policy helper refuses others). */
const FILE_CATEGORY_MAX_LENGTH = Math.max(
  ...LMS_FILE_CATEGORIES.map((c) => c.length),
);

const SCORE_DECIMAL = /^\d{1,6}(\.\d{1,6})?$/;
const LOCAL_DATETIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/;

/** File policy a file_upload policy version carries (dormant while files are disabled). */
export class LmsAssignmentModelFilePolicyDto {
  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  @MaxLength(FILE_CATEGORY_MAX_LENGTH, { each: true })
  @ArrayMaxSize(20)
  allowed_categories?: string[];

  @ApiPropertyOptional()
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(2147483647)
  max_files?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(2147483647)
  max_bytes?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  accessibility_text_required?: boolean;

  @ApiPropertyOptional({ enum: ['reserved_upload'] })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  transfer_mode?: string;
}

/** The policy inputs; every one is optional here so a missing one is a 422 list entry. */
export class LmsAssignmentModelPolicyFieldsDto {
  @ApiPropertyOptional({ description: 'Decimal string, never a JSON number.' })
  @IsOptional()
  @IsString()
  @Matches(SCORE_DECIMAL)
  max_score?: string;

  @ApiPropertyOptional({ maxLength: 50 })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  score_unit?: string;

  @ApiPropertyOptional({ minimum: 0, maximum: 3 })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(3)
  score_precision?: number;

  @ApiPropertyOptional({ example: '2026-11-20T14:00' })
  @IsOptional()
  @IsString()
  @Matches(LOCAL_DATETIME)
  due_local?: string;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  component_ref?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @Matches(SCORE_DECIMAL)
  component_weight?: string;

  @ApiPropertyOptional({ minimum: 1, maximum: 50000 })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(2147483647)
  text_max_chars?: number;

  @ApiPropertyOptional({ minimum: 1, maximum: 20 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(20)
  attempts_allowed?: number;

  @ApiPropertyOptional({ type: LmsAssignmentModelFilePolicyDto })
  @IsOptional()
  @ValidateNested()
  @Type(() => LmsAssignmentModelFilePolicyDto)
  file_policy?: LmsAssignmentModelFilePolicyDto;

  @ApiPropertyOptional({
    format: 'uuid',
    description: 'Opaque id of an lms_accommodation_partitions row (FR-004).',
  })
  @IsOptional()
  @IsUUID()
  accommodation_rule_ref?: string;

  @ApiPropertyOptional({ maxLength: 200 })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  extension_rule_ref?: string;

  @ApiPropertyOptional({
    maxLength: 200,
    description: "The school's rule, or the explicit value 'none' (LB-07).",
  })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  lateness_rule_ref?: string;

  @ApiPropertyOptional({ maxLength: 200 })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  correction_rule_ref?: string;

  @ApiPropertyOptional({ maxLength: 200 })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  appeal_rule_ref?: string;
}

/** Body for POST /lms/assignments/:id/publish. */
export class LmsAssignmentModelPublishDto extends LmsAssignmentModelPolicyFieldsDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({
    maximum: 2147483647,
    minimum: 1,
    description: 'The draft assignment_version.',
  })
  @IsInt()
  @Min(1)
  @Max(2147483647)
  base_version!: number;

  @ApiPropertyOptional({ enum: LMS_SUBMISSION_FORMATS })
  @IsOptional()
  @IsIn([...LMS_SUBMISSION_FORMATS])
  submission_format?: (typeof LMS_SUBMISSION_FORMATS)[number];
}

/** Body for POST /lms/assignments/:id/extensions (a reasoned superseding version). */
export class LmsAssignmentModelExtensionDto extends LmsAssignmentModelPolicyFieldsDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ maximum: 2147483647, minimum: 1 })
  @IsInt()
  @Min(1)
  @Max(2147483647)
  base_version!: number;

  @ApiProperty({ enum: ['extension', 'correction'] })
  @IsIn(['extension', 'correction'])
  kind!: 'extension' | 'correction';

  @ApiProperty({ minLength: 1, maxLength: 500 })
  @IsString()
  @MinLength(1)
  @MaxLength(500)
  reason!: string;
}

/**
 * The payload members. Their types are checked by the payload rule so a wrong-type,
 * empty or competing payload answers the typed SUBMISSION_PAYLOAD_INVALID, not a generic
 * validation error.
 */
export class LmsAssignmentModelPayloadDto {
  @ApiPropertyOptional({ description: 'Plain text, no HTML.' })
  @IsOptional()
  text?: unknown;

  @ApiPropertyOptional({
    description: 'Absolute https URL, at most 2048 characters.',
  })
  @IsOptional()
  link?: unknown;

  @ApiPropertyOptional({
    description: 'Opaque BrightPath file id, never a URL.',
  })
  @IsOptional()
  file_id?: unknown;
}

/** Body for POST /lms/assignments/:id/attempts (create or continue a draft). */
export class LmsAssignmentModelAttemptDto extends LmsAssignmentModelPayloadDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  intent_id!: string;
}

/** Body for POST /lms/assignments/:id/submit. */
export class LmsAssignmentModelSubmitDto extends LmsAssignmentModelPayloadDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  intent_id!: string;

  @ApiPropertyOptional({
    format: 'uuid',
    description: 'A draft attempt to submit; omitted to open a new attempt.',
  })
  @IsOptional()
  @IsUUID()
  attempt_id?: string;

  @ApiPropertyOptional({
    description:
      'When the work was captured on the device. Retained beside, never instead of, the server receipt time.',
  })
  @IsOptional()
  client_captured_at?: unknown;
}

/** Body for POST /lms/assignments/:id/attempts/:attemptId/withdraw. */
export class LmsAssignmentModelWithdrawDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ minLength: 1, maxLength: 500 })
  @IsString()
  @MinLength(1)
  @MaxLength(500)
  reason!: string;
}

/** Keyset page query (default 25, at most 100). */
export class LmsAssignmentModelPageQueryDto {
  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 25 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  @ApiPropertyOptional({ description: 'Opaque cursor from the previous page.' })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  cursor?: string;
}

/** Body for POST /lms/assignments/:id/lateness/:factId/consequence. */
export class LmsAssignmentModelConsequenceDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ enum: ['none', 'deduction'] })
  @IsIn(['none', 'deduction'])
  decision!: 'none' | 'deduction';

  @ApiPropertyOptional({
    description: 'Decimal string points; required for a deduction.',
  })
  @IsOptional()
  @IsString()
  @Matches(SCORE_DECIMAL)
  deduction_points?: string;

  @ApiProperty({ minLength: 1, maxLength: 500 })
  @IsString()
  @MinLength(1)
  @MaxLength(500)
  reason!: string;
}
