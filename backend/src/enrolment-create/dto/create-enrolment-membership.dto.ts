import { CanonicalUuid } from '../../common/validation/canonical-uuid';
import { ApiProperty } from '@nestjs/swagger';
import { IsDateString, IsUUID, Matches } from 'class-validator';

/**
 * Body for POST /enrolment-memberships (BP-ENROLMENT-CREATE-001, FR-021..FR-023).
 * Tenant and actor come from the JWT, never the body. organization_id is the
 * school the membership belongs to; every referenced row must match it.
 */
export class CreateEnrolmentMembershipDto {
  @ApiProperty({
    description: 'School (organization) the membership is created in',
    format: 'uuid',
  })
  @CanonicalUuid()
  @IsUUID()
  organization_id!: string;

  @ApiProperty({ description: 'Learner (student) id', format: 'uuid' })
  @CanonicalUuid()
  @IsUUID()
  learner_id!: string;

  @ApiProperty({
    description:
      'Published cohort version (academic period is derived from it)',
    format: 'uuid',
  })
  @CanonicalUuid()
  @IsUUID()
  cohort_version_id!: string;

  @ApiProperty({
    description:
      'Effective date of the membership (local calendar date, YYYY-MM-DD)',
    example: '2026-01-19',
  })
  @IsDateString({ strict: true })
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  effective_from!: string;

  @ApiProperty({
    description:
      'Authorized prerequisite record for this learner at this school',
    format: 'uuid',
  })
  @CanonicalUuid()
  @IsUUID()
  prerequisite_record_id!: string;

  @ApiProperty({
    description:
      'Client intent id. Replaying the same intent returns the same membership; reusing it for different content is refused.',
    format: 'uuid',
  })
  @CanonicalUuid()
  @IsUUID()
  intent_id!: string;
}
