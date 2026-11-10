import { ApiProperty } from '@nestjs/swagger';

/** `meta` of every id-cursor academic page (INV-TRUTH-004 / INV-TRUTH-022). */
export class AcademicCursorPageMetaDto {
  @ApiProperty({ type: 'integer', description: 'Rows matching the query' })
  total!: number;

  @ApiProperty({ type: 'integer', minimum: 1, maximum: 100 })
  limit!: number;

  @ApiProperty({ description: 'True when rows remain past this page' })
  hasMore!: boolean;

  @ApiProperty({
    type: String,
    nullable: true,
    description: 'Opaque cursor for the next page; send it as `after`',
  })
  nextCursor!: string | null;
}

const OPEN_ROW = {
  type: 'array',
  items: { type: 'object', additionalProperties: true },
} as const;

export class TermsPageResponseDto {
  @ApiProperty(OPEN_ROW)
  data!: Record<string, unknown>[];

  @ApiProperty({ type: AcademicCursorPageMetaDto })
  meta!: AcademicCursorPageMetaDto;
}

export class ResearchProjectsPageResponseDto {
  @ApiProperty(OPEN_ROW)
  data!: Record<string, unknown>[];

  @ApiProperty({ type: AcademicCursorPageMetaDto })
  meta!: AcademicCursorPageMetaDto;
}

class ProgramEnrollmentProfileDto {
  @ApiProperty({ type: String, nullable: true })
  full_name!: string | null;
}

class ProgramEnrollmentStudentDto {
  @ApiProperty({ type: ProgramEnrollmentProfileDto })
  profiles!: ProgramEnrollmentProfileDto;
}

class ProgramEnrollmentProgramDto {
  @ApiProperty()
  program_name!: string;
}

export class ProgramEnrollmentRowDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  registration_number!: string;

  @ApiProperty({ type: ProgramEnrollmentStudentDto })
  students!: ProgramEnrollmentStudentDto;

  @ApiProperty({ type: ProgramEnrollmentProgramDto })
  programs!: ProgramEnrollmentProgramDto;
}

export class ProgramEnrollmentsPageResponseDto {
  @ApiProperty({ type: [ProgramEnrollmentRowDto] })
  data!: ProgramEnrollmentRowDto[];

  @ApiProperty({ type: AcademicCursorPageMetaDto })
  meta!: AcademicCursorPageMetaDto;
}

/** `meta` of the numbered-page course list. */
export class CoursesPageMetaDto {
  /** Live count of the whole matching set; not a snapshot (US-52.1 / FR-002). */
  @ApiProperty({ type: 'integer' })
  total!: number;

  @ApiProperty({ type: 'integer', minimum: 1 })
  page!: number;

  @ApiProperty({ type: 'integer', minimum: 1, maximum: 100 })
  limit!: number;

  @ApiProperty()
  hasMore!: boolean;

  /** Rows in THIS response only. Never a cohort total. */
  @ApiProperty({ type: 'integer', minimum: 0, maximum: 100 })
  page_count!: number;

  /** `LIVE`: `total` may change while the list is viewed. */
  @ApiProperty({ enum: ['LIVE'] })
  completeness!: 'LIVE';

  /** ISO-8601 instant the live counts were read. */
  @ApiProperty({ type: 'string', format: 'date-time' })
  as_of!: string;
}

/** `GET /academic/courses`: always the envelope, never a bare array. */
export class CoursesPageResponseDto {
  @ApiProperty(OPEN_ROW)
  data!: Record<string, unknown>[];

  @ApiProperty({ type: CoursesPageMetaDto })
  meta!: CoursesPageMetaDto;
}
