import { IsBoolean, IsIn, IsUUID } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

const CONFLICT_CHECK_ROLES = [
  'investigator',
  'decision_maker',
  'appeal_reviewer',
  'executor',
  'protective_reviewer',
] as const;

/**
 * FR-009 / FR-013: records one conflict-register check of a named person for a
 * case and role. The checker is the authenticated actor; conflict_declared is
 * the person's declared conflict, and an absent declaration is not "no conflict".
 */
export class RecordConflictCheckDto {
  @ApiProperty({ description: 'Behavior incident (case) id', format: 'uuid' })
  @IsUUID()
  incident_id!: string;

  @ApiProperty({
    description: 'Person being checked (a current user of the same school)',
    format: 'uuid',
  })
  @IsUUID()
  person_user_id!: string;

  @ApiProperty({
    description: 'Role the check covers',
    enum: CONFLICT_CHECK_ROLES,
  })
  @IsIn(CONFLICT_CHECK_ROLES)
  role!: (typeof CONFLICT_CHECK_ROLES)[number];

  @ApiProperty({
    description: 'True when the person declares a conflict for this case',
  })
  @IsBoolean()
  conflict_declared!: boolean;

  @ApiProperty({
    description: 'Client intent identity; a replay returns the first check',
    format: 'uuid',
  })
  @IsUUID()
  intent_id!: string;
}
