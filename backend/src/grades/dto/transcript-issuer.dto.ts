import { ApiProperty } from '@nestjs/swagger';
import {
  ArrayMaxSize,
  ArrayUnique,
  IsArray,
  IsIn,
  IsString,
  IsUUID,
  MaxLength,
  MinLength,
} from 'class-validator';
import { TRANSCRIPT_FIELD_CATALOGUE } from '../transcript-minimization.helper';

/** FR-011: approve the field allowlist one issuer may receive. */
export class ApproveIssuerSchemaDto {
  @ApiProperty({ format: 'uuid', description: 'Client idempotency key' })
  @IsUUID('4')
  intent_id!: string;

  @ApiProperty({
    maxLength: 100,
    description: 'Approved transcript issuer identifier',
  })
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  issuer_id!: string;

  @ApiProperty({
    type: [String],
    description:
      'Fields this issuer may receive. Must come from the closed transcript catalogue: learner_name, student_number, programme_name, courses, credits_earned, cumulative_gpa, completion_status, issue_date.',
  })
  @IsArray()
  @ArrayUnique()
  @ArrayMaxSize(8)
  @IsIn([...TRANSCRIPT_FIELD_CATALOGUE], { each: true })
  allowed_fields!: string[];
}

/** FR-011: request a minimized transcript document for one student and issuer. */
export class MinimizedTranscriptDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  student_id!: string;

  @ApiProperty({ maxLength: 100 })
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  issuer_id!: string;

  @ApiProperty({
    type: [String],
    description:
      'Fields the issuer asked for. Fields the approved schema does not allow are omitted and named.',
  })
  @IsArray()
  @ArrayUnique()
  @ArrayMaxSize(16)
  @IsString({ each: true })
  requested_fields!: string[];
}
