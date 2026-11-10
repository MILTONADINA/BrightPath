/**
 * BP-UX-SURFACE-AUTHORITY-001 and BP-UX-WORKFLOW-SURFACE-001 (feature 41
 * FR-009, FR-010).
 *
 * Navigation is the intersection of artifact-published operations (from the
 * signed release profile, ADR-007) and the principal's live capabilities for
 * the exact surface. Route classification rows, generated types, component
 * existence, prototype dashboards and role labels are deliberately NOT inputs:
 * they cannot make an operation discoverable or authorized. Prototype modules
 * (finance-payment, health, security, boarding, LMS, HR, tertiary/TVET) stay
 * unavailable at every boundary (UI, API, jobs) regardless of role. Two
 * operations on one screen are gated independently.
 */

export type DeliverySurface = 'portal' | 'native' | 'pwa' | 'marketing';
export type AdmissionBoundary = 'navigation' | 'api' | 'job' | 'deep_link';

export const PROTOTYPE_MODULES = [
  'finance_payment',
  'health',
  'security',
  'boarding',
  'lms',
  'hr',
  'tertiary_tvet',
] as const;
export type PrototypeModule = (typeof PROTOTYPE_MODULES)[number];

/** One operation as published by the signed release artifact. */
export interface PublishedOperation {
  operationId: string;
  surfaces: DeliverySurface[];
  module?: string;
}

/** The release authority state the projection was computed under. */
export type ReleaseState = 'ADMITTED' | 'AUTHORITY_UNAVAILABLE';

export type AdmissionReason =
  | 'admitted'
  | 'release_authority_unavailable'
  | 'not_published'
  | 'not_on_surface'
  | 'prototype_module'
  | 'capability_not_granted';

export interface AdmissionInput {
  releaseState: ReleaseState;
  published: readonly PublishedOperation[];
  /** Live capabilities of the principal in the server-derived scope. */
  grantedOperations: ReadonlySet<string>;
  surface: DeliverySurface;
}

export interface AdmissionDecision {
  operationId: string;
  admitted: boolean;
  reason: AdmissionReason;
}

export function isPrototypeModule(module: string | undefined): boolean {
  return (
    module !== undefined &&
    (PROTOTYPE_MODULES as readonly string[]).includes(module)
  );
}

/** Decide one operation; the answer is identical for every boundary. */
export function decideOperation(
  operationId: string,
  input: AdmissionInput,
): AdmissionDecision {
  const deny = (reason: AdmissionReason): AdmissionDecision => ({
    operationId,
    admitted: false,
    reason,
  });
  if (input.releaseState !== 'ADMITTED') {
    return deny('release_authority_unavailable');
  }
  const op = input.published.find((p) => p.operationId === operationId);
  if (!op) return deny('not_published');
  if (isPrototypeModule(op.module)) return deny('prototype_module');
  if (!op.surfaces.includes(input.surface)) return deny('not_on_surface');
  if (!input.grantedOperations.has(operationId)) {
    return deny('capability_not_granted');
  }
  return { operationId, admitted: true, reason: 'admitted' };
}

/**
 * Same decision at every boundary: no hidden-but-callable path. The boundary
 * is recorded for the denial audit only; it never changes the answer.
 */
export function decideAtBoundary(
  operationId: string,
  input: AdmissionInput,
  boundary: AdmissionBoundary,
): AdmissionDecision & { boundary: AdmissionBoundary } {
  return { ...decideOperation(operationId, input), boundary };
}

/** The navigation projection: admitted operations only (absent, not hidden). */
export function projectNavigation(input: AdmissionInput): string[] {
  return input.published
    .map((p) => decideOperation(p.operationId, input))
    .filter((d) => d.admitted)
    .map((d) => d.operationId)
    .sort();
}

/**
 * Signal `unadmitted_ui_capability_exposure`: navigation entries that the
 * admission decision does not admit. A correct surface returns zero.
 */
export function unadmittedExposures(
  navigationEntries: readonly string[],
  input: AdmissionInput,
): string[] {
  return navigationEntries.filter(
    (id) => !decideOperation(id, input).admitted,
  );
}
