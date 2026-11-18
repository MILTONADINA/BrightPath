/**
 * US-07.5 / FR-005 (BP-HEALTH-EMERGENCY-ACTION-001): record an emergency or
 * break-glass care action through the NestJS backend only.
 *
 * Contract: POST /clinical/emergency-actions with RecordEmergencyActionDto
 * (learner_id, intent_id, reason, disclosure_scope). There is no alert,
 * verification or diagnosis field: an application alert never verifies safety
 * and never authorizes a diagnosis or treatment.
 */
import { useMutation } from '@tanstack/react-query';
import {
  postClinicalIntent,
  type RegistrySource,
} from '@/pages/clinical/emergency/clinicalActionShared';

export interface EmergencyActionInput {
  learner_id: string;
  intent_id: string;
  reason: string;
  disclosure_scope: string;
}

/** Server review state: every action waits for review (no "verified" value exists). */
export type EmergencyReviewState = 'review_required' | (string & {});
export type EmergencyDispatchState =
  | 'pending'
  | 'sent'
  | 'refused'
  | 'indeterminate'
  | (string & {});

export interface EmergencyActionResult {
  id: string;
  review_state: EmergencyReviewState;
  dispatch_state: EmergencyDispatchState;
  replayed: boolean;
}

export const EMERGENCY_ACTIONS_PATH = '/clinical/emergency-actions';
export const EMERGENCY_REASON_MAX = 500;

export async function recordEmergencyAction(
  input: EmergencyActionInput,
): Promise<EmergencyActionResult> {
  return postClinicalIntent<EmergencyActionResult>(EMERGENCY_ACTIONS_PATH, {
    learner_id: input.learner_id,
    intent_id: input.intent_id,
    reason: input.reason.trim(),
    disclosure_scope: input.disclosure_scope,
  });
}

/** Single-flight mutation; no automatic retry (a retry must replay the same intent). */
export function useRecordEmergencyAction() {
  return useMutation({
    mutationKey: ['clinical', 'emergency-action'],
    mutationFn: recordEmergencyAction,
    retry: false,
  });
}

export interface DisclosureScopeOption {
  /** Value sent as `disclosure_scope` (vocabulary set by the school). */
  value: string;
  label: string;
}

/**
 * Minimum-disclosure vocabulary for the school. The backend contract has no
 * read operation for it yet, and neither the spec nor BLUEPRINT.md names the
 * values, so the source is unavailable and the action stays disabled (deny by
 * default). Manual emergency procedures never depend on this.
 */
export function useEmergencyDisclosureScopes(): RegistrySource<DisclosureScopeOption> {
  return { options: [], available: false };
}
