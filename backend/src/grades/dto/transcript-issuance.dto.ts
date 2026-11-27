import { ApiProperty } from '@nestjs/swagger';
import {
  ArrayMaxSize,
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsIn,
  IsString,
  IsUUID,
  MaxLength,
  MinLength,
} from 'class-validator';
import { TRANSCRIPT_FIELD_CATALOGUE } from '../transcript-minimization.helper';

/**
 * FR-018 (BP-BLUEPRINT-0588-001): issue an official transcript. The body names only the
 * issuer and the fields requested; the document, its bytes and its digest are built by
 * NestJS. Any client-supplied document field is rejected by the whitelist.
 */
export class IssueTranscriptDto {
  @ApiProperty({ format: 'uuid', description: 'Client idempotency key' })
  @IsUUID('4')
  intent_id!: string;

  @ApiProperty({
    maxLength: 100,
    description: 'Configured transcript issuer identifier',
  })
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  issuer_id!: string;

  @ApiProperty({
    type: [String],
    description:
      'Fields to include; must be permitted by the issuer approved schema. Closed catalogue: learner_name, student_number, programme_name, courses, credits_earned, cumulative_gpa, completion_status, issue_date.',
  })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(8)
  @ArrayUnique()
  @IsIn([...TRANSCRIPT_FIELD_CATALOGUE], { each: true })
  requested_fields!: string[];
}
