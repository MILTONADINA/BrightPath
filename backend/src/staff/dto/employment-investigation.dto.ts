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
