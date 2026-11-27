import { ApiProperty } from '@nestjs/swagger';
import { IsIn, IsUUID, Matches } from 'class-validator';
import { ATTENDANCE_EXPORT_PURPOSES } from '../attendance-export-policy.helper';

/** Local calendar date, YYYY-MM-DD (never a timestamp, so no UTC shift). */
const LOCAL_DATE = /^\d{4}-\d{2}-\d{2}$/;

/** Generate one attendance export from one as-of cohort (FR-016). */
export class RecordBoundariesGenerateAttendanceExportDto {
  @ApiProperty({
    format: 'uuid',
    description: 'Client intent; a replay returns the same export',
  })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ format: 'uuid', description: 'classes.id of the cohort' })
  @IsUUID()
  cohort_id!: string;

  @ApiProperty({ example: '2026-09-01', pattern: LOCAL_DATE.source })
  @Matches(LOCAL_DATE)
  period_from!: string;

  @ApiProperty({ example: '2026-11-30', pattern: LOCAL_DATE.source })
  @Matches(LOCAL_DATE)
  period_to!: string;

  @ApiProperty({ enum: ATTENDANCE_EXPORT_PURPOSES })
  @IsIn([...ATTENDANCE_EXPORT_PURPOSES])
  purpose!: string;
}

/** Retrieval states its purpose; it is re-checked against the export (FR-016). */
export class RecordBoundariesAttendanceExportRetrieveQueryDto {
  @ApiProperty({ enum: ATTENDANCE_EXPORT_PURPOSES })
  @IsIn([...ATTENDANCE_EXPORT_PURPOSES])
  purpose!: string;
}

export class RecordBoundariesAttendanceExportDisclosureDto {
  @ApiProperty({
    description:
      'Always false: retrieval never claims that bytes already disclosed can be recalled',
  })
  recall_claimed!: boolean;
}

export class RecordBoundariesAttendanceExportDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) cohort_id!: string;
  @ApiProperty({ enum: ATTENDANCE_EXPORT_PURPOSES }) purpose!: string;
  @ApiProperty({ format: 'date' }) period_from!: string;
  @ApiProperty({ format: 'date' }) period_to!: string;
  @ApiProperty({
    format: 'date-time',
    description: 'The one as-of point the cohort was read at',
  })
  as_of!: string;
  @ApiProperty({
    type: [String],
    description:
      'Exact attendance policy version(s) the marks were committed under',
  })
  policy_version_ids!: string[];
  @ApiProperty({
    description: 'sha256 of the exact sessions, commits and corrections read',
  })
  source_digest!: string;
  @ApiProperty({ description: 'sha256 of the artifact' })
  artifact_digest!: string;
  @ApiProperty({
    enum: ['COMPLETE'],
    description: 'Only a complete input produces an artifact',
  })
  completeness!: string;
  @ApiProperty({
    description:
      'True when the cohort is below the suppression floor (no rows, no counts)',
  })
  suppressed!: boolean;
  @ApiProperty() suppression_floor!: number;
  @ApiProperty() session_count!: number;
  @ApiProperty({
    type: Number,
    nullable: true,
    description: 'Null when suppressed',
  })
  numerator!: number | null;
  @ApiProperty({
    type: Number,
    nullable: true,
    description: 'Null when suppressed',
  })
  denominator!: number | null;
  @ApiProperty() rate_basis!: string;
  @ApiProperty({
    type: 'object',
    additionalProperties: true,
    description: 'The export artifact (redacted: learner ids only, no names)',
  })
  artifact!: Record<string, unknown>;
  @ApiProperty({ format: 'date-time' }) generated_at!: string;
  @ApiProperty({ type: RecordBoundariesAttendanceExportDisclosureDto })
  disclosure!: RecordBoundariesAttendanceExportDisclosureDto;
}
