import {
  IsBoolean,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  Validate,
  ValidatorConstraint,
  type ValidatorConstraintInterface,
  type ValidationArguments,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

/**
 * Cross-field guard: a band with min_score > max_score is domain-impossible —
 * the range (score >= min && score <= max) can never match, so students in that
 * range render with no/incorrect letter grade. Reject it at the ValidationPipe.
 */
@ValidatorConstraint({ name: 'minScoreNotAboveMax', async: false })
class MinScoreNotAboveMax implements ValidatorConstraintInterface {
  validate(_value: unknown, args: ValidationArguments): boolean {
    const o = args.object as GradeScaleBandDto;
    return o.min_score <= o.max_score;
  }
  defaultMessage(): string {
    return 'min_score must not exceed max_score';
  }
}

/**
 * Single grade band posted by the setup wizard to POST /grade-scale-settings.
 * tenant_id / school_id present in the body are ignored — tenant comes from JWT.
 */
export class GradeScaleBandDto {
  @ApiProperty({ description: 'Grade label (e.g. A, B+)' })
  /**
   * Capped at the width of the column the label ends up IN.
   *
   * `grades.letter_grade` is `@db.VarChar(5)` (model grades; baseline
   * "letter_grade" VARCHAR(5), never widened by applied-ddl — the one
   * VARCHAR(20) widening in applied-ddl is on assignment_submissions, a
   * different table). A configured band label is written there verbatim by
   * THREE server-derived paths — grades-crud create, grades-update-data and
   * grades-import — none of which clamps it. Accepting a 20-character label at
   * setup therefore bought a tenant a scale that made every teacher's grade
   * save fail at the column, long after the person who configured it had gone.
   *
   * Rejecting the unstorable scale HERE, once, with a clear 400, is the honest
   * place to fail. Raising this back to 20 requires first widening
   * public.grades.letter_grade (and term_grade_summaries.letter_grade) — an
   * owner-applied migration — and raising CreateGradeDto/SyncPushGradeDto to
   * match. All of those numbers must move together.
   */
  @IsString()
  @MaxLength(5)
  grade!: string;

  @ApiProperty({ description: 'Minimum score for this band' })
  @IsNumber()
  @Min(0)
  @Max(100)
  @Validate(MinScoreNotAboveMax)
  min_score!: number;

  @ApiProperty({ description: 'Maximum score for this band' })
  @IsNumber()
  @Min(0)
  @Max(100)
  max_score!: number;

  @ApiProperty({ description: 'Points awarded for this band' })
  @IsNumber()
  @Min(0)
  @Max(100)
  points!: number;

  @ApiPropertyOptional({ description: 'Description of the band' })
  @IsString()
  @IsOptional()
  @MaxLength(255)
  description?: string;

  @ApiPropertyOptional({ description: 'Whether the band is active' })
  @IsBoolean()
  @IsOptional()
  is_active?: boolean;
}
