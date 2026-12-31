import { ApiProperty } from '@nestjs/swagger';
import { IsInt, IsObject, IsUUID, Max, Min } from 'class-validator';
import { IsApplicationFieldMap } from './recruitment-field-shape.validators';

/**
 * Submit one application against a PUBLISHED requisition (FR-011, FR-012).
 * `fields` is screened against the allowlist by the service; any other key is
 * refused before anything is persisted. No file bytes: only capability references.
 */
export class SubmitRecruitmentApplicationDto {
  @ApiProperty({
    format: 'uuid',
    description: 'Client intent id; a replay returns the same application.',
  })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({
    type: 'object',
    additionalProperties: true,
    description:
      'Allowlisted application fields only (full_name, contact_email, contact_phone, employment_history, qualifications, availability, cv_file_ref).',
  })
  @IsObject()
  @IsApplicationFieldMap()
  fields!: Record<string, unknown>;
}

/**
 * Correct an application by appending a version over the exact version the actor
 * saw (FR-011, FR-013). `fields` replaces the stored fields and is screened like
 * a submission; the superseded version is retained.
 */
export class CorrectRecruitmentApplicationDto {
  @ApiProperty({
    format: 'uuid',
    description:
      'Client intent id; a replay returns the same corrected application.',
  })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({
    maximum: 2147483647,
    minimum: 1,
    description:
      'The application version being corrected; a newer version refuses.',
  })
  @IsInt()
  @Min(1)
  @Max(2147483647)
  expected_version!: number;

  @ApiProperty({
    type: 'object',
    additionalProperties: true,
    description: 'The complete allowlisted fields of the corrected version.',
  })
  @IsObject()
  @IsApplicationFieldMap()
  fields!: Record<string, unknown>;
}

/** Record that the applicant withdrew; processing stops and nothing is deleted (FR-013). */
export class WithdrawRecruitmentApplicationDto {
  @ApiProperty({
    format: 'uuid',
    description: 'Client intent id; a replay returns the same withdrawal.',
  })
  @IsUUID()
  intent_id!: string;
}
