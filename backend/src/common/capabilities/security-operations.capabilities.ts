/**
 * Feature 33 (BPA-SECURITY-OPERATIONS) capability vocabulary, defined once here
 * and published through the backend OpenAPI document.
 *
 * FR-007 / Data Ownership "Capability separation": the six capabilities are
 * independent. No role label, rank or other capability implies one of them: a
 * principal holding only `security.round.record` reads no visitor identity and
 * no incident evidence. `security.incident.review` lets its holder add or end
 * incident actors; it does NOT by itself grant evidence reads (FR-005: only the
 * incident's current actors read evidence).
 *
 * Grants are deny-by-default under OWNER-GRANT-001: no grant source exists yet,
 * so every capability-gated operation refuses with
 * SECURITY.CAPABILITY.REQUIRED until one is bound. None of these entries is
 * enabled by a release profile (FIRST_SCHOOL_PORTAL_V1 lists no row of this
 * feature); each still needs its route, ADR-007 admission and the BP-GLOBAL-AC
 * dispositions before it can be reached.
 */
export const SECURITY_OPERATIONS_CAPABILITIES = [
  'security.round.record',
  'security.visitor.record',
  'security.incident.record',
  'security.incident.review',
  'facility.workorder.manage',
  'facility.workorder.complete',
] as const;

export type SecurityOperationsCapability =
  (typeof SECURITY_OPERATIONS_CAPABILITIES)[number];

/** Which record family each capability opens (FR-007 separation table). */
export const SECURITY_CAPABILITY_RECORD: Readonly<
  Record<
    SecurityOperationsCapability,
    'round' | 'visitor' | 'incident' | 'work_order'
  >
> = {
  'security.round.record': 'round',
  'security.visitor.record': 'visitor',
  'security.incident.record': 'incident',
  'security.incident.review': 'incident',
  'facility.workorder.manage': 'work_order',
  'facility.workorder.complete': 'work_order',
};
