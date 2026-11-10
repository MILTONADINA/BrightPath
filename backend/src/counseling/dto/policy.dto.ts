import { ApiProperty } from '@nestjs/swagger';
import {
  ArrayMaxSize,
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';

export const POLICY_BASES_MAX = 50;
export const POLICY_APPROVAL_REF_MAX_LENGTH = 120;

/**
 * A staff draft of the counseling policy values (LB-08). The lawful bases are
 * codes the competent authority supplies; the draft carries no default and is
 * not in force until a holder of the publish capability publishes it.
 */
export class CreateCounselingPolicyDraftDto {
  @ApiProperty({ format: 'uuid', description: 'School the policy governs' })
  @IsUUID()
  organization_id!: string;

  @ApiProperty({
    type: [String],
    minItems: 1,
    maxItems: POLICY_BASES_MAX,
    description: 'Lawful-basis codes the policy lists (no default)',
  })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(POLICY_BASES_MAX)
  @ArrayUnique()
  @IsString({ each: true })
  @Matches(/^[a-z][a-z0-9_]{0,39}$/, { each: true })
  lawful_bases!: string[];

  @ApiProperty({
    description:
      'Whether the disclosure requester and authorizer must be different people',
  })
  @IsBoolean()
  separation_of_duty_required!: boolean;

  @ApiProperty({ format: 'uuid', description: 'Request intent' })
  @IsUUID()
  intent_id!: string;
}

/** Publishing a draft: the competent authority's approval reference is required. */
export class PublishPolicyDraftDto {
  @ApiProperty({
    maxLength: POLICY_APPROVAL_REF_MAX_LENGTH,
    description:
      'Reference to the competent authority decision approving the draft',
  })
  @IsString()
  @MinLength(1)
  @MaxLength(POLICY_APPROVAL_REF_MAX_LENGTH)
  approved_by_ref!: string;

  @ApiProperty({ format: 'uuid', description: 'Publish intent' })
  @IsUUID()
  intent_id!: string;
}

export class PolicyDraftDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ example: 'DRAFT' })
  state!: string;
}

export class PolicyVersionDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  version!: number;

  @ApiProperty({ type: [String] })
  lawful_bases!: string[];

  @ApiProperty()
  separation_of_duty_required!: boolean;

  @ApiProperty()
  approved_by_ref!: string;
}
