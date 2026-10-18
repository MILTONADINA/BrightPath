import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class GradeScaleItemDto {
  @ApiProperty({ description: 'Grade label (e.g. A, B+, Fail)' })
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

  @ApiProperty({ description: 'Minimum score for this grade band (0-100)' })
  @IsNumber()
  @Min(0)
  @Max(100)
  min_score!: number;

  @ApiProperty({ description: 'Maximum score for this grade band (0-100)' })
  @IsNumber()
  @Min(0)
  @Max(100)
  max_score!: number;

  @ApiProperty({ description: 'Points awarded for this grade' })
  @IsNumber()
  @Min(0)
  @Max(100)
  points!: number;

  @ApiPropertyOptional({ description: 'Description of the grade band' })
  @IsString()
  @IsOptional()
  @MaxLength(255)
  description?: string;

  @ApiPropertyOptional({ description: 'Whether the band is active' })
  @IsBoolean()
  @IsOptional()
  is_active?: boolean;
}

export class SaveScaleSettingsDto {
  @ApiProperty({
    type: [GradeScaleItemDto],
    description: 'Grade scale bands (max 100)',
  })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(100)
  @ValidateNested({ each: true })
  @Type(() => GradeScaleItemDto)
  settings!: GradeScaleItemDto[];
}
