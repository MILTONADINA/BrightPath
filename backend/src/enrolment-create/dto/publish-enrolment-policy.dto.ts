import { CanonicalUuid } from '../../common/validation/canonical-uuid';
import { ApiProperty } from '@nestjs/swagger';
import { IsUUID } from 'class-validator';

/**
 * Body for POST /enrolment-prerequisite-policies/:id/publish. The version id is
 * the path parameter; the school and the publish intent are in the body.
 */
export class PublishEnrolmentPolicyDto {
  @ApiProperty({
    description: 'School (organization) the draft policy belongs to',
    format: 'uuid',
  })
  @CanonicalUuid()
  @IsUUID()
  organization_id!: string;

  @ApiProperty({
    description:
      'Client intent id for this publication. A retry with the same intent returns the same published version with no second effect.',
    format: 'uuid',
  })
  @CanonicalUuid()
  @IsUUID()
  intent_id!: string;
}
