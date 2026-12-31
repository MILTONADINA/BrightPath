import { CanonicalUuid } from '../../common/validation/canonical-uuid';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsDateString,
  IsIn,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
  ValidateIf,
} from 'class-validator';
import { HasSinglePartName } from '../../common/ux/single-part-name.decorator';

export const LEARNER_ONBOARD_MODES = ['validate', 'commit'] as const;
export type LearnerOnboardMode = (typeof LEARNER_ONBOARD_MODES)[number];

/**
 * Body for POST /schools/{organizationId}/learner-onboarding (BP-LEARNER-ONBOARD-001, LB-06-F01 Path 1).
 *
 * Minimum data only (LB-06-F01 constraint 3): name, school learner number, period
 * (derived from the cohort version), cohort and the effective date. No national id,
 * health, photo, address, guardian, payer, login or notification field exists in this
 * contract, and nothing historical is imported (constraint 4). Tenant and actor come
 * from the session and the school from the path (checked by SchoolCapabilityGuard and
 * the service granted-school check), never the body. `mode=validate` is the no-effect validation pass;
 * `mode=commit` carries the intent id and is idempotent (constraint 2).
 *
 * Date of birth and sex are not fields of this contract (PROFILE-R2 Q27: no LB-08 matrix
 * requires them). The global ValidationPipe runs with forbidNonWhitelisted, so a request
 * carrying either is refused by field name, never silently dropped.
 */
export class LearnerOnboardDto {
  @ApiProperty({
    enum: LEARNER_ONBOARD_MODES,
    description:
      'validate: report the outcome and every refusal with no effect; commit: create the learner record (no membership)',
  })
  @IsIn(LEARNER_ONBOARD_MODES)
  mode!: LearnerOnboardMode;

  @ApiProperty({
    description:
      'School learner number: the unique key. A name-only match never merges two learners.',
    example: 'ADM-2027-0001',
    maxLength: 100,
  })
  @IsString()
  @Matches(/\S/, { message: 'learner_number must not be blank' })
  @MaxLength(100)
  learner_number!: string;

  @ApiProperty({
    description: 'Given name. May be empty only when last_name is given.',
    maxLength: 100,
  })
  @IsString()
  @MaxLength(100)
  @HasSinglePartName({
    mode: 'create',
    given: 'first_name',
    family: 'last_name',
  })
  first_name!: string;

  @ApiPropertyOptional({ maxLength: 100 })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  middle_name?: string;

  @ApiProperty({
    description: 'Family name. May be empty only when first_name is given.',
    maxLength: 100,
  })
  @IsString()
  @MaxLength(100)
  last_name!: string;

  @ApiProperty({
    description:
      'Published cohort version; the academic period is derived from it',
    format: 'uuid',
  })
  @CanonicalUuid()
  @IsUUID()
  cohort_version_id!: string;

  @ApiProperty({
    description:
      'Effective date of the membership (local calendar date, YYYY-MM-DD)',
    example: '2027-01-11',
  })
  @IsDateString({ strict: true })
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  effective_from!: string;

  @ApiPropertyOptional({
    description:
      'Required when mode=commit. A retry with the same intent returns the same outcome with no second effect; reuse for different content is refused.',
    format: 'uuid',
  })
  @ValidateIf(
    (dto: LearnerOnboardDto) =>
      dto.mode === 'commit' || dto.intent_id !== undefined,
  )
  @CanonicalUuid()
  @IsUUID()
  intent_id?: string;
}
