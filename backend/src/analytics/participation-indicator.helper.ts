import { UnprocessableEntityException } from '@nestjs/common';

/**
 * Feature 63 FR-001: participation indicators are named, versioned definitions.
 * Every value carries its definition id and version, a window and a
 * completeness block (present, missing, stale). A missing source is never
 * reported as zero: a learner with no data in the window gets `NO_DATA`.
 *
 * Pure functions only. O-63-1 (decided): raw counts labelled as counts; no
 * composite or quality score is representable by these shapes.
 */

/** Raw count sources the school may name in a definition (O-63-1). */
const PARTICIPATION_SOURCES = [
  'submissions_on_time',
  'materials_opened',
  'forum_posts',
] as const;
export type ParticipationSource = (typeof PARTICIPATION_SOURCES)[number];

/** The only formula the platform offers: a labelled sum of raw counts. */
const RAW_COUNT_FORMULA_REF = 'raw_count_sum';

export interface IndicatorDefinitionFacts {
  id: string;
  code: string;
  version: number;
  inputs: readonly string[];
  windowDays: number;
  formulaRef: string;
  permittedUse: string;
  approvedBy: string | null;
  effectiveFrom: Date;
  effectiveTo: Date | null;
}

export type IndicatorErrorCode =
  | 'INDICATOR_DEFINITION_NOT_APPROVED'
  | 'INDICATOR_FORMULA_NOT_PERMITTED'
  | 'INDICATOR_INPUT_NOT_PERMITTED';

/**
 * Returns the definition when it may produce values now. Refuses unapproved
 * definitions, out-of-window definitions, non-count formulas and inputs that
 * are not on the permitted source list.
 */
export function assertUsableDefinition(
  definition: IndicatorDefinitionFacts,
  now: Date,
): IndicatorDefinitionFacts {
  const outOfWindow =
    now < definition.effectiveFrom ||
    (definition.effectiveTo !== null && definition.effectiveTo <= now);
  if (definition.approvedBy === null || outOfWindow) {
    throw denied('INDICATOR_DEFINITION_NOT_APPROVED');
  }
  if (definition.formulaRef !== RAW_COUNT_FORMULA_REF) {
    throw denied('INDICATOR_FORMULA_NOT_PERMITTED');
  }
  assertPermittedInputs(definition.inputs);
  return definition;
}

/** A definition names at least one input, and only codes on the closed list. */
export function assertPermittedInputs(inputs: readonly string[]): void {
  const permitted = new Set<string>(PARTICIPATION_SOURCES);
  if (inputs.length === 0 || inputs.some((input) => !permitted.has(input))) {
    throw denied('INDICATOR_INPUT_NOT_PERMITTED');
  }
}

function denied(code: IndicatorErrorCode): Error {
  return new UnprocessableEntityException({ code });
}

/** One source reading as returned by the store for a learner and window. */
export type SourceReading =
  | { status: 'PRESENT'; count: number }
  | { status: 'MISSING' }
  | { status: 'STALE' };

export interface Completeness {
  present: string[];
  missing: string[];
  stale: string[];
}

export type IndicatorStatus = 'COMPLETE' | 'PARTIAL' | 'NO_DATA';

export interface IndicatorValue {
  definitionId: string;
  version: number;
  /** Null when no source has data. Never zero for missing data. */
  value: number | null;
  status: IndicatorStatus;
  windowStart: string;
  windowEnd: string;
  completeness: Completeness;
}

/**
 * Builds one indicator value. Only present sources are summed; missing and
 * stale sources are listed and make the value PARTIAL. When nothing is present
 * the value is null and the status is NO_DATA.
 */
export function buildIndicatorValue(
  definition: IndicatorDefinitionFacts,
  window: { start: Date; end: Date },
  readings: Partial<Record<ParticipationSource, SourceReading>>,
): IndicatorValue {
  const completeness: Completeness = { present: [], missing: [], stale: [] };
  let total = 0;
  for (const input of definition.inputs) {
    const reading = readings[input as ParticipationSource] ?? {
      status: 'MISSING',
    };
    if (reading.status === 'PRESENT') {
      completeness.present.push(input);
      total += reading.count;
    } else if (reading.status === 'STALE') {
      completeness.stale.push(input);
    } else {
      completeness.missing.push(input);
    }
  }
  const status: IndicatorStatus =
    completeness.present.length === 0
      ? 'NO_DATA'
      : completeness.missing.length + completeness.stale.length === 0
        ? 'COMPLETE'
        : 'PARTIAL';
  return {
    definitionId: definition.id,
    version: definition.version,
    value: status === 'NO_DATA' ? null : total,
    status,
    windowStart: window.start.toISOString(),
    windowEnd: window.end.toISOString(),
    completeness,
  };
}

/** Largest page the API returns (FR-011; paginate <= 100). */
export const INDICATOR_PAGE_MAX = 100;
