import { ApiProperty } from '@nestjs/swagger';
import { ACADEMIC_PERIOD_MODELS } from '../../academic/tertiary-registration.helper';

/**
 * 2xx bodies of the university-hosted tertiary catalogue, period, workload
 * and offering routes (INV-CONTRACT-023). Each class names the service result
 * it mirrors; the controllers' `*.response-shape.spec.ts` prove the property
 * sets against the real services. Calendar dates are `YYYY-MM-DD` strings
 * (the services slice them), instants are ISO-8601 date-time strings.
 */

const APPLIED = ['applied', 'replayed'];

/** `publishCalendarDate()`: publishing a date never publishes results. */
export class UniversityTertiaryCalendarPublicationView {
  @ApiProperty({ type: Boolean, enum: [true] }) calendarPublished!: boolean;
  @ApiProperty({ type: Boolean, enum: [false] }) resultsPublished!: boolean;
}

/** `AcademicPeriodWriteResult` (university-academic-period.service.ts). */
export class UniversityTertiaryAcademicPeriodWriteView {
  @ApiProperty({ type: String, enum: APPLIED }) status!: string;
  @ApiProperty({ type: String }) period_key!: string;
  @ApiProperty({ type: String }) organization_id!: string;
  @ApiProperty({ type: 'integer' }) version!: number;
  @ApiProperty({ type: String, enum: ACADEMIC_PERIOD_MODELS }) model!: string;
  @ApiProperty({ type: UniversityTertiaryCalendarPublicationView })
  calendar!: UniversityTertiaryCalendarPublicationView;
}

/** `toPeriodVersion` (university-academic-period.helper.ts). */
export class UniversityTertiaryAcademicPeriodVersionView {
  @ApiProperty({ type: String }) periodId!: string;
  @ApiProperty({ type: String, enum: ACADEMIC_PERIOD_MODELS }) model!: string;
  @ApiProperty({ type: String, description: 'IANA timezone of the school' })
  timezone!: string;
  @ApiProperty({ type: String, format: 'date' }) startDate!: string;
  @ApiProperty({ type: String, format: 'date' }) endDate!: string;
  @ApiProperty({ type: String, format: 'date' }) registrationStart!: string;
  @ApiProperty({ type: String, format: 'date' }) registrationEnd!: string;
  @ApiProperty({ type: String, format: 'date' }) addDropEnd!: string;
  @ApiProperty({
    type: String,
    format: 'date',
    required: false,
    description: 'Absent when the version has no mid-term break',
  })
  midBreakStart?: string;
  @ApiProperty({ type: String, format: 'date', required: false })
  midBreakEnd?: string;
  @ApiProperty({ type: String, format: 'date' }) examStart!: string;
  @ApiProperty({ type: String, format: 'date' }) examEnd!: string;
  @ApiProperty({ type: String, format: 'date' })
  resultPublicationDate!: string;
  @ApiProperty({ type: String, format: 'date' }) effectiveFrom!: string;
  @ApiProperty({ type: 'integer' }) version!: number;
}

/** `CataloguePublicationResult` (university-catalogue-publication.service.ts). */
export class UniversityTertiaryCataloguePublicationView {
  @ApiProperty({ type: String, enum: ['published', 'replayed'] })
  status!: string;
  @ApiProperty({ type: String }) organization_id!: string;
  @ApiProperty({ type: 'integer' }) publication_version!: number;
  @ApiProperty({ type: 'integer' }) item_count!: number;
}

/** `courseDraftResult` (university-course-draft.helper.ts). */
export class UniversityTertiaryCourseDraftView {
  @ApiProperty({ type: String, enum: APPLIED }) status!: string;
  @ApiProperty({ type: String }) course_key!: string;
  @ApiProperty({ type: String }) organization_id!: string;
  @ApiProperty({ type: 'integer' }) version!: number;
}

/** `ProgrammeDraftWriteResult` (university-programme-draft.service.ts). */
export class UniversityTertiaryProgrammeDraftView {
  @ApiProperty({ type: String, enum: APPLIED }) status!: string;
  @ApiProperty({ type: String }) programme_key!: string;
  @ApiProperty({ type: String }) organization_id!: string;
  @ApiProperty({ type: 'integer' }) version!: number;
}

/** `lecturerResult` (university-lecturer-assignment-common.helper.ts): assign and end. */
export class UniversityTertiaryLecturerAssignmentView {
  @ApiProperty({
    type: String,
    enum: ['assigned', 'replayed', 'ended', 'already_ended'],
  })
  status!: string;
  @ApiProperty({ type: String }) assignment_id!: string;
  @ApiProperty({ type: String }) staff_id!: string;
  @ApiProperty({ type: String }) offering_id!: string;
  @ApiProperty({ type: 'integer' }) rule_version!: number;
}

export class UniversityTertiaryLecturerWorkloadItemView {
  @ApiProperty({ type: String }) assignment_id!: string;
  @ApiProperty({ type: String }) offering_id!: string;
  @ApiProperty({ type: 'integer' }) credit_hundredths!: number;
  @ApiProperty({ type: 'integer' }) contact_hundredths!: number;
  @ApiProperty({ type: 'integer' }) rule_version!: number;
}

/** `LecturerWorkloadProjection` (university-lecturer-workload-read.service.ts). */
export class UniversityTertiaryLecturerWorkloadView {
  @ApiProperty({ type: String }) organization_id!: string;
  @ApiProperty({ type: String }) staff_id!: string;
  @ApiProperty({ type: 'integer' }) rule_version!: number;
  @ApiProperty({ type: 'integer', isArray: true })
  source_rule_versions!: number[];
  @ApiProperty({ type: 'integer' }) course_count!: number;
  @ApiProperty({ type: 'integer' }) teaching_credit_hundredths!: number;
  @ApiProperty({ type: 'integer' }) contact_hundredths!: number;
  @ApiProperty({ type: [UniversityTertiaryLecturerWorkloadItemView] })
  assignments!: UniversityTertiaryLecturerWorkloadItemView[];
}

export class UniversityTertiaryOfferingBrowseRowView {
  @ApiProperty({ type: String }) offering_id!: string;
  @ApiProperty({ type: String }) category!: string;
  @ApiProperty({ type: String, enum: ['available', 'full'] }) capacity!: string;
  @ApiProperty({ type: String, enum: ['advisory'] }) eligibility!: string;
}

/** `OfferingBrowseResult` (university-offering-browse.service.ts). */
export class UniversityTertiaryOfferingBrowseView {
  @ApiProperty({ type: String, enum: ['rows', 'empty'] }) state!: string;
  @ApiProperty({ type: [UniversityTertiaryOfferingBrowseRowView] })
  rows!: UniversityTertiaryOfferingBrowseRowView[];
  @ApiProperty({ type: 'integer' }) count!: number;
  @ApiProperty({
    type: String,
    required: false,
    description: 'Absent on the last page',
  })
  next_cursor?: string;
  @ApiProperty({ type: String, format: 'date-time' }) as_of!: string;
  @ApiProperty({ type: 'integer' }) policy_version!: number;
}

/** `OfferingPublicationResult` (university-offering-publication.service.ts). */
export class UniversityTertiaryOfferingPublicationView {
  @ApiProperty({ type: String, enum: ['published', 'replayed'] })
  status!: string;
  @ApiProperty({ type: String }) offering_id!: string;
  @ApiProperty({ type: String }) organization_id!: string;
  @ApiProperty({ type: 'integer' }) effective_capacity!: number;
  @ApiProperty({ type: 'integer' }) lecturer_count!: number;
}
