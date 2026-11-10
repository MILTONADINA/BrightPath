import { ApiProperty } from '@nestjs/swagger';
import { IsString, IsUUID, Length } from 'class-validator';

/**
 * FR-002 / LB-07: publish a new version of the school's consent/assent policy.
 * The body carries only a reference to the approved policy record; the policy
 * content is never supplied or invented by the platform.
 */
export class PublishConsentPolicyDto {
  @ApiProperty({ description: 'School (organization) the policy governs' })
  @IsUUID()
  organization_id!: string;

  @ApiProperty({
    description: 'Reference to the approved consent/assent policy record',
    minLength: 1,
    maxLength: 200,
  })
  @IsString()
  @Length(1, 200)
  policy_ref!: string;

  @ApiProperty({ description: 'Client intent id for idempotent publication' })
  @IsUUID()
  intent_id!: string;
}
