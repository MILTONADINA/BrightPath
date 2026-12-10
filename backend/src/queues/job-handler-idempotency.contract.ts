/** INV-CONC-067: closed review dispositions, keyed by the executable registries.
 * OPEN is debt, not an exemption or a claim of idempotency. See the audit note.
 */
export type HandlerIdempotency =
  | { kind: 'marker'; marker: string; proof: string }
  | { kind: 'natural'; reason: string; proof: string }
  | { kind: 'OPEN'; site: string; doubleEffect: string };

const delivery: HandlerIdempotency = {
  kind: 'marker',
  marker:
    'job_queue: live lease + processing + unstarted effect -> dispatching, committed before processor',
  proof: 'queues/job-handler-idempotency.repo-contract.test.ts',
};
const report: HandlerIdempotency = {
  kind: 'natural',
  reason:
    'Read-only rendering replaces the same tenant/term/student PDF key with upsert; local fallback overwrites the same filename.',
  proof: 'queues/processors/report.processor.spec.ts',
};

export const QUEUED_HANDLER_IDEMPOTENCY: Readonly<
  Record<string, HandlerIdempotency>
> = {
  'email/send-email': delivery,
  'email/send-template-email': delivery,
  'email/send-bulk-email': delivery,
  'sms/send-sms': delivery,
  'sms/send-bulk-sms': delivery,
  'report/generate-report-card': report,
  'report/generate-bulk-reports': report,
  'import/process-import': {
    kind: 'natural',
    reason:
      'No entity insert path exists: every nonempty row throws NotImplementedException before a write; an empty file writes nothing.',
    proof: 'queues/processors/import.processor.spec.ts',
  },
  'provider-session-revoke/provider-session-revoke': {
    kind: 'natural',
    reason:
      'DELETE of the same auth user sessions at/before a fixed cutoff, excluding the kept session; repeating cannot delete a newer session.',
    proof: 'auth/provider-session-revoke-owed.helper.spec.ts',
  },
};

export const SCHEDULED_HANDLER_IDEMPOTENCY: Readonly<
  Record<string, HandlerIdempotency>
> = {
  drain: {
    kind: 'marker',
    marker:
      'Delegates to the closed queued-handler catalogue; lease reaper never retries a dispatching effect.',
    proof: 'queues/job-reaper.fr-003.spec.ts',
  },
  'payment-cleanup': {
    kind: 'marker',
    marker:
      'Settlement locks and status CAS precede invoice coverage changes in the same transaction.',
    proof: 'finance/payment-cleanup-resolver.service.spec.ts',
  },
  'subscription-lifecycle': {
    kind: 'OPEN',
    site: 'backend/src/subscriptions/dunning-dispatch.helper.ts:88',
    doubleEffect:
      'A stale dispatching or failed dunning row is re-reserved after an uncertain send or completion-write failure, sending the same overdue email/SMS again.',
  },
  'event-feed-retention': {
    kind: 'natural',
    reason:
      'Deletes expired rows by primary key and advances the retention cursor using GREATEST; replay cannot delete a row twice or regress the cursor.',
    proof: 'events/event-feed-retention.helper.spec.ts',
  },
  'comm-outbox': {
    kind: 'marker',
    marker:
      'CAS LEASED generation -> DISPATCHING commits before adapter.send; indeterminate is not reclaimed for send.',
    proof: 'communication/outbox/comm-outbox-worker.spec.ts',
  },
  'principal-exit-fence': {
    kind: 'marker',
    marker:
      'Per-grant derived intent and version CAS; session revocation and work-item completion are transactional.',
    proof: 'auth/principal-exit-fence-cron.fr-013.spec.ts',
  },
  'cohort-export-generate': {
    kind: 'OPEN',
    site: 'backend/src/export/cohort-export-generation.service.ts:91',
    doubleEffect:
      'Concurrent workers may both enter GENERATING and generate/store an artifact for the same export; GENERATING is accepted and markGenerating is not an exclusive claim.',
  },
  'comm-evidence-expiry': {
    kind: 'marker',
    marker:
      'Unique hold_id expiry insert precedes audit in the same transaction; duplicate insert aborts before audit.',
    proof: 'communication/fr-004-evidence-read-expiry.spec.ts',
  },
  'audit-integrity': {
    kind: 'OPEN',
    site: 'backend/src/audit/audit-integrity-pass.helper.ts:325',
    doubleEffect:
      'The expiring run lease has no generation fence at mirror/sign/alert effects; a paused holder and its replacement can both perform a checkpoint mirror or alert.',
  },
  'tertiary-notice-dispatch': {
    kind: 'OPEN',
    site: 'backend/src/attendance/tertiary-notice-dispatch-send.helper.ts:58',
    doubleEffect:
      'Adapter send precedes PENDING -> DELIVERED inside a database transaction; overlap or rollback after send permits the same advisory notice to be delivered twice.',
  },
};

