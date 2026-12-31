import { ApiProperty } from '@nestjs/swagger';
import { RecordBoundaryAssignmentViewDto } from './record-boundary-assignment.dto';
import { RecordBoundaryCalendarViewDto } from './record-boundary-calendar.dto';
import { RecordBoundaryCohortViewDto } from './record-boundary-cohort.dto';
import { RecordBoundaryResourceViewDto } from './record-boundary-resource.dto';

/**
 * Pages and the calendar validation report of the feature-31 academic version
 * reads (INV-CONTRACT-023). Each class mirrors the exact object its helper
 * returns (named on each class); the per-controller `*.response-shape.spec.ts`
 * proves the property sets match.
 */

/** `meta` of the assignment, cohort and resource pages (cursor = last item id). */
export class AcademicVersionPageMetaDto {
  @ApiProperty({ type: 'integer', minimum: 1, maximum: 100 }) limit!: number;
  @ApiProperty({ type: Boolean }) hasMore!: boolean;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  nextCursor!: string | null;
}

/** `listAssignments` (academic-assignment-version.helper.ts). */
export class RecordBoundaryAssignmentPageDto {
  @ApiProperty({ enum: ['LIVE_KEYSET'] })
  pagination!: 'LIVE_KEYSET';
  @ApiProperty({ type: [RecordBoundaryAssignmentViewDto] })
  data!: RecordBoundaryAssignmentViewDto[];
  @ApiProperty({ type: AcademicVersionPageMetaDto })
  meta!: AcademicVersionPageMetaDto;
}

/** `listCohorts` (academic-cohort-version.helper.ts). */
export class RecordBoundaryCohortPageDto {
  @ApiProperty({ enum: ['LIVE_KEYSET'] })
  pagination!: 'LIVE_KEYSET';
  @ApiProperty({ type: [RecordBoundaryCohortViewDto] })
  data!: RecordBoundaryCohortViewDto[];
  @ApiProperty({ type: AcademicVersionPageMetaDto })
  meta!: AcademicVersionPageMetaDto;
}

/** `listResources` (academic-resource-version.helper.ts). */
export class RecordBoundaryResourcePageDto {
  @ApiProperty({ type: [RecordBoundaryResourceViewDto] })
  data!: RecordBoundaryResourceViewDto[];
  @ApiProperty({ type: AcademicVersionPageMetaDto })
  meta!: AcademicVersionPageMetaDto;
}

/** `meta` of `listCalendarViews`: the calendar page carries no cursor. */
export class AcademicCalendarPageMetaDto {
  @ApiProperty({ type: 'integer', minimum: 1, maximum: 100 }) limit!: number;
  @ApiProperty({ type: Boolean }) hasMore!: boolean;
}

/** `listCalendarViews` (academic-calendar-read.helper.ts). */
export class RecordBoundaryCalendarPageDto {
  @ApiProperty({ enum: ['LIVE_KEYSET'] })
  pagination!: 'LIVE_KEYSET';
  @ApiProperty({ type: [RecordBoundaryCalendarViewDto] })
  data!: RecordBoundaryCalendarViewDto[];
  @ApiProperty({ type: AcademicCalendarPageMetaDto })
  meta!: AcademicCalendarPageMetaDto;
}

/** `CalendarDraftError` (academic-calendar-validation.helper.ts). */
export class RecordBoundaryCalendarDraftErrorDto {
  @ApiProperty({
    type: String,
    enum: [
      'NO_TERMS',
      'TERM_NO_DUPLICATE',
      'TERM_DATES_REVERSED',
      'TERM_OUTSIDE_YEAR',
      'TERMS_OVERLAP',
    ],
  })
  code!: string;
  @ApiProperty({ type: 'integer', nullable: true }) term_no!: number | null;
  @ApiProperty({
    type: 'integer',
    required: false,
    description: 'The second term of a TERMS_OVERLAP pair',
  })
  other_term_no?: number;
}

/** `AcademicCalendarVersionService.validation`. */
export class RecordBoundaryCalendarValidationDto {
  @ApiProperty({ type: String, format: 'uuid' }) id!: string;
  @ApiProperty({ type: String }) status!: string;
  @ApiProperty({ type: [RecordBoundaryCalendarDraftErrorDto] })
  errors!: RecordBoundaryCalendarDraftErrorDto[];
}
