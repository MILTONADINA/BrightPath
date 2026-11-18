import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

/**
 * FR-009 / BP-BLUEPRINT-0508-001: body shared by the correct, drop and withdraw
 * transitions. Each route is one distinct, idempotent, versioned transition.
 */
export class RegistrationTransitionDto {
  @ApiProperty({ description: 'Idempotency key for this transition intent' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(128)
  intent_id!: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  student_id!: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  academic_year_id!: string;

  @ApiProperty({ minimum: 1, maximum: 20 })
  @IsInt()
  @Min(1)
  @Max(20)
  semester!: number;

  @ApiProperty({
    maximum: 2147483647,
    minimum: 0,
    description:
      'Registration version the caller based this transition on (aggregates plus transitions for the learner, year and semester)',
  })
  @IsInt()
  @Min(0)
  @Max(2147483647)
  base_version!: number;

  @ApiProperty({
    format: 'uuid',
    description: 'Offering acted on (drop, withdraw) or given up (correct)',
  })
  @IsUUID()
  offering_id!: string;

  @ApiPropertyOptional({
    format: 'uuid',
    description: 'Replacement offering; required for correct only',
  })
  @IsOptional()
  @IsUUID()
  target_offering_id?: string;

  @ApiProperty({
    maximum: 2147483647,
    minimum: 0,
    description:
      'Enrolled count the caller observed on the offering the transition acts on (the target for correct). A later change refuses the transition; it is a staleness token, never an authority input.',
  })
  @IsInt()
  @Min(0)
  @Max(2147483647)
  capacity_version!: number;
}

/**
 * FR-009 / BP-BLUEPRINT-0508-001: body of the drop and swap transitions. It adds
 * the optional late permission that lets a post-deadline drop or swap proceed
 * under the exact published override policy that permission names. Add,
 * correct and withdraw keep the plain body and never take a late permission.
 */
export class TertiaryRegistrationLateTransitionDto extends RegistrationTransitionDto {
  @ApiPropertyOptional({
    format: 'uuid',
    nullable: true,
    description:
      'Approved late permission or accommodation bound to this learner, offering, swap target and transition kind. Honoured only after the add/drop deadline together with a published override policy; otherwise the request is refused.',
  })
  @IsOptional()
  @IsUUID()
  late_permission_id?: string;
}

/** FR-009: the exact late override applied to a post-deadline drop or swap. */
export class TertiaryRegistrationLateOverrideResultDto {
  @ApiProperty({ format: 'uuid' })
  permission_id!: string;

  @ApiProperty({ description: 'Published override policy version applied' })
  policy_version!: number;

  @ApiProperty({ type: String, nullable: true })
  academic_notation!: string | null;

  @ApiProperty({
    type: String,
    nullable: true,
    enum: ['pending', 'not_required'],
    description: 'Notice decision, recorded separately from the transition',
  })
  notice_decision!: string | null;

  @ApiProperty({
    type: String,
    nullable: true,
    enum: ['pending', 'not_required'],
    description: 'Refund decision, recorded separately; no money is applied',
  })
  refund_decision!: string | null;
}

/** FR-009: load per declared load kind before and after the transition. */
export class TertiaryRegistrationLoadConsequenceDto {
  @ApiProperty({ description: 'Declared load kind named by the school policy' })
  kind!: string;

  @ApiProperty({ type: Number, nullable: true })
  limit!: number | null;

  @ApiProperty()
  before!: number;

  @ApiProperty()
  after!: number;

  @ApiProperty({
    description:
      'False when a course involved declares no unit for this load kind',
  })
  decided!: boolean;
}

/** FR-009..FR-014: result of one applied or replayed registration transition. */
export class TertiaryRegistrationTransitionResultDto {
  @ApiProperty({ enum: ['applied', 'replayed'] })
  status!: 'applied' | 'replayed';

  @ApiProperty({
    description: 'Stable transition identity; a retry returns the same one',
  })
  transition_id!: string;

  @ApiProperty({ enum: ['add', 'correct', 'drop', 'swap', 'withdraw'] })
  kind!: string;

  @ApiProperty({ format: 'uuid' })
  offering_id!: string;

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  target_offering_id!: string | null;

  @ApiProperty({ description: 'Registration version after the transition' })
  membership_version!: number;

  @ApiProperty({
    type: TertiaryRegistrationLateOverrideResultDto,
    nullable: true,
  })
  late_override!: TertiaryRegistrationLateOverrideResultDto | null;

  @ApiProperty({
    type: [TertiaryRegistrationLoadConsequenceDto],
    nullable: true,
    description:
      'Revalidated load consequence when the transition applied; null on a replay',
  })
  load_consequence!: TertiaryRegistrationLoadConsequenceDto[] | null;
}
