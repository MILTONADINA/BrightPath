# Production concerns 109 / 33 — bounded implementation record

## Scope and authority

This records local implementation work, not release admission, canonical backend
verification, deployment, or closure of the OPEN items below. The CTO task for
20261208-131541-codex-gate-pc-jobs-upload-u delegates the first-cohort upload
policy decision and requires module suites only. The read-only production
concerns matrix identifies rows 109 and 33 as PARTIAL. Existing partial changes
in this checkout were retained and exercised, not discarded.

The outcome is no repeated non-repeatable delivery on job re-entry, and no
unverified upload publication. INV-CONC-002 is specialized by INV-CONC-067;
INV-STORAGE-031 specifies the upload admission proof. On the combined train,
the incoming IDs collided with existing clauses and use the next free IDs. Security
acceptance rows SEC-UPLOAD-AC-001..004 are in SECURITY_SPEC.md section 1.4.

## Handler census

The executable queue/name registry is JOB_PAYLOAD_KINDS in
backend/src/queues/job-payload.helper.ts:146. Scheduled invocations are CRON_JOBS
in backend/src/cli/cron-jobs.ts:29; its existing drift suite compares the paths
against backend/vercel.json. The new contract compares exact key sets, including
stale declarations, and checks marker ordering/refusal plus the actual production
lease SQL in PGlite. OPEN is a tracked defect, not a natural-idempotency exemption.
The complete machine-readable dispositions and proof paths are in
backend/src/queues/job-handler-idempotency.contract.ts.

| Queued handler | Disposition / exact replay rationale |
| --- | --- |
| email/send-email | Marker: live lease AND processing AND unused effect; transaction commits dispatching before processor |
| email/send-template-email | Same marker; template rendering does not bypass it |
| email/send-bulk-email | Same marker for the whole job; partial send is indeterminate, not auto-retried |
| sms/send-sms | Same marker before billed provider effect |
| sms/send-bulk-sms | Same marker for the whole job; partial send is indeterminate, not auto-retried |
| report/generate-report-card | Closed natural list: deterministic tenant/term/student key with upsert; local overwrite of the same filename |
| report/generate-bulk-reports | Closed natural list: the same deterministic key per student; repeated generation does not append another artifact |
| import/process-import | Closed natural list: every nonempty row is unimplemented and throws before entity writes; empty import writes nothing |
| provider-session-revoke/provider-session-revoke | Closed natural list: delete the same provider sessions at/before the fixed cutoff, excluding the kept session; never deletes newer sessions |

| Scheduled handler | Disposition |
| --- | --- |
| drain | Delegates to the above catalogue; reaper preserves indeterminate external effects |
| payment-cleanup | Money first: settlement lock and status CAS precede invoice credit in one transaction |
| subscription-lifecycle | OPEN J-1 below |
| event-feed-retention | Closed natural list: delete expired row keys and advance cursor with GREATEST |
| comm-outbox | Generation CAS LEASED -> DISPATCHING commits before adapter.send; indeterminate is not reclaimed for sending |
| principal-exit-fence | Derived per-grant intent/version CAS; revocation and completion are transactional |
| cohort-export-generate | OPEN J-2 below |
| comm-evidence-expiry | Unique hold_id expiry insert precedes audit in one transaction; duplicate aborts before audit |
| audit-integrity | OPEN J-3 below |
| tertiary-notice-dispatch | OPEN J-4 below |

### OPEN scheduled double-effects (not small marker-only repairs)

- J-1 — backend/src/subscriptions/dunning-dispatch.helper.ts:88: a stale
  dispatching or failed dunning row is re-reserved after an uncertain send or a
  completion-write failure. The same overdue email/SMS can be sent again. Repair
  needs durable indeterminate/reconciliation semantics rather than a lease check.
- J-2 — backend/src/export/cohort-export-generation.service.ts:91: concurrent
  workers can both enter GENERATING and generate/store an artifact for one
  export; GENERATING is accepted on re-entry and markGenerating is not an
  exclusive claim. Repair needs a generation/ownership fence and artifact recovery.
- J-3 — backend/src/audit/audit-integrity-pass.helper.ts:325: the expiring run
  lease is not a generation fence at mirror/sign/alert effects. A paused holder
  and its replacement can both mirror a checkpoint or send an alert. Repair needs
  effect-boundary fencing, not only acquisition of the outer lease.
- J-4 — backend/src/attendance/tertiary-notice-dispatch-send.helper.ts:58:
  adapter.send precedes PENDING -> DELIVERED inside a database transaction.
  Rollback after send or overlapping holders can deliver the same advisory
  notice twice. Repair needs a committed pre-send marker and an indeterminate
  delivery state compatible with channel reconciliation.

### Same-shape sweep / activation-only triggers

No Nest @Cron/@Interval/@Timeout schedule exists in backend/src. The Vercel/CLI
registry is the checked-in schedule source, not proof of live hosted configuration.
The following compiled internal triggers are not in that schedule registry. The
contract additionally derives every CronSecretGuard controller route from its
TypeScript declarations and compares it with the scheduled registry plus a closed
supplemental disposition list. Thus a new activation-only trigger also needs a
review, and profile-disabled is not conformance evidence:

- backend/src/queues/job-maintenance-cron.controller.ts:42 (schedule tick), :49
  (retention purge), :56 (effect reconciliation).
- backend/src/queues/webhook-cron.controller.ts:36 (provider webhook drain).
- backend/src/files/files-cron.controller.ts:36 and
  backend/src/files/usage/files-cleanup.controller.ts:33 (aliases of file cleanup).
