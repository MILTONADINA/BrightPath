import {
  ArrayMaxSize,
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsIn,
  IsUUID,
} from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import { EMPLOYMENT_APPEAL_OUTCOMES } from '../employment-appeal.rules';
import type { EmploymentAppealOutcome } from '../employment-appeal.rules';
import {
  EMPLOYMENT_RESTORATION_REMEDY_KINDS,
  type EmploymentRestorationRemedyKind,
} from './employment-restoration-remedy.dto';

/** Open an appeal against one attributable exit transition (feature-16 US-16.4). */
export class CreateEmploymentAppealDto {
  @ApiProperty({
    description: 'Client-generated intent id; a replay returns the same appeal',
  })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({
    description:
      'Employment transition being appealed (must belong to this staff member)',
  })
  @IsUUID()
  appealed_transition_id!: string;
}

/** Record the independent reviewer's outcome (feature-16 FR-002). */
export class ResolveEmploymentAppealDto {
  @ApiProperty({
    description:
      'Client-generated intent id; a replay returns the same resolution',
  })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ enum: EMPLOYMENT_APPEAL_OUTCOMES })
  @IsIn(EMPLOYMENT_APPEAL_OUTCOMES)
  outcome!: EmploymentAppealOutcome;
}

/**
 * Record the restoration for an upheld appeal (feature-16 FR-014): RestorationDto
 * {remedies[]}. Each named remedy becomes its own pending work item, reconciled
 * separately; none of them recreates a revoked grant or moves pay.
 */
export class CreateEmploymentRestorationDto {
  @ApiProperty({
    description:
      'Client-generated intent id; a replay returns the same restoration',
  })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({
    description:
      'Remedies to reconcile separately; each kind at most once. An access remedy never recreates a revoked grant; a payroll remedy records intent only',
    enum: EMPLOYMENT_RESTORATION_REMEDY_KINDS,
    isArray: true,
    minItems: 1,
    maxItems: EMPLOYMENT_RESTORATION_REMEDY_KINDS.length,
  })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(EMPLOYMENT_RESTORATION_REMEDY_KINDS.length)
  @ArrayUnique()
  @IsIn(EMPLOYMENT_RESTORATION_REMEDY_KINDS, { each: true })
  remedies!: EmploymentRestorationRemedyKind[];
}
