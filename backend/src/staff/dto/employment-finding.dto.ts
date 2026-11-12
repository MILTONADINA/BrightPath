import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsOptional, IsString, IsUUID, Length } from 'class-validator';
import {
  EMPLOYMENT_FINDING_OUTCOMES,
  type EmploymentFindingOutcome,
} from '../employment-finding.rules';

/**
 * Record a finding as a separate human act (feature-16 FR-009). The body has no field
 * for an investigation, a model score or an allegation: those cannot create a finding.
 */
export class CreateEmploymentFindingDto {
  @ApiProperty({
    description:
      'Client-generated intent id; a replay returns the same finding',
  })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ enum: EMPLOYMENT_FINDING_OUTCOMES })
  @IsIn(EMPLOYMENT_FINDING_OUTCOMES)
  outcome!: EmploymentFindingOutcome;

  @ApiProperty({
    description:
      'Reference to the specific evidence version relied on (no evidence text)',
    maxLength: 200,
  })
  @IsString()
  @Length(1, 200)
  evidence_version_ref!: string;

  @ApiProperty({
    description:
      'Reference to the notice given to the employee before the finding',
    maxLength: 200,
  })
  @IsString()
  @Length(1, 200)
  notice_ref!: string;

  @ApiPropertyOptional({ description: 'Complaint case this finding concerns' })
  @IsOptional()
  @IsUUID()
  complaint_id?: string;

  @ApiPropertyOptional({
    description:
      'Earlier finding for the same staff member that this correction supersedes',
  })
  @IsOptional()
  @IsUUID()
  supersedes_finding_id?: string;
}