- backend/src/admissions/admissions-expiry-cron.controller.ts:18 and
  backend/src/admissions/admissions-outbox-relay-cron.controller.ts:19.
- backend/src/alumni/alumni-invitation-expiry.job.ts:126.
- backend/src/assets/journeys/asj-advisories.job.ts:123.
- backend/src/communication/cross-cutting/comm-signals.controller.ts:15.

Schedule tick declares a unique logical-fire marker, retention purge deletes exact
terminal keys, and effect reconciliation uses effect-state CAS. File cleanup and
its alias delete the same immutable key and fence finalization; offer expiry uses
ISSUED -> EXPIRED CAS before release/audit; alumni expiry uses state/version CAS;
stock advisories insert unique source-version keys with skipDuplicates; comm
signals are read-only. Their proof paths are in INTERNAL_TRIGGER_IDEMPOTENCY.
The remaining two triggers have exact OPEN double-effects:

- J-5 — backend/src/admissions/admissions-outbox-relay.service.ts:101: claiming
  increments attempts without leaving a retryable delivery_state. A second sweep
  can claim the next attempt while the first sends, or after sending succeeds
  but attempt recording fails, and send the same admissions notice again. This
  needs committed in-flight/indeterminate delivery semantics, not just attempts CAS.
- J-6 — backend/src/queues/processors/webhook.processor.ts:215: uncertain POSTs
  are retried and expired IN_FLIGHT leases reclaimed, so a receiver can apply the
  same webhook twice without its own durable event deduplication. The stable event
  id is supplied, but receiver-side deduplication is an external requirement, not
  a proven local exactly-once effect. No retry policy is changed here.

If any trigger becomes scheduled, hosting must still add its CRON_JOBS entry.
Queued file-scan, file-purge and provider-effect
are explicitly unimplemented in job-operation-policy.ts:107, not hidden handlers.

## Upload paths and remaining serving gaps

Three confirmation boundaries were reviewed: FilesStorageService (legacy
file_upload_intents/file_records), FileQuarantineConfirmService (issuance), and
lifecycle/FileConfirmationService (file_objects/file_reservations). The legacy
path now verifies downloaded bytes against the caller-bound reservation, not
only provider metadata. Both lifecycle confirmations recheck current purpose
admission. Existing exact-size/signature checks remain intact. Both
filename-bearing reservation services normalize display metadata; the
file_objects API accepts no filename. Request digests and evidence bytes are not
normalized. Fake legacy fixtures now supply actual JPEG/PDF signatures and the
reserved MIME/size; no insecure assertion was removed or weakened.

Tests cover HTML, executable and mismatching raster payloads, actual versus
claimed size, purpose/type restrictions, changed purpose ceilings, positive
quarantine-only outcomes, and display-name normalization (NFC, path basename,
controls, bidi overrides, empty fallback and length bound). These are service
boundary proofs with provider/database doubles, not full browser/provider tests.

DECISIONS TAKEN (CTO-delegated):

- No third-party malware scanning for the first cohort. Magic bytes are not a
  malware scanner or a complete file/container parser. Existing scan and release
  gates are unchanged; no quarantined object becomes usable by this decision.
- Allowed types only, attachment disposition plus nosniff, separate private
  storage origin/bucket, and no inline HTML, as recorded in SECURITY_SPEC.md.
- Register the focused proofs in existing gate [84], keeping aggregate floors
  unchanged. Ordinary upload specs also remain collected by backend Jest.
- Normalize display names only, preserving canonical request/evidence inputs.

The existing files-proxy.controller.spec.ts streams real fixture bytes through
the proxy helper and asserts attachment, nosniff and private/no-store headers.
It is reused unchanged. This does NOT close these serving requirements:

- OPEN S-1 — backend/src/files/path-safety.helper.ts:208 returns no forced
  attachment for avatar/unknown categories; the legacy signing path can render
  inline. No serving code is changed in this task.
- OPEN S-2 — backend/src/files/usage/files-read-storage.adapter.ts:49 and
  backend/src/files/supabase-file-object-store.adapter.ts:81 request provider
  attachment disposition, but do not establish the provider response's nosniff
  header. Hosted header proof remains unavailable in this local-only job.
- OPEN S-3 — backend/src/files/files-proxy-stream.helper.ts:292 and
  backend/src/files/usage/files-usage.controller.ts:106 set nosniff for backend
  proxies, but these are same-origin backend routes, not an enforced separate
  download origin for every read. All-path separate-origin enforcement remains
  an activation blocker. Storage lifecycle files storage-reference.helper.ts and
  storage-object-scope.helper.ts are deliberately untouched.

Containment: retain existing release/file-operation gates and quarantine state;
do not activate the OPEN delivery or download paths. Detect unsafe replay with
the registry gate and indeterminate-effect monitoring; detect upload rejection
through the typed FILE errors. Roll back this local code commit if its admission
contract is wrong; do not replay uncertain provider sends or weaken validation.

## Verification scope

Module suites and backend build type checking only. The full backend suite,
canonical Docker receipt, full CI mirror, portal and Flutter suites are NOT RUN
(orchestrator). No deployment, migration apply, live provider access, or production
configuration verification is claimed. No controller/DTO/wire schema changed, so
no OpenAPI or generated client edit is required.

Mutation evidence is the expected failing run with each repair removed, followed
by restored passing suites. Probes remove the started-effect predicate, each
confirmation purpose check, the legacy byte check, and each reservation's display
normalization. The two purpose removals are exercised together, with independent
failing cases in each new spec. Failures are retained in the session command log;
mutation test-name filtering is not a skipped/disabled test in source.

The final worker report binds the actual module, typecheck, lint and self-check
outputs and commit; this document does not manufacture a passing receipt.
