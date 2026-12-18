/**
 * INV-AUTHZ-201: the reviewed census of every meta-control operation.
 *
 * Meta-control classes are the two catalogue authentication classes that act
 * WITHOUT a tenant principal: `cron-secret` (the scheduler bearer) and
 * `release-authority-control` (a tenant-less, MFA stepped-up platform release
 * owner session). Each catalogue id names the handler entry file whose import
 * closure bounds what it can write (meta-control-write-scan.spec-helper.ts).
 *
 * Every declared write carries the reason it is legitimate; the census spec
 * fails when the catalogue set, a handler's reachable write set or a reviewed
 * exception changes without this file being reviewed in the same change.
 */
export type MetaControlFamily = 'cron-secret' | 'release-authority-control';

export interface MetaControlOperation {
  readonly family: MetaControlFamily;
  /** backend/src-relative handler entry (controller or, for revoke-key, its service). */
  readonly entry: string;
}

export const META_CONTROL_OPERATIONS: Readonly<
  Record<string, MetaControlOperation>
> = {
  'backend:GET /api/v1/internal/cron/admissions-notice-relay': {
    family: 'cron-secret',
    entry: 'admissions/admissions-outbox-relay-cron.controller.ts',
  },
  'backend:GET /api/v1/internal/cron/admissions-offer-expiry': {
    family: 'cron-secret',
    entry: 'admissions/admissions-expiry-cron.controller.ts',
  },
  'backend:GET /api/v1/internal/cron/alumni-invitation-expiry': {
    family: 'cron-secret',
    entry: 'alumni/alumni-invitation-expiry.job.ts',
  },
  'backend:GET /api/v1/internal/cron/asset-stock-advisories': {
    family: 'cron-secret',
    entry: 'assets/journeys/asj-advisories.job.ts',
  },
  'backend:GET /api/v1/internal/cron/audit-integrity': {
    family: 'cron-secret',
    entry: 'audit/audit-integrity-cron.controller.ts',
  },
  'backend:GET /api/v1/internal/cron/cohort-export-generate': {
    family: 'cron-secret',
    entry: 'export/cohort-export-cron.controller.ts',
  },
  'backend:GET /api/v1/internal/cron/comm-evidence-expiry': {
    family: 'cron-secret',
    entry: 'communication/evidence-hold-expiry.controller.ts',
  },
  'backend:GET /api/v1/internal/cron/comm-outbox': {
    family: 'cron-secret',
    entry: 'communication/outbox/comm-outbox-drain.controller.ts',
  },
  'backend:GET /api/v1/internal/cron/comm-signals': {
    family: 'cron-secret',
    entry: 'communication/cross-cutting/comm-signals.controller.ts',
  },
  'backend:GET /api/v1/internal/cron/event-feed-retention': {
    family: 'cron-secret',
    entry: 'events/events-cron.controller.ts',
  },
  'backend:GET /api/v1/internal/cron/file-purge': {
    family: 'cron-secret',
    entry: 'files/files-cron.controller.ts',
  },
  'backend:GET /api/v1/internal/cron/payment-cleanup': {
    family: 'cron-secret',
    entry: 'finance/payment-cleanup-cron.controller.ts',
  },
  'backend:GET /api/v1/internal/cron/principal-exit-fence': {
    family: 'cron-secret',
    entry: 'auth/principal-exit-fence-cron.controller.ts',
  },
  'backend:GET /api/v1/internal/cron/subscription-lifecycle': {
    family: 'cron-secret',
    entry: 'subscriptions/subscription-cron.controller.ts',
  },
  'backend:GET /api/v1/internal/cron/tertiary-notice-dispatch': {
    family: 'cron-secret',
    entry: 'attendance/tertiary-notice-dispatch-cron.controller.ts',
  },
  'backend:GET /api/v1/internal/jobs/drain': {
    family: 'cron-secret',
    entry: 'queues/job-queue.controller.ts',
  },
  'backend:GET /api/v1/internal/jobs/effect-reconcile': {
    family: 'cron-secret',
    entry: 'queues/job-maintenance-cron.controller.ts',
  },
  'backend:GET /api/v1/internal/jobs/retention-purge': {
    family: 'cron-secret',
    entry: 'queues/job-maintenance-cron.controller.ts',
  },
  'backend:GET /api/v1/internal/jobs/schedule-tick': {
    family: 'cron-secret',
    entry: 'queues/job-maintenance-cron.controller.ts',
  },
  'backend:GET /api/v1/internal/webhooks/drain': {
    family: 'cron-secret',
    entry: 'queues/webhook-cron.controller.ts',
  },
  'backend:POST /api/v1/internal/files/cleanup': {
    family: 'cron-secret',
    entry: 'files/usage/files-cleanup.controller.ts',
  },
  'control-plane:release-authority.admit-artifact': {
    family: 'release-authority-control',
    entry: 'release-authority/release-authority-control.controller.ts',
  },
  'control-plane:release-authority.admit-profile': {
    family: 'release-authority-control',
    entry: 'release-authority/release-authority-control.controller.ts',
  },
  'control-plane:release-authority.change-cohort': {
    family: 'release-authority-control',
    entry: 'release-authority/release-authority-cohort.controller.ts',
  },
  'control-plane:release-authority.lookup': {
    family: 'release-authority-control',
    entry: 'release-authority/release-authority-control.controller.ts',
  },
  'control-plane:release-authority.recover': {
    family: 'release-authority-control',
    entry: 'release-authority/release-authority-control.controller.ts',
  },
  'control-plane:release-authority.revoke-key': {
    family: 'release-authority-control',
    entry: 'release-authority/release-authority-control.service.ts',
  },
  'control-plane:release-authority.transition': {
    family: 'release-authority-control',
    entry: 'release-authority/release-authority-control.controller.ts',
  },
  'job:GET /api/v1/internal/cron/audit-integrity': {
    family: 'cron-secret',
    entry: 'audit/audit-integrity-cron.controller.ts',
  },
  'job:GET /api/v1/internal/cron/cohort-export-generate': {
    family: 'cron-secret',
    entry: 'export/cohort-export-cron.controller.ts',
  },
  'job:GET /api/v1/internal/cron/comm-evidence-expiry': {
    family: 'cron-secret',
    entry: 'communication/evidence-hold-expiry.controller.ts',
  },
  'job:GET /api/v1/internal/cron/comm-outbox': {
    family: 'cron-secret',
    entry: 'communication/outbox/comm-outbox-drain.controller.ts',
  },
  'job:GET /api/v1/internal/cron/event-feed-retention': {
    family: 'cron-secret',
    entry: 'events/events-cron.controller.ts',
  },
  'job:GET /api/v1/internal/cron/payment-cleanup': {
    family: 'cron-secret',
    entry: 'finance/payment-cleanup-cron.controller.ts',
  },
  'job:GET /api/v1/internal/cron/principal-exit-fence': {
    family: 'cron-secret',
    entry: 'auth/principal-exit-fence-cron.controller.ts',
  },
  'job:GET /api/v1/internal/cron/subscription-lifecycle': {
    family: 'cron-secret',
    entry: 'subscriptions/subscription-cron.controller.ts',
  },
  'job:GET /api/v1/internal/cron/tertiary-notice-dispatch': {
    family: 'cron-secret',
    entry: 'attendance/tertiary-notice-dispatch-cron.controller.ts',
  },
  'job:GET /api/v1/internal/jobs/drain': {
    family: 'cron-secret',
    entry: 'queues/job-queue.controller.ts',
  },
};

