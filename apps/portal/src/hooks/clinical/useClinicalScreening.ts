/**
 * US-07.6 / FR-006 (BP-HEALTH-SCREENING-001): record or correct a consented
 * screening observation under a named approved protocol, through the NestJS
 * backend only.
 *
 * Contract:
 * - POST /clinical/screening-observations (RecordScreeningObservationDto)
 * - POST /clinical/screening-observations/{group}/corrections
 *   (CorrectScreeningObservationDto: no learner_id, plus base_version_no)
 * A result is never a diagnosis or an automatic exclusion; review reasons are
 * computed server-side from the consent owner and the approved protocol registry.
 */
import { useMutation } from '@tanstack/react-query';
import {
  postClinicalIntent,
  type RegistrySource,
} from '@/pages/clinical/emergency/clinicalActionShared';

export interface ScreeningMeasurement {
  intent_id: string;
  protocol_id: string;
  protocol_version: number;
  measured_value: number;
  measured_unit: string;
}

export interface RecordScreeningInput extends ScreeningMeasurement {
  learner_id: string;
}

export interface CorrectScreeningInput extends ScreeningMeasurement {
  observation_group_id: string;
  base_version_no: number;
}

export type ScreeningReviewState = 'recorded' | 'review_required' | (string & {});

export interface ScreeningResult {
  id: string;
  observation_group_id: string;
  version_no: number;
  review_state: ScreeningReviewState;
  review_reason_codes: string[];
  replayed: boolean;
}

export const SCREENING_PATH = '/clinical/screening-observations';

/** Spec labels for the review-hold reasons (API Requirements table). */
export type ScreeningHoldCode = 'UNIT_INVALID' | 'PROTOCOL_UNKNOWN' | 'CONSENT_MISSING';
export const SCREENING_HOLD_CODES: readonly ScreeningHoldCode[] = [
  'UNIT_INVALID',
  'PROTOCOL_UNKNOWN',
  'CONSENT_MISSING',
];

/**
 * Maps a server review reason to its spec label. The current backend emits
 * lower-case reasons (`unit_invalid`, `protocol_version_unapproved`,
 * `consent_missing`); a registered upper-case code maps to itself. Anything
 * else is kept as unknown, never dropped.
 */
export function toHoldCode(reason: string): ScreeningHoldCode | null {
  switch (reason) {
    case 'unit_invalid':
    case 'UNIT_INVALID':
      return 'UNIT_INVALID';
    case 'protocol_version_unapproved':
    case 'protocol_unknown':
    case 'PROTOCOL_UNKNOWN':
      return 'PROTOCOL_UNKNOWN';
    case 'consent_missing':
    case 'CONSENT_MISSING':
      return 'CONSENT_MISSING';
    default:
      return null;
  }
}

function measurement(input: ScreeningMeasurement) {
  return {
    intent_id: input.intent_id,
    protocol_id: input.protocol_id,
    protocol_version: input.protocol_version,
    measured_value: input.measured_value,
    measured_unit: input.measured_unit,
  };
}

export async function recordScreening(input: RecordScreeningInput): Promise<ScreeningResult> {
  return postClinicalIntent<ScreeningResult>(SCREENING_PATH, {
    learner_id: input.learner_id,
    ...measurement(input),
  });
}

export async function correctScreening(input: CorrectScreeningInput): Promise<ScreeningResult> {
  return postClinicalIntent<ScreeningResult>(
    `${SCREENING_PATH}/${encodeURIComponent(input.observation_group_id)}/corrections`,
    { ...measurement(input), base_version_no: input.base_version_no },
  );
}

export function useRecordScreening() {
  return useMutation({
    mutationKey: ['clinical', 'screening', 'record'],
    mutationFn: recordScreening,
    retry: false,
  });
}

export function useCorrectScreening() {
  return useMutation({
    mutationKey: ['clinical', 'screening', 'correct'],
    mutationFn: correctScreening,
    retry: false,
  });
}

export interface ScreeningProtocolOption {
  protocol_id: string;
  protocol_version: number;
  label: string;
  /** Units the approved protocol version accepts. */
  units: readonly string[];
}

/**
 * Approved screening protocol registry. The backend exposes no read operation
 * for it yet (the registry is a server port, unconfigured = nothing approved),
 * so the source is unavailable and recording stays disabled (deny by default).
 * The client never invents a protocol, unit or value.
 */
export function useScreeningProtocolRegistry(): RegistrySource<ScreeningProtocolOption> {
  return { options: [], available: false };
}
