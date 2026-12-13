/** ADR-007 Amendment 6 (Proposed): closed, server-scoped scheduler contracts. */
export const SCHEDULED_CONTROL_PLANE_JOBS = [
  {
    name: 'drain',
    operation: 'scheduler.jobs.drain',
    path: '/api/v1/internal/jobs/drain',
    bound: 1240,
    periodSeconds: 60,
    item: 'queue/reaper/provisioning/import work items',
    idempotency: 'durable item effect ids and compare-and-set leases',
  },
  {
    name: 'payment-cleanup',
    operation: 'scheduler.payments.cleanup',
    path: '/api/v1/internal/cron/payment-cleanup',
    bound: 11000,
    periodSeconds: 300,
    item: 'fee and subscription payments',
    idempotency: 'provider observation and conditional settlement transition',
  },
  {
    name: 'subscription-lifecycle',
    operation: 'scheduler.subscriptions.lifecycle',
    path: '/api/v1/internal/cron/subscription-lifecycle',
    bound: 1100,
    periodSeconds: 3600,
    item: 'subscription lifecycle items',
    idempotency:
      'conditional status transition and dunning episode/channel identity',
  },
  {
    name: 'event-feed-retention',
    operation: 'scheduler.events.retention',
    path: '/api/v1/internal/cron/event-feed-retention',
    bound: 25000,
    periodSeconds: 3600,
    item: 'expired event rows',
    idempotency: 'delete by durable cursor; monotonic retention watermark',
  },
  {
    name: 'comm-outbox',
    operation: 'scheduler.communication.outbox',
    path: '/api/v1/internal/cron/comm-outbox',
    bound: 150,
    periodSeconds: 60,
    item: 'reclaimed or dispatched outbox rows',
    idempotency: 'durable outbox effect identity and lease',
  },
  {
    name: 'principal-exit-fence',
    operation: 'scheduler.principals.exit_fence',
    path: '/api/v1/internal/cron/principal-exit-fence',
    bound: 50,
    periodSeconds: 300,
    item: 'due exit fences',
    idempotency: 'fence state transition with existing grant revocation facts',
  },
  {
    name: 'cohort-export-generate',
    operation: 'scheduler.exports.generate',
    path: '/api/v1/internal/cron/cohort-export-generate',
    bound: 100,
    periodSeconds: 60,
    item: 'claimed export intents',
    idempotency: 'export intent state and stable artifact identity',
  },
  {
    name: 'comm-evidence-expiry',
    operation: 'scheduler.communication.evidence_expiry',
    path: '/api/v1/internal/cron/comm-evidence-expiry',
    bound: 100,
    periodSeconds: 3600,
    item: 'due time-limited holds',
    idempotency: 'unique append-only hold expiry fact',
  },
  {
    name: 'audit-integrity',
    operation: 'scheduler.audit.integrity',
    path: '/api/v1/internal/cron/audit-integrity',
    bound: 50,
    periodSeconds: 900,
    item: 'audit chain scopes, each with four bounded seal batches',
    idempotency: 'chain sequence/checkpoint identity and single-holder lease',
  },
  {
    name: 'tertiary-notice-dispatch',
    operation: 'scheduler.attendance.notice_dispatch',
    path: '/api/v1/internal/cron/tertiary-notice-dispatch',
    bound: 2000,
    periodSeconds: 300,
    item: 'notice deliveries across at most twenty server-resolved scopes',
    idempotency: 'conditional pending-delivery transition',
  },
] as const;

export type ScheduledControlPlaneJob =
  (typeof SCHEDULED_CONTROL_PLANE_JOBS)[number];

export function scheduledJobForBinding(binding: string) {
  return SCHEDULED_CONTROL_PLANE_JOBS.find(
    (job) => binding === `GET ${job.path}`,
  );
}