/**
 * Raw-SQL tables that have no Prisma model, with their tenant column as the
 * creating migration declares it.
 */
export const RAW_TABLE_TENANT_SCOPED: Readonly<Record<string, boolean>> = {
  boarding_house_allocations: true, // 20260612030000_warden_dashboard.sql
  payment_allocations: false, // 20260117000000_baseline.sql (scoped through its payment)
  usage_counters: true, // 20260709120000_create_usage_counters.sql
  webhook_logs: true, // 20260324000005_create_webhook_logs.sql
};

/** Handler entry -> every table its closure can write -> why that is legitimate. */
export const META_CONTROL_WRITES: Readonly<
  Record<string, Readonly<Record<string, string>>>
> = {
  'admissions/admissions-expiry-cron.controller.ts': {
    admission_capacity_reservations:
      'offer expiry releases the capacity the expired offer held',
    admission_offers: 'offer expiry moves due ISSUED offers to EXPIRED',
    admission_outbox:
      'admissions outbox claim/settle of tenant-enqueued notices',
    audit_facts: 'append-only audit fact of the effect the operation performed',
    audit_logs: 'append-only audit row of the effect the operation performed',
  },
  'admissions/admissions-outbox-relay-cron.controller.ts': {
    admission_decisions:
      'notice relay records delivery state on the decision it relayed',
    admission_notice_delivery_attempts:
      'one attempt row per relayed admission notice',
    admission_outbox:
      'admissions outbox claim/settle of tenant-enqueued notices',
  },
  'alumni/alumni-invitation-expiry.job.ts': {
    alumni_eligibility:
      'invitation expiry returns eligibility to its prior state',
    alumni_invitations:
      'invitation expiry moves due ISSUED invitations to EXPIRED',
    audit_facts: 'append-only audit fact of the effect the operation performed',
    audit_logs: 'append-only audit row of the effect the operation performed',
  },
  'assets/journeys/asj-advisories.job.ts': {
    audit_logs: 'append-only audit row of the effect the operation performed',
    stock_advisories: 'asset stock advisory refresh per tenant',
  },
  'attendance/tertiary-notice-dispatch-cron.controller.ts': {
    attendance_notice_deliveries:
      'tertiary notice dispatch records per-delivery outcome',
    audit_logs: 'append-only audit row of the effect the operation performed',
  },
  'audit/audit-integrity-cron.controller.ts': {
    audit_chain_checkpoints:
      'audit integrity pass signs a checkpoint of each chain head',
    audit_chain_heads: 'audit integrity pass advances each chain head',
    audit_integrity_leases:
      'single-runner lease of the audit integrity pass (platform table)',
    audit_logs: 'append-only audit row of the effect the operation performed',
    audit_verification_runs:
      'audit integrity verification result per tenant chain',
    platform_audit_log: 'platform audit chain (platform table)',
  },
  'auth/principal-exit-fence-cron.controller.ts': {
    access_custom_roles:
      "exit fence retires the departing principal's custom roles in the fence tenant",
    access_exit_fences:
      'exit fence row state (SCHEDULED->FENCED/ATTENTION) of the tenant that scheduled it',
    access_exit_work_items:
      'per-fence work items created with the fence tenant scope',
    access_grant_deliveries: 'grant delivery outbox rows of the fenced grants',
    access_grant_events: 'append-only grant history for the fenced grants',
    access_grants:
      'grant store shared with issuance; the fence ends grants of the scheduled principal only',
    bff_sessions: 'session revocation of the affected principal',
    native_session_custody_events:
      'native session end event of the affected principal',
    native_session_custody_unscoped_events:
      'unscoped native session end event (platform table)',
    user_sessions: 'session tracking/revocation of the affected principal',
  },
  'communication/cross-cutting/comm-signals.controller.ts': {},
  'communication/evidence-hold-expiry.controller.ts': {
    audit_logs: 'append-only audit row of the effect the operation performed',
    comm_evidence_hold_expiries:
      'evidence hold expiry marks due holds released',
  },
  'communication/outbox/comm-outbox-drain.controller.ts': {
    audit_logs: 'append-only audit row of the effect the operation performed',
    broadcast_logs: 'delivery log of the message the job/outbox sent',
    comm_outbox:
      'communication outbox claim/settle of tenant-enqueued messages',
    comm_recipient_operations:
      'recipient operation sync for sent outbox messages',
    communication_provider_acceptances:
      'provider acceptance receipt of a sent message',
    rate_limit: 'send-governance budget counter (platform table)',
    usage_counters: 'send-governance/quota usage counters',
  },
  'events/events-cron.controller.ts': {
    realtime_event_retention: 'event feed retention watermark',
    realtime_events: 'event feed retention deletes expired events',
  },
  'export/cohort-export-cron.controller.ts': {
    audit_logs: 'append-only audit row of the effect the operation performed',
    export_artifacts:
      'cohort export generation writes the generated artifact of a tenant-requested job',
    export_jobs: 'cohort export job state of a tenant-requested job',
    export_snapshot_members:
      'cohort export snapshot membership of a tenant-requested job',
  },
  'files/files-cron.controller.ts': {
    audit_logs: 'append-only audit row of the effect the operation performed',
    file_cleanup_attempts: 'file cleanup claim/settle ledger',
    file_objects:
      'file purge/reservation expiry of unconfirmed or retired objects',
    file_records: 'storage GC deletes records whose object is gone',
  },
  'files/usage/files-cleanup.controller.ts': {
    audit_logs: 'append-only audit row of the effect the operation performed',
    file_cleanup_attempts: 'file cleanup claim/settle ledger',
    file_objects:
      'file purge/reservation expiry of unconfirmed or retired objects',
    file_records: 'storage GC deletes records whose object is gone',
  },
  'finance/payment-cleanup-cron.controller.ts': {
    credit_notes:
      'refund/overpayment reversal settles a captured payment cleanup',
    invoices:
      'payment cleanup settles invoice paid amounts of the cleaned-up payment',
    notifications:
      'notification delivery status of a tenant notification being sent',
    payment_allocations:
      'payment allocation settlement of the cleaned-up payment',
    payment_gateway_settings:
      'canonical gateway settings migration reached by the cleanup resolver',
    payment_history:
      'payment cleanup records the resolution of a stale payment',
    payments: 'payment cleanup resolves stale pending payments',
    subscription_invoices:
      'payment cleanup settles subscription invoices of the cleaned-up payment',
    subscription_payments:
      'payment cleanup resolves stale subscription payments',
    tenant_subscription:
      'subscription lifecycle expiry and paid-plan activation',
    webhook_logs: 'payment webhook log of the settled payment',
  },
  'queues/job-maintenance-cron.controller.ts': {
    job_queue: 'job lease/claim/settle/retention of queued jobs',
    job_schedule_runs: 'schedule tick run ledger (platform table)',
  },
  'queues/job-queue.controller.ts': {
    api_replay_effect_events: 'replay-effect ledger of the job being executed',
    api_replay_external_effects:
      'external-effect boundary of the job being executed',
    audit_facts: 'append-only audit fact of the effect the operation performed',
    audit_logs: 'append-only audit row of the effect the operation performed',
    authority_generations:
      'authority generation bump that fences sessions after a lifecycle/role change',
    bed_allocations:
      'student membership release (soft-delete cascade to active memberships only)',
    bff_sessions: 'session revocation of the affected principal',
    boarding_house_allocations:
      'student membership release (soft-delete cascade to active memberships only)',
    broadcast_logs: 'delivery log of the message the job/outbox sent',
    bulk_import_jobs:
      'durable bulk-import job claim/progress of the tenant-enqueued import',
    bulk_import_row_effects:
      'per-row effect ledger of the tenant-enqueued import',
    classes:
      'staff offboarding/assignment job clears class-teacher links of the offboarded staff',
    club_memberships:
      'student membership release (soft-delete cascade to active memberships only)',
    communication_provider_acceptances:
      'provider acceptance receipt of a sent message',
    control_plane_audit_facts: 'control-plane audit fact (platform table)',
    control_plane_pending_elevations:
      'pending control-plane elevation (platform table)',
    counseling_sessions:
      'reachable through the students service import closure; no queued job creates one',
    dormitories:
      'staff offboarding clears warden links of the offboarded staff',
    guardians:
      'provisioning cleanup/student creation job of a tenant-enqueued intent',
    hr_employments:
      'staff offboarding job ends the employment of the offboarded staff',
    hr_exit_transitions:
      'staff exit transition of a tenant-enqueued offboarding',
    integration_provider_decisions:
      'provider decision of a tenant-enqueued integration job',
    job_gate_decisions: 'gate decision of the job being dispatched',
    job_queue: 'job lease/claim/settle/retention of queued jobs',
    mfa_factor_bindings:
      'MFA binding store reached through the session closure (platform-keyed by user)',
    native_session_custody_events:
      'native session end event of the affected principal',
    native_session_custody_unscoped_events:
      'unscoped native session end event (platform table)',
    operation_effect_transitions:
      'provider operation store transition of the job being executed',
    operation_effects: 'provider operation effect of the job being executed',
    operation_intents: 'provider operation intent of the job being executed',
    parental_consents: 'child consent policy write of a tenant-enqueued job',
    profiles:
      'staff offboarding/provisioning cleanup archives the affected profile',
    public_users: 'staff identity attachment/provisioning cleanup mirror row',
    quota_reservations: 'quota reservation of a tenant-enqueued job',
    rate_limit: 'send-governance budget counter (platform table)',
    release_authority_activations:
      'release-authority activation state (platform control-plane table)',
    release_authority_audit:
      'release-authority audit (platform control-plane table)',
    release_authority_fences:
      'release-authority monotonic fence (platform control-plane table)',
    release_authority_key_revocations:
      'release-authority key revocation (platform control-plane table)',
    security_audit_events:
      'provisioning saga/cleanup security audit of a tenant-enqueued intent',
    session_elevations: 'elevation consumption of the affected session',
    staff:
      'bulk import/offboarding/provisioning cleanup of a tenant-enqueued intent',
    student_enrollments:
      'enrolment effect of a tenant-enqueued job; notice dispatch reads enrolment',
    student_guardians: 'student creation job of a tenant-enqueued intent',
    student_house_assignments:
      'student membership release (soft-delete cascade to active memberships only)',
    student_medical_records:
      'medical record encryption backfill/creation reached through the students closure',
    students: 'bulk import/status transition of a tenant-enqueued intent',
    subject_assignments:
      'staff offboarding/assignment job of a tenant-enqueued intent',
    tenant_lifecycle_transitions:
      'tenant lifecycle transition of a tenant-enqueued job',
    tenant_settings:
      'tenant settings written by dunning/device-token/consent policy helpers in the closure',
    tenant_subscription:
      'subscription lifecycle expiry and paid-plan activation',
    transport_assignments:
      'student membership release (soft-delete cascade to active memberships only)',
    usage_counters: 'send-governance/quota usage counters',
    user_roles:
      'principal transfer/offboarding role change of the affected principal',
    user_sessions: 'session tracking/revocation of the affected principal',
  },
  'queues/webhook-cron.controller.ts': {
    webhook_deliveries: 'webhook delivery drain/retention',
    webhook_outbox: 'webhook outbox retention purges expired payloads',
    webhook_signing_keys: 'webhook signing key retention',
    webhook_subscriptions: 'webhook subscription retention',
    webhook_verification_challenges: 'webhook verification challenge retention',
  },
  'release-authority/release-authority-cohort.controller.ts': {
    release_authority_activations:
      'release-authority activation state (platform control-plane table)',
    release_authority_audit:
      'release-authority audit (platform control-plane table)',
    release_authority_fences:
      'release-authority monotonic fence (platform control-plane table)',
    release_authority_key_revocations:
      'release-authority key revocation (platform control-plane table)',
    release_authority_manifests:
      'release-authority admitted manifests (platform control-plane table)',
  },
  'release-authority/release-authority-control.controller.ts': {
    release_authority_activations:
      'release-authority activation state (platform control-plane table)',
    release_authority_audit:
      'release-authority audit (platform control-plane table)',
    release_authority_fences:
      'release-authority monotonic fence (platform control-plane table)',
    release_authority_key_revocations:
      'release-authority key revocation (platform control-plane table)',
    release_authority_manifests:
      'release-authority admitted manifests (platform control-plane table)',
  },
  'release-authority/release-authority-control.service.ts': {
    release_authority_activations:
      'release-authority activation state (platform control-plane table)',
    release_authority_audit:
      'release-authority audit (platform control-plane table)',
    release_authority_fences:
      'release-authority monotonic fence (platform control-plane table)',
    release_authority_key_revocations:
      'release-authority key revocation (platform control-plane table)',
    release_authority_manifests:
      'release-authority admitted manifests (platform control-plane table)',
  },
  'subscriptions/subscription-cron.controller.ts': {
    audit_facts: 'append-only audit fact of the effect the operation performed',
    audit_logs: 'append-only audit row of the effect the operation performed',
    authority_generations:
      'authority generation bump that fences sessions after a lifecycle/role change',
    bff_sessions: 'session revocation of the affected principal',
    department_delegations:
      'reachable through the HOD headship import closure of principal transfer',
    dunning_dispatches:
      'dunning notice dispatch ledger for a past-due tenant subscription',
    idempotency_keys: 'notification claim key for a grade-release notification',
    job_queue: 'job lease/claim/settle/retention of queued jobs',
    native_session_custody_events:
      'native session end event of the affected principal',
    native_session_custody_unscoped_events:
      'unscoped native session end event (platform table)',
    notification_preferences:
      'reachable through the notification service import closure',
    notifications:
      'notification delivery status of a tenant notification being sent',
    principal_transfer_requests:
      'subscription lifecycle activates tenant-approved scheduled principal transfers',
    schools:
      'subscription lifecycle activates tenant-approved scheduled principal transfers',
    session_elevations: 'elevation consumption of the affected session',
    tenant_settings:
      'tenant settings written by dunning/device-token/consent policy helpers in the closure',
    tenant_subscription:
      'subscription lifecycle expiry and paid-plan activation',
    trusted_devices:
      "credential change fence removes the affected principal's trusted devices",
    user_mfa: 'factor removal revocation of the affected principal',
    user_roles:
      'principal transfer/offboarding role change of the affected principal',
    user_sessions: 'session tracking/revocation of the affected principal',
  },
};

