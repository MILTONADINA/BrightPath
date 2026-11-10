import { ApiProperty } from '@nestjs/swagger';
import { IsObject, IsUUID } from 'class-validator';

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
  fields!: Record<string, unknown>;
}
