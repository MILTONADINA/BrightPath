import { CanonicalUuid } from '../../common/validation/canonical-uuid';
import { ApiProperty } from '@nestjs/swagger';
import { IsUUID, Matches } from 'class-validator';

/**
 * Body for POST /enrolment-prerequisites (BP-ENROLMENT-CREATE-001, FR-021).
 * Authorizes one prerequisite record for one learner at one school. The kind
 * must be one the school's published policy names. Tenant and actor come from
 * the JWT. No application, score or offline field exists in this contract.
 */
export class CreateEnrolmentPrerequisiteDto {
  @ApiProperty({
    description: 'School (organization) the prerequisite is authorized for',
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
      'Prerequisite kind; must be one of the kinds in the school published policy',
    example: 'ACCEPTED_OFFER',
  })
  @Matches(/^[A-Z][A-Z0-9_]{0,63}$/)
  prerequisite_kind!: string;

  @ApiProperty({
    description:
      'Client intent id. A retry with the same intent returns the same record with no second authorization.',
    format: 'uuid',
  })
  @CanonicalUuid()
  @IsUUID()
  intent_id!: string;
}