/** Compiled cron-like triggers, including those awaiting a hosted schedule. */
export const INTERNAL_TRIGGER_IDEMPOTENCY: Readonly<
  Record<string, HandlerIdempotency>
> = {
  'GET /internal/jobs/schedule-tick': {
    kind: 'marker',
    marker:
      'Unique logical-fire run insert precedes outbox enqueue in the same transaction.',
    proof: 'queues/job-schedule.us-95-2.spec.ts',
  },
  'GET /internal/jobs/retention-purge': {
    kind: 'natural',
    reason:
      'Deletes only terminal row primary keys; repeating a delete cannot remove the same row twice.',
    proof: 'queues/job-retention-purge.fr-012.spec.ts',
  },
  'GET /internal/jobs/effect-reconcile': {
    kind: 'marker',
    marker:
      'Effect-state CAS after read-only provider reconciliation; manual email/SMS effects are never automatically resent.',
    proof: 'queues/job-effect-reconcile.service.spec.ts',
  },
  'GET /internal/webhooks/drain': {
    kind: 'OPEN',
    site: 'backend/src/queues/processors/webhook.processor.ts:215',
    doubleEffect:
      'An uncertain POST is retried, or an expired IN_FLIGHT lease is reclaimed, so the receiver can apply the same webhook twice unless it independently deduplicates the event identity.',
  },
  'GET /internal/cron/file-purge': {
    kind: 'natural',
    reason:
      'Alias of exact immutable-key cleanup; repeated provider removal of the same key is idempotent, with claim-CAS finalization.',
    proof: 'files/usage/fr-008-file-cleanup.spec.ts',
  },
  'POST /internal/files/cleanup': {
    kind: 'natural',
    reason:
      'Exact immutable-key removal repeats safely; per-object claim CAS prevents duplicate finalization/audit.',
    proof: 'files/usage/fr-008-file-cleanup.spec.ts',
  },
  'GET /internal/cron/admissions-offer-expiry': {
    kind: 'marker',
    marker:
      'ISSUED -> EXPIRED status CAS precedes reservation release and audit in the same transaction.',
    proof: 'admissions/fr-010-application-expiry.spec.ts',
  },
  'GET /internal/cron/admissions-notice-relay': {
    kind: 'OPEN',
    site: 'backend/src/admissions/admissions-outbox-relay.service.ts:101',
    doubleEffect:
      'Claim increments attempts but leaves delivery_state retryable; another sweep can claim the next attempt while the first is sending, or after send succeeds but recording fails, and deliver the same notice again.',
  },
  'GET /internal/cron/alumni-invitation-expiry': {
    kind: 'marker',
    marker:
      'Invitation/eligibility state and version CAS precede outcome audit in one transaction; stale invitation retirement also uses ISSUED CAS.',
    proof: 'alumni/alumni-invitation-expiry.job.spec.ts',
  },
  'GET /internal/cron/asset-stock-advisories': {
    kind: 'natural',
    reason:
      'Only inserts advisory natural keys (tenant, item, source_version) with skipDuplicates; never creates orders or payments.',
    proof: 'assets/journeys/asj-fr-009.spec.ts',
  },
  'GET /internal/cron/comm-signals': {
    kind: 'natural',
    reason:
      'Read-only aggregate signal queries; no business mutation or provider delivery effect exists.',
    proof: 'communication/cross-cutting/comm-signal-measure.helper.spec.ts',
  },
};
