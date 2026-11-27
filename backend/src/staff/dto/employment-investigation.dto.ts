import { IsIn, IsString, IsUUID, Length } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import {
  EVIDENCE_ITEM_KINDS,
  type EvidenceItemKind,
} from '../employment-investigation.rules';

/** Open an investigation on a routed complaint (feature-16 FR-011). */
export class OpenEmploymentInvestigationDto {
  @ApiProperty({
    description:
      'Client-generated intent id; a replay returns the same investigation',
  })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ description: 'Employee whose conduct is investigated' })
  @IsUUID()
  subject_staff_id!: string;

  @ApiProperty({
    description:
      'Conflict-checked investigator; must not be the subject or the complainant',
  })
  @IsUUID()
  investigator_staff_id!: string;
}

/**
 * Record one attributable item: evidence, the employee's response or an accommodation.
 * Only opaque references are accepted; no evidence or allegation text (FR-023).
 */
export class RecordEvidenceItemDto {
  @ApiProperty({
    description: 'Client-generated intent id; a replay returns the same item',
  })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ enum: EVIDENCE_ITEM_KINDS })
  @IsIn(EVIDENCE_ITEM_KINDS)
  item_kind!: EvidenceItemKind;

  @ApiProperty({
    description: 'Reference to the evidence version',
    maxLength: 200,
  })
  @IsString()
  @Length(1, 200)
  evidence_version_ref!: string;

  @ApiProperty({
    description: 'Reference to where the item came from (provenance)',
    maxLength: 200,
  })
  @IsString()
  @Length(1, 200)
  provenance_ref!: string;
}

/**
 * Mark an investigation complete (feature-16 US-16.2). The body has no outcome, finding,
 * score or category field: completing an investigation can never create a finding
 * (FR-009). Whitelisted validation rejects any such field.
 */
export class CompleteEmploymentInvestigationDto {
  @ApiProperty({
    description:
      'Client-generated intent id; a replay returns the same completion',
  })
  @IsUUID()
  intent_id!: string;
}

/** The stored completion of one investigation. Carries counts only, no evidence text. */
export class EmploymentInvestigationCompletionRecordDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'uuid' })
  investigation_id!: string;

  @ApiProperty({ enum: ['completed'] })
  status!: 'completed';

  @ApiProperty({ format: 'uuid' })
  investigator_staff_id!: string;

  @ApiProperty({ format: 'uuid' })
  completed_by!: string;

  @ApiProperty({ minimum: 0 })
  evidence_item_count!: number;

  @ApiProperty({
    minimum: 0,
    description:
      "Employee's permitted responses attributable to this investigation",
  })
  employee_response_count!: number;

  @ApiProperty({
    minimum: 0,
    description: 'Accommodation records attributable to this investigation',
  })
  accommodation_count!: number;

  @ApiProperty({ type: String, format: 'date-time' })
  completed_at!: Date;
}