/**
 * INV-AUTHZ-203 reviewed exceptions: a tenant-table write site (file#call) in a
 * meta-control closure whose argument carries no inline tenant predicate, and
 * why the row it touches is still bound to one tenant (or why the sweep is
 * tenant-wide by design). Keyed by call, not line, so moving code is not churn;
 * an entry whose site gained a predicate or disappeared fails as stale.
 */
export const UNPREDICATED_TENANT_WRITES: Readonly<Record<string, string>> = {
  'audit/import-audit-write.helper.ts#audit_logs.create':
    'data is built by the caller with its tenant_id (AuditLogParams.tenantId); append-only insert',
  'audit/integrity/audit-dual-write.helper.ts#audit_logs.create':
    'legacyRow(params) copies params.tenantId into tenant_id; append-only insert',
  'audit/integrity/audit-fact-writer.helper.ts#audit_facts.create':
    'row carries the fact tenant from the chain head it extends; append-only insert',
  'auth/mfa-session-proof.helper.ts#user_sessions.update':
    'by id of a session row just read for the same user and session token',
  'auth/principal-access-admin.helper.ts#access_exit_fences.updateMany':
    '`where` is the fence key built with the fence tenant_id earlier in the same function',
  'auth/principal-grant.store.ts#access_grant_events.create':
    'event carries tenant_id from the grant it records; append-only insert',
  'auth/principal-grant.store.ts#access_grants.create':
    'grant row is built by the issuer with its scope (tenant or PLATFORM); not reached by the exit fence, which only ends grants',
  'auth/session-tracking.helper.ts#user_sessions.updateMany':
    'predicated by user_id and the session token of the affected principal (identity-scoped table row)',
  'communication/outbox/comm-outbox-transition.helper.ts#raw:comm_outbox':
    'claim by ids selected in the same statement; each claimed row keeps its tenant_id for the send',
  'domain-persistence/tenant-provisioning-elevation.helper.ts#session_elevations.updateMany':
    '`where` from elevationWhere binds user, session and purpose of the operator elevation',
  'files/files-storage-gc.helper.ts#file_records.delete':
    'by id of a row selected by the GC scan whose storage object is already gone',
  'files/usage/files-cleanup.helper.ts#file_cleanup_attempts.updateMany':
    "by attempt id plus claim token of this runner's own claim",
  'files/usage/files-cleanup.helper.ts#raw:file_cleanup_attempts':
    'recovers stale CLAIMED attempts to INDETERMINATE (no tenant data changed, only the claim ledger)',
  'finance/canonical-gateway-settings.helper.ts#payment_gateway_settings.create':
    'data copies tenant_id from the legacy row being canonicalised',
  'finance/canonical-gateway-settings.helper.ts#payment_gateway_settings.updateMany':
    'by id + updated_at of the tenant row read just before (optimistic CAS)',
  'finance/captured-cash-quarantine.helper.ts#raw:payments':
    'statement CTE pins tenant.id = args.tenantId before selecting the target payment',
  'finance/credit-invoice.ts#invoices.updateMany':
    '`where` built from tenantId/organizationId/invoiceId in creditInvoice',
  'finance/mpesa-canonical-settings.helper.ts#payment_gateway_settings.updateMany':
    'by id + updated_at of the tenant row read just before (optimistic CAS)',
  'hod/hod-headship.ts#department_delegations.create':
    'data built with the caller tenant_id; reached only through the import closure, not a cron path',
  'import/bulk-import-job.store.ts#raw:bulk_import_jobs':
    'claim by ids selected in the same statement; tenant comes from the claimed job row',
  'medical-records/medical-records-crypto.helper.ts#student_medical_records.update':
    'encryption backfill by id of a row just read; rewrites storage form only, not content',
  'medical-records/medical-records-encryption.service.ts#student_medical_records.create':
    'prismaData carries tenant_id from the creating tenant request; reached only through the import closure',
  'notifications/notification-delivery.service.ts#notifications.update':
    'delivery status by id of the notification being sent (created with its tenant)',
  'notifications/notification-records.service.ts#notifications.update':
    'by id after a read predicated by user_id (and tenant when known)',
  'queues/job-effect-reconcile.service.ts#job_queue.updateMany':
    '`where` = { id, tenant_id: row.tenant_id, effect_state } built just above',
  'queues/job-lease.helper.ts#job_queue.update':
    'by id after assertLeaseInTx proves this runner holds the lease token',
  'queues/job-lease.helper.ts#raw:job_queue':
    "lease renewal by id and lease token of this runner's own lease",
  'queues/job-retention-purge.service.ts#raw:job_queue':
    'deletes settled jobs past retention under the purge advisory lock (no live tenant data)',
  'queues/queued-intent-authority.helper.ts#job_queue.update':
    'by id of the job being admitted; marks it failed/dispatching only',
  'queues/webhook-retention.service.ts#webhook_outbox.deleteMany':
    'retention: deletes purged events with no deliveries left (tenant-wide sweep by design)',
  'queues/webhook-retention.service.ts#webhook_outbox.updateMany':
    'retention: purges payloads past expires_at (tenant-wide sweep by design)',
  'staff/staff-offboarding.helper.ts#profiles.updateMany':
    'archives the identity only after proving no user_roles row remains in ANY tenant (deliberate cross-tenant identity rule)',
  'students/students-profile.service.ts#counseling_sessions.create':
    'createData built with user.tenant_id; reached only through the import closure',
  'subscriptions/dunning-dispatch.helper.ts#dunning_dispatches.updateMany':
    'by dispatch id read for the tenant subscription being dunned',
  'subscriptions/subscription-lifecycle.service.ts#tenant_subscription.updateMany':
    'platform billing lifecycle: time-based trial/cancel expiry across tenants by design (the contract the tenant accepted)',
};
