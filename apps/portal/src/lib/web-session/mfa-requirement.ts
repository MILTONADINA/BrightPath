/**
 * Feature 42 FR-001 / FR-010 (Screen Requirements "MFA"): in-memory flag that
 * the live principal must complete the NestJS MFA ceremony before protected
 * data renders. Set when a live cookie read answers 403 with code
 * MFA_REQUIRED (MfaPolicyGuard) and cleared on every principal transition.
 * Never persisted, never derived from a role label, and it grants nothing:
 * the backend stays the only authority on whether MFA is satisfied.
 *
 * OPEN QUESTION (FR-001, s42): BffSessionStatusDto and the login response
 * carry no MFA enrolment/challenge state, so the portal learns the
 * requirement only from the MFA_REQUIRED denial of the first live read.
 */
import { useSyncExternalStore } from "react";

export const MFA_CEREMONY_PATH = "/auth/mfa";

let required = false;
const listeners = new Set<() => void>();

function emit(): void {
  for (const listener of listeners) listener();
}

export function markMfaRequired(): void {
  if (required) return;
  required = true;
  emit();
}

export function clearMfaRequired(): void {
  if (!required) return;
  required = false;
  emit();
}

export function isMfaRequired(): boolean {
  return required;
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useMfaRequired(): boolean {
  return useSyncExternalStore(subscribe, isMfaRequired, isMfaRequired);
}
