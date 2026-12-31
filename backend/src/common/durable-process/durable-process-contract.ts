/**
 * Feature 15 FR-016 contract ledger for the in-scope controllers: which
 * routes are deliberately outside the caller-keyed idempotency contract, and
 * which external effect (if any) each declared mutation initiates.
 *
 * One store only: request replay uses `idempotency_keys` through the shared
 * IdempotencyInterceptor, and an external effect uses `audit_preattempts`
 * through runExternalEffectOnce (audit-preattempt.helper.ts), committed BEFORE
 * dispatch so a lost response resolves only through the authenticated status
 * probe of the same effect identity. No second idempotency store or outbox
 * table is introduced here.
 */
export interface DurableContractExclusion {
  controller: string;
  handler: string;
  reason: string;
}

export const DURABLE_PROCESS_CONTRACT_EXCLUSIONS: readonly DurableContractExclusion[] =
  Object.freeze([
    {
      controller: 'FileScanResultController',
      handler: 'record',
      reason:
        'Service-role machine callback, not a mutation on behalf of a caller: the ' +
        'interceptor would key it in the shared anonymous namespace. Replay safety ' +
        'is the FR-012 duplicate/conflicting-result reconciliation on the object row.',
    },
    {
      controller: 'FilesCleanupController',
      handler: 'run',
      reason:
        'Cron-secret scheduler sends no request key (@SkipIdempotency); replay ' +
        'safety is the per-object claim CAS and fenced lease (FR-008).',
    },
  ]);

export type DurableExternalEffect =
  { kind: 'NONE'; reason: string } | { kind: 'PREATTEMPT'; operation: string };

/**
 * External effects initiated by each declared mutation. Every in-scope
 * mutation is a database-only transition today; the provider calls that do
 * occur are reads or non-durable credential issues and are listed with why
 * they are not effects. A mutation that gains an SMS, email, push, payment or
 * other provider effect MUST switch to PREATTEMPT and dispatch through
 * runExternalEffectOnce inside its business flow; while no reviewed outbox
 * serves it, that effect stays disabled (open question FR-016).
 */
export const DURABLE_PROCESS_EXTERNAL_EFFECTS: Readonly<
  Record<string, DurableExternalEffect>
> = Object.freeze({
  'admissions.evidence_criteria.record.create': {
    kind: 'NONE',
    reason:
      'Appends one authored value set in the request; nothing leaves the database.',
  },
  'admissions.evidence_criteria.version.publish': {
    kind: 'NONE',
    reason:
      'Appends one policy version in the request; nothing leaves the database.',
  },
  'admissions.offer_terms.record.create': {
    kind: 'NONE',
    reason:
      'Appends one authored value set in the request; nothing leaves the database.',
  },
  'admissions.offer_terms.version.publish': {
    kind: 'NONE',
    reason:
      'Appends one policy version in the request; nothing leaves the database.',
  },
  'admissions.expiry_policy.record.create': {
    kind: 'NONE',
    reason:
      'Appends one authored value set in the request; nothing leaves the database.',
  },
  'admissions.expiry_policy.version.publish': {
    kind: 'NONE',
    reason:
      'Appends one policy version in the request; nothing leaves the database.',
  },
  'admissions.capacity.record.create': {
    kind: 'NONE',
    reason:
      'Appends one authored value set in the request; nothing leaves the database.',
  },
  'admissions.capacity.version.publish': {
    kind: 'NONE',
    reason:
      'Appends one policy version in the request; nothing leaves the database.',
  },
  'file.reserve': {
    kind: 'NONE',
    reason:
      'The reservation row commits first; the signed upload URL is a short-lived ' +
      'credential re-issued fresh on replay (FR-007), not a lasting effect.',
  },
  'file.reserve.reacquire': {
    kind: 'NONE',
    reason:
      'Offset CAS commits; the fresh credential is never stored or replayed.',
  },
  'file.confirm': {
    kind: 'NONE',
    reason:
      'Reads stored bytes from storage, then commits QUARANTINED in one transaction.',
  },
  'file.attach': {
    kind: 'NONE',
    reason: 'Database-only link under the intent claim.',
  },
  'announcement.publish': {
    kind: 'NONE',
    reason:
      'Appends a version row; delivery fan-out is not wired (LB-07-COMMS).',
  },
  'announcement.correct': { kind: 'NONE', reason: 'Appends a version row.' },
  'announcement.withdraw': {
    kind: 'NONE',
    reason: 'Appends a WITHDRAWAL version row.',
  },
  'announcement.republish': { kind: 'NONE', reason: 'Appends a version row.' },
  'message.edit': { kind: 'NONE', reason: 'Appends a message version row.' },
  'message.retract': {
    kind: 'NONE',
    reason:
      'Hides the projection; provider cancellation is never attempted or claimed.',
  },
  'release.activation.transition': {
    kind: 'NONE',
    reason: 'Receipt and state commit atomically; no provider is called.',
  },
});
