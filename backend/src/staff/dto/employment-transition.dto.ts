import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
  IsIn,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Matches,
} from 'class-validator';
import {
  EMPLOYMENT_TRANSITION_TYPES,
  type EmploymentTransitionType,
} from '../employment-transition.rules';

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const JURISDICTION = /^[A-Z]{2}(-[A-Z0-9]{1,6})?$/;

/** Record one attributable employment exit transition (feature-16 US-16.5). */
export class CreateEmploymentTransitionDto {
  @ApiProperty({
    enum: EMPLOYMENT_TRANSITION_TYPES,
    description:
      'Exit type. Dismissal, redundancy and transfer are not admitted by this endpoint.',
  })
  @IsIn(EMPLOYMENT_TRANSITION_TYPES)
  transition_type!: EmploymentTransitionType;

  @ApiProperty({
    description: 'Client-generated intent id; a replay returns the same record',
  })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({
    description: 'Effective date (YYYY-MM-DD)',
    example: '2026-12-31',
  })
  @Matches(ISO_DATE)
  effective_date!: string;

  @ApiProperty({
    description:
      'Jurisdiction code selecting the policy version (e.g. KE, NG-LA)',
    example: 'KE',
  })
  @Matches(JURISDICTION)
  jurisdiction!: string;

  @ApiProperty({
    description:
      'Opaque reference to the evidence record. Evidence text is never accepted.',
    maxLength: 200,
  })
  @IsString()
  @Length(1, 200)
  evidence_ref!: string;

  @ApiPropertyOptional({
    description:
      'Employee intent was verified (required for resignation and retirement)',
  })
  @IsOptional()
  @IsBoolean()
  verified_intent?: boolean;

  @ApiPropertyOptional({
    description:
      'Second authorized person verifying a death closure (must differ from the recorder)',
  })
  @IsOptional()
  @IsUUID()
  verified_by?: string;
}
