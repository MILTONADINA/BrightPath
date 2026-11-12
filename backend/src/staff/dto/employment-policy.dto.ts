import { ApiProperty } from '@nestjs/swagger';
import { IsIn, IsObject, IsUUID, Matches } from 'class-validator';
import {
  EMPLOYMENT_POLICY_KINDS,
  type EmploymentPolicyKind,
} from '../employment-transition.rules';

/**
 * Publish a new employment policy version for one school and jurisdiction
 * (feature-16 FR-022). Values are supplied by the competent authority; the
 * product seeds none, so a dependent transition stays refused until one exists.
 */
export class CreateEmploymentPolicyDto {
  @ApiProperty({ description: 'School (organization) the policy governs' })
  @IsUUID()
  organization_id!: string;

  @ApiProperty({ description: 'Jurisdiction code (e.g. KE, NG-LA)' })
  @Matches(/^[A-Z]{2}(-[A-Z0-9]{1,6})?$/)
  jurisdiction!: string;

  @ApiProperty({ enum: EMPLOYMENT_POLICY_KINDS })
  @IsIn(EMPLOYMENT_POLICY_KINDS)
  policy_kind!: EmploymentPolicyKind;

  @ApiProperty({ description: 'Effective-from date (YYYY-MM-DD)' })
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  effective_from!: string;

  @ApiProperty({
    description: 'Competent-authority rule values as a JSON object',
    type: 'object',
    additionalProperties: true,
  })
  @IsObject()
  rules!: Record<string, unknown>;
}
