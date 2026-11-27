import { ApiProperty } from '@nestjs/swagger';
import {
  IsBoolean,
  IsDateString,
  IsIn,
  IsNotEmpty,
  IsObject,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
} from 'class-validator';
import {
  CAPTURE_METHOD_EVIDENCE_KINDS,
  TERTIARY_BOUNDARY_CASES,
} from '../../common/graph-tertiary-attendance-decisions-policy-helper';

/** Capture-method and operation names: lower-case dotted/underscored labels. */
export const TERTIARY_LABEL_PATTERN = /^[a-z][a-z0-9_.-]{1,99}$/;

export class TertiaryRecordCaptureMethodEvidenceDto {
  @ApiProperty({ format: 'uuid' }) @IsUUID() intent_id!: string;

  @ApiProperty({ enum: CAPTURE_METHOD_EVIDENCE_KINDS })
  @IsIn(CAPTURE_METHOD_EVIDENCE_KINDS as unknown as string[])
  evidence_kind!: (typeof CAPTURE_METHOD_EVIDENCE_KINDS)[number];

  @ApiProperty({
    description:
      'False for a claim that was not measured (marketing, device presence)',
  })
  @IsBoolean()
  measured!: boolean;

  @ApiProperty({
    type: 'object',
    additionalProperties: true,
    description: 'The measured values as reported',
  })
  @IsObject()
  measurement!: Record<string, unknown>;

  @ApiProperty({ maxLength: 500 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  evidence_ref!: string;

  @ApiProperty({ format: 'date-time' }) @IsDateString() measured_at!: string;
  @ApiProperty({ format: 'date-time' }) @IsDateString() expires_at!: string;
}

export class TertiaryCaptureMethodActivationViewDto {
  @ApiProperty() method!: string;
  @ApiProperty() activatable!: boolean;
  @ApiProperty({ enum: CAPTURE_METHOD_EVIDENCE_KINDS, isArray: true })
  missing!: string[];
  @ApiProperty({ enum: CAPTURE_METHOD_EVIDENCE_KINDS, isArray: true })
  stale!: string[];
  @ApiProperty({
    description: 'The approved accessible non-biometric path is always kept',
  })
  accessible_path_preserved!: true;
}

export class TertiaryEvidenceRecordedDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'date-time' }) created_at!: string;
}

export class TertiaryRecordBoundaryCaseDto {
  @ApiProperty({ format: 'uuid' }) @IsUUID() intent_id!: string;

  @ApiProperty({ description: 'Operation label the case protects' })
  @Matches(TERTIARY_LABEL_PATTERN)
  operation!: string;

  @ApiProperty({ enum: TERTIARY_BOUNDARY_CASES })
  @IsIn(TERTIARY_BOUNDARY_CASES as unknown as string[])
  case_name!: (typeof TERTIARY_BOUNDARY_CASES)[number];

  @ApiProperty() @IsBoolean() passed!: boolean;

  @ApiProperty({ maxLength: 1000 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(1000)
  expected_result!: string;

  @ApiProperty({ maxLength: 1000 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(1000)
  safe_signal!: string;

  @ApiProperty({ maxLength: 1000 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(1000)
  containment!: string;

  @ApiProperty({ maxLength: 1000 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(1000)
  recovery!: string;

  @ApiProperty({
    maxLength: 500,
    description: 'Independent evidence; a rendered view is never proof',
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  evidence_ref!: string;
}

export class TertiaryBoundaryCompletenessViewDto {
  @ApiProperty() operation!: string;
  @ApiProperty() complete!: boolean;
  @ApiProperty({ enum: TERTIARY_BOUNDARY_CASES, isArray: true })
  missing!: string[];
}
