import { ApiProperty } from '@nestjs/swagger';
import { IsBoolean, IsInt, Max, Min, ValidateIf } from 'class-validator';

/** D3/LB-07: explicit school values, not server-applied defaults. */
export class AcademicPublicationPolicyDraftDto {
  @ApiProperty({ example: false })
  @IsBoolean()
  moderation_required!: boolean;

  @ApiProperty({ example: false })
  @IsBoolean()
  appeal_enabled!: boolean;

  @ApiProperty({ type: Number, nullable: true, example: null })
  @ValidateIf((_object, value: unknown) => value !== null)
  @IsInt()
  @Min(1)
  @Max(2147483647)
  appeal_window_days!: number | null;

  @ApiProperty({ type: Number, nullable: true, example: null })
  @ValidateIf((_object, value: unknown) => value !== null)
  @IsInt()
  @Min(0)
  @Max(2147483647)
  appeal_evidence_minimum!: number | null;

  @ApiProperty({ example: false })
  @IsBoolean()
  bulk_attendance_enabled!: boolean;

  @ApiProperty({ example: false })
  @IsBoolean()
  bulk_grade_draft_enabled!: boolean;
}
