import { ApiProperty } from '@nestjs/swagger';
import { ALUMNI_RELEASE_CLAIMS } from '../alumni-journey-claims.helper';
import type {
  AlumniReleaseClaim,
  JourneyMode,
} from '../alumni-journey-claims.helper';
import type { WireAttemptState } from '../alumni-wire-prerequisite.helper';
import { METRIC_DEFINITION_ELEMENTS } from '../alumni-metric-definition.helper';
import type {
  MetricCompleteness,
  MetricDefinitionElement,
} from '../alumni-metric-definition.helper';
import { GEOGRAPHY_LEVELS } from '../alumni-geography.helper';
import type { GeographyLevel } from '../alumni-geography.helper';

const JOURNEY_MODES: JourneyMode[] = ['CONNECTED_ONLY', 'SIGNED_CACHE'];
const WIRE_STATES: WireAttemptState[] = [
  'DENIED',
  'INDETERMINATE',
  'SETTLED',
  'FAILED',
];
const COMPLETENESS: MetricCompleteness[] = [
  'NOT_MEASURED',
  'INCOMPLETE',
  'COMPLETE',
];

/** Chapter view: never carries members or an implementation claim. */
export class AlumniOutcomesChapterViewDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  name!: string;

  @ApiProperty()
  region_level!: string;

  @ApiProperty()
  region_code!: string;

  @ApiProperty()
  international!: boolean;

  @ApiProperty({ description: 'PENDING_APPROVAL or APPROVED' })
  state!: string;

  @ApiProperty({ enum: ['NOT_ACTIVE', 'APPROVED_NO_IMPLEMENTATION_CLAIM'] })
  implementation!: 'NOT_ACTIVE' | 'APPROVED_NO_IMPLEMENTATION_CLAIM';

  @ApiProperty({
    type: Number,
    enum: [0],
    description: 'Members are never inferred',
  })
  inferred_members!: 0;

  @ApiProperty({
    type: Boolean,
    enum: [false],
    description: 'A chapter is never wire authority',
  })
  wire_authority!: false;
}

export class AlumniOutcomesChapterPageDto {
  @ApiProperty({ enum: ['LIVE_KEYSET'] })
  pagination!: 'LIVE_KEYSET';

  @ApiProperty({ type: [AlumniOutcomesChapterViewDto] })
  data!: AlumniOutcomesChapterViewDto[];

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  next_cursor!: string | null;
}

export class AlumniOutcomesJourneyRowDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  journey!: string;

  @ApiProperty()
  surface!: string;

  @ApiProperty({ description: 'Mode as recorded on the evidence row' })
  declared_mode!: string;

  @ApiProperty({ enum: JOURNEY_MODES })
  effective_mode!: JourneyMode;

  @ApiProperty({ type: String, nullable: true })
  admitted_in_profile!: string | null;

  @ApiProperty()
  provider_evidence_count!: number;
}

export class AlumniOutcomesClaimDecisionDto {
  @ApiProperty({ enum: ALUMNI_RELEASE_CLAIMS })
  claim!: AlumniReleaseClaim;

  @ApiProperty()
  supported!: boolean;

  @ApiProperty({ type: [String] })
  reasons!: string[];
}

export class AlumniOutcomesJourneyPageDto {
  @ApiProperty({ enum: ['LIVE_KEYSET'] })
  pagination!: 'LIVE_KEYSET';

  @ApiProperty({ type: [AlumniOutcomesJourneyRowDto] })
  data!: AlumniOutcomesJourneyRowDto[];

  @ApiProperty({ type: [AlumniOutcomesClaimDecisionDto] })
  claims_on_page!: AlumniOutcomesClaimDecisionDto[];

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  next_cursor!: string | null;
}

export class AlumniOutcomesWireAttemptDto {
  @ApiProperty({ format: 'uuid' })
  intent_id!: string;

  @ApiProperty({ enum: WIRE_STATES })
  state!: WireAttemptState;

  @ApiProperty({ type: [String] })
  denial_reasons!: string[];

  @ApiProperty({ type: String, nullable: true })
  reconciliation_ref!: string | null;

