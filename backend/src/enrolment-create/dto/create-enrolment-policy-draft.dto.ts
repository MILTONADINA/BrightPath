import { CanonicalUuid } from '../../common/validation/canonical-uuid';
import { ApiProperty } from '@nestjs/swagger';
import {
  ArrayMaxSize,
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsString,
  IsUUID,
  Matches,
} from 'class-validator';

/**
 * Body for POST /enrolment-prerequisite-policies (BP-ENROLMENT-CREATE-001,
 * LB-07-ACADEMIC). Drafts a new prerequisite-policy version. The kinds are the
 * school's own values; there is no default, so at least one kind is required.
 */
export class CreateEnrolmentPolicyDraftDto {
  @ApiProperty({
    description: 'School (organization) the policy version belongs to',
    format: 'uuid',
  })
  @CanonicalUuid()
  @IsUUID()
  organization_id!: string;

  @ApiProperty({
    description:
      'Prerequisite kinds that count as an authorized basis for enrolment (school-supplied; no default)',
    type: [String],
    example: ['ACCEPTED_OFFER'],
  })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(20)
  @ArrayUnique()
  @IsString({ each: true })
  @Matches(/^[A-Z][A-Z0-9_]{0,63}$/, { each: true })
  prerequisite_kinds!: string[];

  @ApiProperty({
    description:
      'Client intent id. A retry with the same intent returns the same draft; reusing it for different content is refused.',
    format: 'uuid',
  })
  @CanonicalUuid()
  @IsUUID()
  intent_id!: string;
}