  @ApiProperty()
  reconciliation_open!: boolean;

  @ApiProperty()
  currency!: string;

  @ApiProperty({ description: 'Minor units as a decimal string' })
  amount_minor!: string;
}

export class AlumniOutcomesMetricReadDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  as_of!: Date | null;

  @ApiProperty({ enum: COMPLETENESS })
  completeness!: MetricCompleteness;

  @ApiProperty()
  suppressed!: boolean;

  @ApiProperty({ enum: METRIC_DEFINITION_ELEMENTS, isArray: true })
  missing_elements!: MetricDefinitionElement[];

  @ApiProperty({ type: String, nullable: true })
  numerator!: string | null;

  @ApiProperty({ type: String, nullable: true })
  denominator!: string | null;

  @ApiProperty({ type: Number, nullable: true })
  nonresponse_count!: number | null;
}

export class AlumniOutcomesMetricWithdrawnDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ enum: ['WITHDRAWN'] })
  state!: 'WITHDRAWN';

  @ApiProperty()
  version!: number;
}

export class AlumniOutcomesMetricKillSwitchDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ type: Boolean, enum: [true] })
  kill_switch_engaged!: true;

  @ApiProperty()
  version!: number;
}

export class AlumniOutcomesDisclosedCellDto {
  @ApiProperty()
  key!: string;

  @ApiProperty({ type: Number, nullable: true })
  count!: number | null;

  @ApiProperty()
  suppressed!: boolean;

  @ApiProperty({
    type: String,
    enum: ['BELOW_MIN_COHORT', 'COMPLEMENTARY'],
    nullable: true,
  })
  reason!: 'BELOW_MIN_COHORT' | 'COMPLEMENTARY' | null;
}

export class AlumniOutcomesEmploymentCohortDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  purpose!: string;

  @ApiProperty({ type: String, format: 'date-time' })
  period_start!: Date;

  @ApiProperty({ type: String, format: 'date-time' })
  period_end!: Date;

  @ApiProperty()
  provenance_ref!: string;

  @ApiProperty()
  selection_bias_note!: string;

  @ApiProperty()
  member_digest!: string;
}

export class AlumniOutcomesSalaryStateDto {
  @ApiProperty({ enum: ['NOT_MEASURED'] })
  state!: 'NOT_MEASURED';

  @ApiProperty()
  reason!: string;
}

export class AlumniOutcomesEmploymentReportDto {
  @ApiProperty({ type: AlumniOutcomesEmploymentCohortDto })
  cohort!: AlumniOutcomesEmploymentCohortDto;

  @ApiProperty({ type: Number, nullable: true })
  denominator!: number | null;

  @ApiProperty({ enum: ['PARTIAL', 'COMPLETE_POPULATION', 'SUPPRESSED'] })
  coverage!: 'PARTIAL' | 'COMPLETE_POPULATION' | 'SUPPRESSED';

  @ApiProperty({ type: [AlumniOutcomesDisclosedCellDto] })
  categories!: AlumniOutcomesDisclosedCellDto[];

  @ApiProperty({ type: [AlumniOutcomesDisclosedCellDto] })
  industries!: AlumniOutcomesDisclosedCellDto[];

  @ApiProperty({ type: AlumniOutcomesSalaryStateDto })
  salary!: AlumniOutcomesSalaryStateDto;

  @ApiProperty({ type: Boolean, enum: [false] })
  nonresponse_is_unemployment!: false;
}

export class AlumniOutcomesGeographyProjectionDto {
  @ApiProperty({ enum: GEOGRAPHY_LEVELS })
  level!: GeographyLevel;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  as_of!: Date | null;

  @ApiProperty({ type: [AlumniOutcomesDisclosedCellDto] })
  regions!: AlumniOutcomesDisclosedCellDto[];

  @ApiProperty({ type: Number, nullable: true })
  total!: number | null;

  @ApiProperty({ type: [String], maxItems: 0, description: 'Always empty' })
  person_markers!: [];
}

export class AlumniOutcomesCorrectionReceiptDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'uuid' })
  submission_id!: string;

  @ApiProperty()
  receipt_ref!: string;
}
