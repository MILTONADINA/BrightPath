# Feature: Durable Jobs, CAS Leases and Versioned Schedules (files, offline and scheduled work)

**Feature ID:** 95
**BrightPath feature:** BPB-WORKFLOW-FILES-OFFLINE-JOBS
**Branch pattern:** `feature/95-workflow-files-offline-jobs`
**Status:** Draft
**Created:** 2026-10-09
**Input:** Every job, outbox row and scheduled effect is committed with its owning transition, claimed by exactly one worker through a compare-and-set lease that expires and recovers, and run under a versioned schedule policy, so Vercel cron is only a trigger and no process-local queue or universal clock time carries correctness.
**Graph tasks:** PRODUCT-D1-BPB-WORKFLOW-FILES-OFFLINE-JOBS (spec) · PRODUCT-D2..D5-BPB-WORKFLOW-FILES-OFFLINE-JOBS (implementation)
**Depends on:** Graph `requires` (generated from `docs/product/PRODUCT_DEVELOPMENT_TASKS.json`; a named D3 must be proved first): [feature-15](feature-15-durable-process.md) `PRODUCT-D3-BPA-DURABLE-PROCESS` (before this feature's D4/D5); [feature-26](feature-26-native-session-custody.md) `PRODUCT-D3-BPA-NATIVE-SESSION-CUSTODY` (before this feature's D4/D5); [feature-52](feature-52-api-cohort-export.md) `PRODUCT-D3-BPB-API-COHORT-EXPORT` (before this feature's D4/D5); [feature-57](feature-57-api-sync.md) `PRODUCT-D3-BPB-API-SYNC` (before this feature's D4/D5); always GRAPH-SETUP, BLUEPRINT-SEMANTICS and this feature's own D1 to D2 to D3 chain. Functional context (informative, not graph edges): [feature-94](feature-94-workflow-contract.md) (transition contract, intent/effect identifiers); BPA-DURABLE-PROCESS and BPA-DOMAIN-PERSISTENCE (shared persistence and outbox primitives, other lanes). Consumers: BPB-API-FILE-ISSUANCE and BPA-OFFLINE-RECOVERY (file and offline lifecycles), BPB-API-SYNC, BPA-OFFLINE-BOUNDARIES.
**Related:** PRODUCT_SPEC `BP-BLUEPRINT-0485-001`, `BP-BLUEPRINT-0486-001`, `BP-IDENTIFIER-CONTRACT-001`, `BP-RELEASE-AC-001`, `BP-FILE-CLEANUP-001`, `BP-OFFLINE-*` rows; BLUEPRINT.md sections 17.8, 17.9 and 17.10; ADR-002 (Vercel backend), ADR-003 (durable realtime on Vercel), ADR-007 (cross-instance fencing); owner decisions OWNER-FILE-001, OWNER-UX-001 / LB-18 (online-only portal), OWNER-OPS-001, OWNER-API-001; `INV-VERIFY-013`.

---

## User Stories

### US-95.1: One durable lease owns each operation
**As a** platform operator and on-call engineer  
**I want to** jobs, outbox rows and events committed with the transition that owns them, claimed by compare-and-set with a bounded lease, and reclaimed after expiry  
**So that** overlapping Vercel triggers or a crashed worker never duplicate an effect, lose a job, or depend on a process-local queue

**Priority:** P1  
**Independent test:** Run two concurrent drain invocations against the same due job and kill the claimant mid-run: exactly one holds a valid lease, the stale claimant cannot complete or fail the job, and after expiry the job is reclaimed and runs once  
**Acceptance scenarios:** see ### US-95.1 under Acceptance Criteria  
**Acceptance criteria covered:** `BP-BLUEPRINT-0485-AC-001`

### US-95.2: Versioned schedule timezone, misfire, fairness and disable policy
**As a** platform operator  
**I want to** each recurring job governed by a versioned policy for timezone/calendar, misfire catch-up, overlap, maximum work, fairness, disable/drain and rollback  
**So that** daylight-saving or calendar changes and a disable action never cause duplicate or indefinitely starved effects, and no universal clock time is baked into code

**Priority:** P1  
**Independent test:** Overlap two scheduled runs across a daylight-saving transition and then disable the job: each logical fire time produces at most one run, the declared misfire and fairness rules apply, and the disabled job emits no new effects while in-flight work drains  
**Acceptance scenarios:** see ### US-95.2 under Acceptance Criteria  
**Acceptance criteria covered:** `BP-BLUEPRINT-0486-AC-001`

---

## Requirements

### Functional Requirements

- **FR-001** (`BP-BLUEPRINT-0485-001`): A durable database job, outbox row or event MUST be inserted in the same transaction as the domain transition that owns it; a crash between the business commit and the job insert MUST yield atomic rollback or exactly one recoverable job (never a committed transition without its job, never a job without its transition).
- **FR-002** (`BP-BLUEPRINT-0485-001`): Workers MUST claim work atomically with a lease token and expiry (compare-and-set): claim, heartbeat/extend, complete and fail MUST all be predicated on the current lease token; a stale claimant whose lease expired or was reclaimed MUST be unable to complete, fail or re-queue the job (today's `where: { id }` updates are the defect to remove).
- **FR-003** (`BP-BLUEPRINT-0485-001`): Expired leases MUST be recovered by a bounded reclaim that increments attempts, preserves the idempotent effect identity, fails the job when attempts are exhausted, and raises the per-job alert; recovery MUST NOT depend on a particular process or instance staying alive.
- **FR-004** (`BP-BLUEPRINT-0485-001`): Before any external or irreversible effect the worker MUST recheck profile admission, authorization/scope, entitlement and provider gate; a job whose gate closed after enqueue MUST end `cancelled`/`blocked` with a reason and MUST NOT run the effect.
- **FR-005** (`BP-BLUEPRINT-0485-001`): Retry and reconciliation MUST be operation-specific (email, report, import, file scan/purge, provider effect): each declares max attempts, backoff, idempotent effect id (`effect_id`) and a reconcile step for indeterminate outcomes; a timeout MUST NOT be recorded as success.
- **FR-006** (`BP-BLUEPRINT-0485-001`): Vercel cron (and any HTTP trigger) is only a bounded trigger: each invocation has a time and work budget, requires the cron secret, is denied for operations not enabled in the active profile, and process-local queues, timers or listeners MUST NOT be a correctness mechanism.
- **FR-007** (`BP-BLUEPRINT-0486-001`): Every recurring schedule MUST be a versioned policy record declaring timezone and calendar, misfire/catch-up rule, overlap rule, maximum work per run, fairness/starvation rule, disable/drain behaviour and rollback behaviour; the code MUST contain no universal daily or weekly clock time as a rule.
- **FR-008** (`BP-BLUEPRINT-0486-001`): Each logical fire time (policy id + policy version + tenant/scope + logical instant) MUST map to at most one run through a unique key, so overlapping triggers, daylight-saving repeats and calendar changes cannot duplicate an effect; a nonexistent local time (spring forward) and a repeated local time (fall back) MUST follow the declared rule.
- **FR-009** (`BP-BLUEPRINT-0486-001`): Fairness MUST bound starvation: a tenant with a large backlog consumes at most its declared share of a run's maximum work, and a job waiting longer than its declared bound is surfaced as an alert; disable MUST stop new fires immediately, drain in-flight leases deterministically, and be reversible by a new policy version (rollback).
- **FR-010** (`BP-BLUEPRINT-0486-001`): Policy changes MUST be append-only versions with an effective instant and reason; every run records the policy version it executed under, and changing a policy never rewrites a past run.
- **FR-011** (`BP-BLUEPRINT-0485-001`): Every job read surface (`GET /queues/status`, `GET /queues/jobs/:jobId/result`, the operator job list) MUST authorize by catalogued capability plus explicit tenant and leaf-school (`organization_id`) predicates and, for a job result, the requesting principal or a capability over the job's resource (RBAC.md: a role label alone never creates authority); MUST carry an application rate limit with a shared, atomic counter across Vercel instances and an explicit fail-closed outcome (SECURITY_SPEC 1.2), so `@SkipThrottle()` on any job read surface is a defect; and MUST return `last_error` only as a registered error code and reason class, never raw provider text, payload fragments or identifiers of another principal.
- **FR-012** (`BP-BLUEPRINT-0485-001`): Completed, failed, blocked and cancelled job rows and their payloads MUST be purged by a bounded, lease-fenced retention job after a declared, versioned retention period per queue; the purge MUST NOT delete a row that is `pending`/`processing` or still referenced by an unreconciled effect, and MUST itself be idempotent and observable (`job_purged_total{queue}`).

### Global acceptance applicability (BP-GLOBAL-AC-013, generated from the register)

Every owned row carries the per-row cells of `docs/product/PRODUCT_REQUIREMENT_REGISTER.csv` columns `BP_GLOBAL_AC_001..013`. Under BP-GLOBAL-AC-013 and PRODUCT_SPEC section 6 an `APPLIES` cell is discharged by this spec's FRs, Gherkin scenarios and Definition of Done (security/isolation in Data Ownership & Isolation and Security, Privacy & Offline; accessibility in UX Content; offline in Security, Privacy & Offline; operations in Observability & Operations; release in Release Status), and a `PENDING` cell is an open owner/reviewer disposition that blocks approval and activation of the row; it is never read as satisfied.

| Rows | Record kind / profile | `APPLIES` | `PENDING` |
|------|-----------------------|-----------|-----------|
| `BP-BLUEPRINT-0485-001`, `BP-BLUEPRINT-0486-001` | CONTROL_PREREQUISITE / FULL_SCOPE_PROPOSAL_UNAPPROVED | 013 | 001..012 |

---

## Assumptions

- Backend runs as Vercel serverless functions (ADR-002); durable event/push architecture is ADR-003; therefore all coordination is in PostgreSQL, never in memory.
- FIRST_SCHOOL_PORTAL_V1 is online-only and has no private file operations (OWNER-FILE-001: no uploads, downloads, attachments or exports; every `BP-FILE-*` row disabled and absent from the build); the only job families active in that profile are the single-provider e-mail operation (invitation and recovery), the bounded learner-batch worker and operational signals. All other cron routes are denied at the server (`BP-RELEASE-AC-001`).
- This feature owns the generic job/lease/schedule semantics only. File lifecycle states (reserve, confirm, scan, attach, cleanup) and offline intent states are owned by BPB-API-FILE-ISSUANCE / BPA-OFFLINE-RECOVERY; they consume these primitives.
- No schedule values (clock times, intervals, windows, budgets) are fixed here; Vercel cron expressions in `backend/vercel.json` stay trigger frequency only and are deployment configuration.
- Identifier contract and typed errors from feature 94 apply to every job-creating operation.

## Edge Cases

- Two Vercel invocations race to claim the same row: one `FOR UPDATE SKIP LOCKED` winner; the loser gets zero rows and never sees the job.
- Claimant is slow, not dead: its lease expires, another worker reclaims; the slow worker finishes later and its completion is rejected (no lease match) with the job already re-run once; the effect id makes the external call idempotent or reconciles.
- Fall-back hour: local 01:30 occurs twice; the logical fire key prevents two runs; spring-forward 02:30 does not exist; the declared rule (shift to next valid instant or skip with a recorded skip) applies.
- Calendar change (term dates moved) while a run is scheduled: the run executes under the policy version captured at fire time; the new version applies from its effective instant.
- Job disabled mid-run: new fires are suppressed immediately; the in-flight lease finishes or expires and is not re-queued; no row is deleted.
- Tenant restricted or entitlement lapses between enqueue and run: the pre-effect gate recheck blocks the effect; the job is `blocked`, not `failed`, and is retained.
- Cron secret missing/invalid: 401/403 generic, no work; cron on a route disabled by the profile: denied by `ReleaseAdmissionGuard`/profile before any claim.
- Backlog larger than the run budget: the run stops at its time/work bound and reports remaining work; the next trigger continues; no unbounded loop.
- `job_queue.tenant_id` is nullable (global jobs): a global job is allowed only in a closed catalogue class with server-derived scope; it must never process another tenant's data without an explicit tenant predicate.

## Success Criteria

- **SC-001**: Under 200 randomized concurrent-drain runs with injected claimant crashes, no job executes its effect more than once and none is lost; the final status counts equal the injected workload (mutation proof: remove the lease predicate, watch the test fail).
- **SC-002**: A stale claimant's complete/fail/requeue is rejected in 100% of the cases in the lease-fencing suite.
- **SC-003**: Across a simulated daylight-saving transition and a calendar change, each logical fire key yields at most one run and the skipped/repeated-hour rule is applied as declared.
- **SC-004**: After a disable action, zero new fires occur and in-flight work drains within the declared bound; re-enable by new policy version restores the schedule.
- **SC-005**: Both ACs have D2-D5 anchors passing under canonical backend verification; coverage gate 99/99/99/81 unchanged.

---

## Data Ownership & Isolation

Jobs touch tenant data through workers that run as `service_role`, which bypasses RLS; therefore every job payload carries tenant (and leaf-school/resource where applicable) and every worker query re-predicates it (CLAUDE.md rule 8). Cross-tenant control-plane jobs are a closed catalogue class with independent authorization and server-derived scope.

| Rule | Requirement |
|------|-------------|
| **Job scope** | Every tenant-scoped job row stores `tenant_id` (+ `organization_id` for leaf-school work); the worker predicates both when loading the aggregate; a mismatch ends the job `blocked` with a generic reason. |
| **Global jobs** | Rows with null `tenant_id` are allowed only for catalogued platform maintenance (drain, retention); they can read no school content and are enumerated in the operation catalogue (CLAUDE.md rule 5). |
| **Trigger authority** | HTTP triggers require the cron secret (constant-time) and are excluded from the public OpenAPI surface; a caller cannot choose the queue, tenant or operation by parameter. |
| **Schedule authority** | Only the platform operator control plane may create, disable or roll back a schedule policy version; it holds no school-content capability (LB-06-F09). Policy rows are not tenant-editable. |
| **Per-tenant fairness** | Fair share is computed per tenant so one tenant cannot starve another; the statistics never expose another tenant's counts to a school actor. |
| **Denial logging** | Gate-recheck blocks and lease rejections log job id, queue and reason class only, never payloads. |

## Key Entities

- **Job**: durable unit of work: queue, name, payload (no secrets), tenant scope, status (`pending|processing|completed|failed|blocked|cancelled`), attempts, `run_after`, lease (`lease_token`, `lease_expires_at`, `claimed_by`), dedupe key, `effect_id`.
- **Outbox/Event row**: row committed with the owning transition; consumed by a worker; at-least-once delivery with idempotent consumers.
- **Lease**: time-bounded, token-fenced exclusive right to run one job; extended only by the holder; invalid after expiry or reclaim.
- **SchedulePolicy (versioned)**: policy id, version, timezone, calendar reference, misfire rule, overlap rule, max work, fairness rule, enabled flag, effective instant, reason, supersedes.
- **ScheduleRun**: one execution of a policy version for a logical fire instant and scope; unique per `(policy, version, scope, logical_fire_at)`; counters and status.
- **GateDecision**: recorded result of the pre-effect recheck (profile, authorization, entitlement, provider) with reason class.

---

## API Requirements

Jobs are driven by internal trigger routes (excluded from the public OpenAPI surface) plus a small control-plane surface for schedules. Business routes only enqueue through the owning transition (no direct "enqueue job" endpoint).

| Method | Endpoint | Auth / predicate | DTO and response | Errors, idempotency, limits |
|--------|----------|------------------|------------------|-----------------------------|
| `GET` | `/internal/jobs/drain` | Cron secret bearer; profile gate; global class | Drains within a time and work budget (`JOB_DRAIN_BUDGET_MS`, batch size) and returns counts; never accepts queue/tenant parameters | Concurrent invocations safe (lease CAS); 401/403 generic; not idempotent in effect but each job at most once |
| `GET` | `/internal/cron/*` (payment-cleanup, subscription-lifecycle, file-purge, event-feed-retention) | Cron secret; denied unless the row is enabled in the active profile | Each acts only through jobs/policies; returns counts | In FIRST_SCHOOL_PORTAL_V1 only operations in list A may run; others answer a denied result before any claim |
| `GET` | `/platform/job-schedules` (proposed) | Platform operator; control-plane class; no school-content capability | Paged (<= 100) list of policy versions and last runs | Typed errors; read NONE-effect |
| `POST` | `/platform/job-schedules/:id/versions` (proposed) | Platform operator; step-up where the profile requires it | Body: `intent_id`, `base_version`, policy fields, `reason`; creates a new version | 409 on stale base; idempotent by `intent_id`; validated DTO (IANA timezone, bounded numbers) |
| `POST` | `/platform/job-schedules/:id/disable` (proposed) | Platform operator | Body: `intent_id`, `base_version`, `reason`; effect ZERO_OR_ONE | Idempotent; drains in-flight work; audit event |
| `GET` | `/queues/status` (existing `QueueStatusController`) | Today `@Roles(ADMIN, OWNER, PLATFORM_ADMIN)` + `organizationScope`; target: capability + tenant + leaf-school predicate (FR-011); platform operator sees control-plane counts only | Counts by status for the caller's scope; last errors as registered code + reason class only | No cross-tenant counts; <= 100 rows; must drop `@SkipThrottle()` and carry a shared-counter rate limit (FR-011) |
| `GET` | `/queues/jobs/:jobId/result` (existing `JobResultController`, report-card delivery) | Today `@Roles(TEACHER, ADMIN, SCHOOL_ADMIN, PRINCIPAL, DEPUTY_ACADEMICS, DIRECTOR_OF_STUDIES)`, `tenant_id` predicate in `JobResultService` plus `assertReportCardClassAccess` on the persisted class; target: capability-based (FR-011) with the class check kept | `ParseUUIDPipe` id; status + manifest when completed | 404 identical for "absent" and "other tenant/class" (no existence oracle); rate-limited; never returns another principal's payload |

**Current-state delta (verified in the live repo):** `JobDrainService.claim` selects due rows with `FOR UPDATE SKIP LOCKED` and flips them to `processing` with `locked_at = now()`, but `persistJobCompletion` and `handleFailure` update by `where: { id }` only (no lease predicate), and `JobReaperService.reclaimOrphaned` resets rows by `locked_at < cutoff`; `job_queue` has no lease token, `bulk_import_jobs` already has an `owner_token` (the pattern to generalize). `backend/vercel.json` lists crons for drain (every minute), payment-cleanup, subscription-lifecycle (hourly), file-purge (daily) and event-feed-retention (hourly), and `JOB_DRAIN_BUDGET_MS` defaults to 50 s with batch 50.
**Error codes (extend registry):** `JOB.LEASE.LOST`, `JOB.GATE.BLOCKED`, `SCHEDULE.POLICY.STALE_VERSION`, `SCHEDULE.POLICY.INVALID_TIMEZONE` plus feature 94 codes.
**Audit delta (independent review 2026-10-09, read from the live repo):** `queue-status.controller.ts` is decorated `@SkipThrottle()` (no application rate limit on a tenant-data read); `job-result.controller.ts` (`GET queues/jobs/:jobId/result`) was missing from this table and authorizes by role labels; both are brought under FR-011. **Rate limits for the proposed `/platform/job-schedules*` routes:** each route declares its own limiter keyed on the verified operator principal (shared atomic counter, fail-closed on counter-store failure, `429` with the registered retry semantics); numeric values are profile evidence per SECURITY_SPEC 1.2, not invented here. **DTO validation:** every body uses a whitelisted `forbidNonWhitelisted` class-validator DTO; `timezone` validated against the IANA zone list, `max_work` and budgets bounded integers, `reason` 1..500 characters, `intent_id`/`base_version` UUID/integer.

### Cross-spec API conventions (features/README.md, items 1 to 7)

Route paths in this file are relative to the global `/api/v1` prefix (`backend/src/app-setup.ts`). Effectful mutations carry the `Idempotency-Key` header (SECURITY_SPEC 1.5; the existing `IdempotencyInterceptor` also accepts the legacy `X-Idempotency-Key`) plus a body `intent_id`, both bound to `catalogue_operation_id`, actor/scope and semantic digest. An error code here that is not already in `DOMAIN.CATEGORY.SPECIFIC` form is a working label that feature 53 registers in that form in `backend/src/common/errors/error-codes.ts`; statuses come from `ERROR_STATUS_MAP` (no `206`, no `423`). An operation the active profile does not admit answers the single registered disabled-operation response before any domain read (today `503 RELEASE_AUTHORITY_UNAVAILABLE` from `ReleaseAdmissionGuard`; target `404 RELEASE.OPERATION.DISABLED`, and `503 RELEASE.AUTHORITY.UNAVAILABLE` only while the release authority is unavailable, decided O-53-4), and clients discriminate by `code`, never by HTTP status. Target lists are keyset-paginated, default 25 and at most 100 per page; an existing offset-paged route inventoried in this file is current state to migrate, not the target. Any rate limit named here is a provisional planning value applied as a per-route `@Throttle` override on the shared `PostgresThrottlerStorage` tiers (short 5 per 1 s, medium 30 per 10 s, long 120 per 60 s; SECURITY_SPEC 1.2), with counters shared across instances, fail-closed on counter-store failure, `429` with `Retry-After` and no existence leak, calibrated by LB-34.

## Screen Requirements

**Portal (MUI v7), operator control plane `/platform/*`:** a Schedules page listing policy versions (timezone, misfire, overlap, max work, enabled, effective instant), last-run status and a diff between versions; actions **New version**, **Disable** (confirm dialog: "in-flight work will drain; no new runs"), **Roll back to version N**. States: loading, empty ("No schedules defined"), error, denied (non-operator sees nothing), conflict (stale version: reload).
**School staff:** no job screens; where a user-visible job exists (batch import, e-mail delivery) the screen shows `pending|processing|completed|blocked|failed` with text and a reason, never an optimistic success; an indeterminate job shows "outcome being confirmed".
**Native (Flutter):** none in FIRST_SCHOOL_PORTAL_V1; native offline preload and sync (`backend/src/offline`) are consumers of job primitives under BPA-OFFLINE-* and are out of the portal profile.
**Accessibility:** WCAG 2.2 AA; status chips carry text; all actions keyboard operable; timestamps display in the policy timezone with offset.

---

## Data Model Requirements

**Scope columns and delivery path (cross-spec conventions 8, 9 and 18).** Every tenant-scoped table this file proposes or changes (parent, child, fact, event, grant and projection tables alike) carries `tenant_id` and, when school-scoped, the ADR-006 leaf `organization_id`, with composite same-scope foreign keys, even where a row below lists only its distinguishing columns; a `NULL` `organization_id` is never a wildcard, and a table without `tenant_id` must name a proposed closed catalogue class with server-derived scope and independent review. A row below that omits these columns is a defect, not an exemption. Migrations go only through `supabase/migrations/` with RLS enabled; because no D2-D5 task in `PRODUCT_DEVELOPMENT_TASKS.json` declares `supabase/migrations/**`, `backend/prisma/schema.prisma`, `backend/openapi.json` or `packages/**`, delivering any table, column or regenerated client here needs the catalogue-level GRAPH-TASKS rebind first (graph scope rejects undeclared paths; `new_paths` does not widen it).

`job_queue` (existing, expand): add `lease_token uuid`, `lease_expires_at timestamptz`, `claimed_by text`, `dedupe_key text`, `effect_id uuid`, `gate_state text`, `organization_id uuid`; allowed `status` values extended with `blocked|cancelled`; partial unique index on `(queue, dedupe_key) where dedupe_key is not null`; index `(status, lease_expires_at)`. `tenant_id` remains nullable only for catalogued global jobs; a check constraint ties global queues to a closed list. RLS stays enabled with no browser grants.
`job_schedule_policies` (new, append-only): `id`, `policy_key`, `version`, `timezone text` (IANA), `calendar_ref`, `misfire_rule`, `overlap_rule`, `max_work int`, `fairness_rule`, `enabled bool`, `effective_at timestamptz`, `reason`, `supersedes uuid`, `created_by`; unique `(policy_key, version)`; no UPDATE/DELETE grant.
`job_schedule_runs` (new): `id`, `policy_key`, `policy_version`, `scope_tenant_id uuid null`, `logical_fire_at timestamptz`, `status`, `started_at`, `finished_at`, counters; unique `(policy_key, policy_version, coalesce(scope_tenant_id, zero-uuid), logical_fire_at)`.
Migrations: `supabase/migrations/YYYYMMDDHHMMSS_job_leases_and_schedules.sql`, expand-only first (nullable columns), backfill leases for in-flight rows with an expired lease, then contract the unfenced update paths in code; reversible; no generated file hand-edited.

---

## Security, Privacy & Offline

**Threats:** duplicate effects from overlapping triggers or stale workers, lost jobs on crash, cron endpoint abuse, schedule tampering, starvation of one tenant by another, secrets in payloads, running effects after revocation or entitlement lapse. **Controls:** lease CAS fencing, same-transaction outbox, cron secret and profile denial, operator-only append-only policy, fair share, payload secret scan, pre-effect gate recheck.
**PII classes:** job payloads may carry recipient e-mail or learner references; payloads store references (ids), not full records, and results are redacted in logs. Audit events: `job.claimed`, `job.lease_lost`, `job.blocked`, `schedule.version_created`, `schedule.disabled` with ids only.
**Offline:** the portal profile is online-only and the portal offline queue is disabled and purged (LB-18); this feature has no offline-capable portion in FIRST_SCHOOL_PORTAL_V1. For later native profiles, offline intent replay passes through the same gate recheck and lease semantics; arbitrary HTTP mutations are never queued (CLAUDE.md rule 6).
**File jobs:** with OWNER-FILE-001 in force no file job is enabled; when enabled later, scan, attach and cleanup are separately authorized transitions and cleanup never deletes an object referenced by a live attachment.

---

## Non-Functional Requirements

Budgets and thresholds below are targets to be measured and versioned as profile evidence (CLAUDE.md rule 7); none is an invented guarantee. Reference device: a current, obtainable low-end Android phone (2-3 GB RAM) over a constrained 3G-class network for every phone-reachable journey; desktop budgets are measured on the portal in current Chrome/Edge.

- **Budgets:** each trigger invocation is bounded by a time budget and a work budget (defaults are configuration, currently 50 s and batch 50 in code, to be re-measured against the 300 s function limit); claim latency and lease-extension overhead are measured as profile evidence.
- **Scale:** school profile limits (1,500 enrolments, 150 staff, one tenant) imply low job volume; design target is thousands of pending rows with linear claim cost via `(status, run_after)` and `(status, lease_expires_at)` indexes.
- **Availability / RPO-RTO:** a crashed worker is recovered within the lease bound; no acknowledged transition is lost (RPO = database); trigger loss delays but does not lose work. Targets from OWNER-OPS-001 (RTO 4 h, RPO 24 h) are stated as targets, not guarantees. Platform RPO/RTO are evidence-gated (OWNER-OPS-001-TARGETS): no RPO or RTO figure is stated until 7 green backup nights and one real-artifact restore on the production project exist; afterwards RTO 4 h / RPO 24 h are targets claimable only while the backup heartbeat is green (no more than 26 h since the last success), the latest real-artifact restore receipt is no more than 35 days old and the school keeps paper registers and receipt books, and the RTO is replaced by the measured staging-drill value plus 50 percent.
- **Localisation:** schedules use IANA timezones and school calendars (LB-04); no locale-specific text in the job layer.
- **Data retention:** completed/failed/blocked/cancelled job rows are purged after the per-queue retention period (FR-012; recommended default in OPEN question 4: 30 days completed, 90 days failed/blocked/cancelled); schedule policy versions and runs retained as audit records under LB-08.
- **Accessibility:** n/a for the job layer; operator screens meet WCAG 2.2 AA.

---

## Observability & Operations

- **Logs:** structured, redacted: `job_id`, `queue`, `attempt`, `lease_token_hash` (prefix only), `outcome`, `policy_key@version`; never payloads.
- **Metrics:** `job_claim_total`, `job_lease_lost_total`, `job_reclaimed_total`, `job_blocked_total{gate}`, `job_age_seconds{queue}`, `schedule_run_total{policy,status}`, `schedule_skipped_total{reason}`, `schedule_lag_seconds`, per-tenant fair-share usage.
- **Alerts / SLO:** oldest pending job age above the declared bound, reclaim rate spike, repeated lease loss for one job, schedule lag, purge backlog; final thresholds come from measurement (OWNER-OPS-001) and until then the recommended starting thresholds in OPEN question 5 apply (they are falsifiable: each alert has a synthetic-fault test that must fire it in staging); each alert names an owner and runbook. **Release-gate signal:** for the observation window, `job_effect_duplicate_total` (effect ids seen twice by the reconciler) MUST equal 0 and `job_lost_total` (transition committed without its job, detected by the outbox consistency check) MUST equal 0.
- **Audit events:** written with the transition; `schedule.*` events are control-plane facts.
- **Runbooks:** "stuck processing job", "lease storms / double-run suspicion" (check effect ids), "disable a schedule", "DST/calendar change rehearsal", "drain budget exceeded".
- **Support tooling:** operator can list jobs by status/queue (control-plane facts only) and requeue a `blocked` job after the gate reopens; no payload viewing.

---

## Failure Modes & Recovery

| Failure | Detection | User-visible behaviour | Idempotency / reconciliation and recovery |
|---------|-----------|------------------------|--------------------------------------------|
| Worker crash mid-job | Lease expiry; reclaim reports | Pending item shows "processing" then completes | Reclaim increments attempts; effect id makes external call idempotent; exhausted attempts -> failed + alert |
| Overlapping Vercel triggers | Duplicate logical fire key / SKIP LOCKED | None | One lease winner; unique run key; loser does nothing |
| Slow worker finishes after reclaim | Completion rejected (`JOB.LEASE.LOST`) | None | Stale result discarded; only the current lease holder's outcome is persisted |
| Lost response from external provider | Timeout; indeterminate | Shows "outcome being confirmed" | Reconcile by effect id before any retry; never treat timeout as success |
| Gate closes after enqueue (restricted tenant, lapsed entitlement) | Pre-effect recheck | Job shows Blocked with reason | No effect; requeue after gate reopens; audit |
| DST/calendar change | Unique key on logical fire; policy version | Run appears once with the policy version | Declared repeated/nonexistent hour rule; rehearsed in staging |
| Schedule disabled mid-run | Disable event vs in-flight lease | Run shows Draining then Stopped | No new fires; in-flight completes or expires without requeue; new version re-enables |
| Backlog exceeds budget | Run stops at bound | Operator sees remaining count | Next trigger continues; fair-share prevents starvation |
| Revoked authority for the enqueuing actor | Authority recheck at effect | Job Blocked/denied | No effect without current authority; reason class logged |

---

## Rollout, Migration & Feature Flags

- **Release-profile gating:** in FIRST_SCHOOL_PORTAL_V1 only the jobs behind list A rows run; cron routes for disabled rows (payment-cleanup, subscription-lifecycle, file-purge, event-feed-retention) are denied by the server or removed from the deployed `vercel.json` (`BP-RELEASE-AC-001`); the portal queued-write path is disabled and purged (LB-18).
- **Migration order (expand/contract):** (1) add lease and policy columns/tables; (2) deploy workers that write leases while still tolerating unleased rows; (3) backfill leases for rows `processing` at cutover with expired leases; (4) switch complete/fail/requeue to lease-fenced updates; (5) remove the unfenced code paths. Reversible until step 5.
- **Data import:** none. Existing `job_queue` and `bulk_import_jobs` rows continue; `bulk_import_jobs.owner_token` is the model for the generalization.
- **Flag / kill-switch:** schedule disable (operator control plane) and tenant restriction (`BP-TENANT-RESTRICT-001`) are the kill-switches; no client flag.
- **Rollback:** previous worker version remains safe against the additive schema; a bad policy version is superseded by rolling back to the prior version; no destructive down-migration of historical runs.

---

## Dependencies, Risks & Open Questions

- **Upstream:** PostgreSQL (Supabase), Vercel cron (trigger only), cron secret management (OPS-KEYS-001). **Downstream:** e-mail (invitation/recovery), learner batch (feature 96), subscription lifecycle (feature 93), file lifecycle and offline sync (other lanes).
- **Risk: lease clock skew** - mitigated by using database time for lease expiry. **Risk: lease length too short/long** - mitigated by per-operation lease declared in the contract and measured. **Risk: migration of in-flight jobs** - mitigated by expand/contract and backfill rehearsal in staging (LB-30).
- **Risk: the feature name suggests files/offline are delivered here** - they are not; Out of Scope links the owners to avoid false completeness claims.
- **OPEN question 1:** lease durations and heartbeat cadence per queue - owner: engineering lead, evidence from measurement (LB-33); decision id OWNER-OPS-001 targets (DECIDED as targets, per-queue values open).
- **OPEN question 2:** which misfire rule applies to each recurring job (skip vs bounded catch-up) - owner: product/operations; decision id OWNER-OPS-001-JOURNEYS (journeys decided, per-job misfire rule not).
- **OPEN question 3:** whether the role-label authorization on `queues/status` and `queues/jobs/:jobId/result` is migrated to catalogued capabilities inside this feature or under BPA-PRINCIPAL-CAPABILITIES - owner: engineering lead; recommended default: this feature adds the tenant + school predicates, rate limit and redaction now (FR-011) and consumes the capability ids from BPA-PRINCIPAL-CAPABILITIES when they exist.
- **OPEN question 4:** per-queue job-row retention periods - owner: accountable owner under LB-08 (OWNER-LEGAL-001); recommended default: 30 days for `completed`, 90 days for `failed|blocked|cancelled`, payloads nulled at completion where the result is no longer needed.
- **OPEN question 5:** starting alert thresholds before measurement - owner: operations (OWNER-OPS-001); recommended defaults: oldest `pending` age > 10 min on the drain queue (trigger is every minute), the same job losing its lease 3 times within 1 h, schedule lag > 2x the policy interval, any `job_effect_duplicate_total` increment (page immediately).

- **Write boundary (DECIDED 2026-10-09: STRUCT-CATALOGUE-REBIND for the shared paths; the module and test paths named here are not yet enumerated in STRUCT-MODULE-PATH-WIDEN and need the same per-feature GRAPH-TASKS edit before the owning task starts; executed as governed GRAPH-TASKS edits, not yet landed):** the declared D3-D5 write ceilings of this feature cover only `backend/src/files`, `backend/src/offline` and `backend/src/queues`, plus the D2/D5 spec files named in `new_paths`. No task in `PRODUCT_DEVELOPMENT_TASKS.json` or `PRODUCT_TASK_BOUNDARIES.json` lists `supabase/migrations/**` or `backend/prisma/schema.prisma`, and generated contract files are tracked separately (`GENERATED_CONTRACT_PATHS.json`). The tables, columns and routes proposed in this spec (`job_queue` lease columns, `job_schedule_policies`, `job_schedule_runs`, the `/platform/job-schedules` routes) therefore cannot be delivered inside the current boundary. Before D3 starts the engineering lead must either widen the ceiling or add a migration task for this feature, or reduce the data model to what the ceiling permits. Owner: engineering lead (graph lane); no owner-decision id exists (this is a boundary revision, not a queue item).

### Decisions applied 2026-10-09

On 2026-10-09 the owner delegated every open decision raised by these specs ("for all decisions, i let you make them all using the advisor."). The decisions below are recorded in `docs/product/owner-decisions/OWNER_DECISIONS_2026-10-07.md`, section "Decisions 2026-10-09 (owner delegation via advisor)", on branch `feature/owner-decisions-2026-10-07`, with the full text, rationale and authorities of each. Every item this file labels open, every "recommended default" and every open question in this file that one of these decisions answers is closed by it: the decision id and value below govern over any older wording in this file. DECIDED-PENDING-EVIDENCE values bind as the provisional target until the named evidence exists. OWNER-ONLY items stay open and are the owner's act. None of this enables an operation: enablement still needs the signed receipts (PROFILE-R1, PROFILE-R2, TRUST-R1, TRUST-R2).

- **STRUCT-CATALOGUE-REBIND** (DECIDED). Should the graph task catalogue (PRODUCT_DEVELOPMENT_TASKS.json) let feature tasks write the shared schema, migration, OpenAPI and client-projection files they need (README structural item; convention 18)? **Decided value:** One governed catalogue-level data rebind through a GRAPH-TASKS scope (executed by the catalogue-rebind lane, not by this file) adds `supabase/migrations/**`, `backend/prisma/schema.prisma`, `backend/openapi.json` and `packages/**` to every D3/D4 task whose spec proposes a table, column, index, route DTO or regenerated client, plus `docs/database-schema.md`, `docs/architecture/RBAC.md` and `docs/architecture/ROUTE_CLASSIFICATION.md` to the D3/D4 tasks that change a table, capability or route, and `docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md` to the D1 task of every feature that needs a NEW-CLAUSE. Binding rules: `new_paths` in an anchors file never widens graph scope; no criterion is satisfied by placing its logic or test in an unrelated in-scope file; a D3 that needs a migration is not IMPLEMENTED or VERIFIED until the rebind receipt exists; generated files change only through the pinned generators (`packages/**` generated outputs, `backend/openapi.json` via swagger:export) and migrations follow rule 5 (RLS, `tenant_id`, leaf `organization_id` where school-scoped, or a declared closed class); concurrent writers serialize through the graph scope-conflict rule. Per-change GE receipts stay owner acts.
- **STRUCT-GLOBAL-AC-PENDING** (OWNER-ONLY). PENDING cells in the register's BP_GLOBAL_AC_001..012 columns on every feature's requirements (the 'global acceptance applicability' OPEN in each spec). **Decided value:** Disposition rule decided and binding: no atomic requirement is activated and no control prerequisite is cited as satisfied until each `BP-GLOBAL-AC-001..012` cell is APPLIES with evidence or `N/A:<decision-receipt-ref>`; N/A is never inferred from a feature being disabled. The cell values come only from the second blind independent review (LB-06-K14) reconciled with the first, then the owner's receipts (LB-06-K11 groups, R1). Rows outside the profile keep PENDING and stay disabled. Stays open, owner-only.
- **O-53-4** (DECIDED). The one registered response for a profile-disabled or unadmitted operation (also README design change 5 and former O-41-1). **Decided value:** An operation not in the release is absent (router 404). A compiled-but-unadmitted operation answers a byte-identical `404` with the registered code `RELEASE.OPERATION.DISABLED` (retryable=false, also emitted for unregistered routes). While the release authority itself is unavailable, product routes answer `503 RELEASE.AUTHORITY.UNAVAILABLE` (retryable=true), replacing the unregistered `RELEASE_AUTHORITY_UNAVAILABLE`. Clients discriminate by code only. Entity-level not-found codes inside an admitted operation are unchanged. The blanket 503 stays the containment from Stage A until per-operation admission ships (LB-35). Every denial is audited without payload.
- **DC-5** (DECIDED). Consistency-pass change 5: RELEASE.OPERATION.DISABLED as a working code name. **Decided value:** `RELEASE.OPERATION.DISABLED` is the final registered name (status 404 per O-53-4); `RELEASE.AUTHORITY.UNAVAILABLE` (503) is the second registered code.
- **LB-08-COUNSEL-ENGAGE** (OWNER-ONLY). LB-08: engage qualified legal/privacy counsel (and DPO duties) in the first school's jurisdiction, sign the data-processing agreement and approve subprocessors and public texts. **Decided value:** Owner act: engage counsel memo-first the week the country is named (2026-10-16); go/no-go memo 2026-10-30; draft matrix, DPA and transfer analysis 2026-11-13; final 2026-11-27; signed by 2026-12-04 (cutover precondition C-5). Until then no real learner or staff data in any environment, staging included. Stays open, owner-only.
- **LB-08-RETENTION** (DECIDED-PENDING-EVIDENCE). Retention and legal-hold periods across 40+ specs (audit facts, operational logs, files, messages, tickets, membership history, reading history, visitor/round/incident evidence, archived tenants, events, receipts, job rows, error reports, signals, outbox payloads, consumed-invitation hashes). **Decided value:** Counsel sets every period in the LB-08 matrix; no retention period is defaulted in code (convention 14) and nothing is collected for real before the matrix exists. Provisional planning targets handed to counsel as the brief: platform audit facts and denial facts referencing restricted domains never shorter than the longest case retention the matrix sets (feature 10); visitor entries and round observations 12 months, incident evidence per matrix with legal hold (feature 33); non-financial provider receipts 13 months, financial receipts kept with the financial record they settle (feature 55); job rows 30 days completed and 90 days failed/blocked/cancelled with payloads nulled at completion (feature 95); backend error reports at most 30 days (LB-26, feature 83); event feed: no promised horizon, full resync beyond the watermark (feature 26); tertiary signal/evidence per feature 85 NFR; archived-tenant deletion after confirmed data return within counsel's period, with backup age-out shorter than the deletion promise or purge-on-request (LB-06-F12, LB-08-RIGHTS-INCIDENT). Every implementation reads the period from a versioned policy row and refuses to purge or to promise retention when the row is absent. Evidence that changes it: counsel's signed matrix (draft 2026-11-13, final 2026-11-27).
- **LB-33** (DECIDED-PENDING-EVIDENCE). Performance and capacity budgets introduced by specs: circulation desk (23), revocation propagation and authorization overhead (30), revocation bound (21), timetable slot bounds (89), lease/heartbeat per queue (95), lease and change-log retention (57), export row/byte limits (52), file-proxy exposure (26), audit detection SLO and checkpoint cadence (78), replay window (56). **Decided value:** Adopt each spec's stated value as a provisional planning target, never a claim: loan/return/reserve p95 <= 400 ms and catalogue page p95 <= 600 ms and <= 50 KB gzip (23); revocation propagation p99 <= 5 s and authorization overhead p95 <= 10 ms (21, 30); 2,000 slots per timetable version and 500 per request (89); file proxy 1 MiB or 30 s per boundary (26); audit checkpoint every 1,000 facts or 5 minutes, verifier every 15 minutes, detect and page within 30 minutes (78); lease durations declared per operation and measured (95, 57). Journey latency thresholds are then frozen at 1.5 x measured staging p95 (OWNER-OPS-001-JOURNEYS). Evidence that changes it: LB-24/LB-33 staging measurements recorded with the device specification.
- **OPS-ALERTING-THRESHOLDS** (DECIDED-PENDING-EVIDENCE). Alert thresholds and on-call routes introduced by specs (README item 'alert thresholds under OPS-ALERTING-001'): 03, 05, 09, 16, 23, 28, 29, 33, 36, 38, 55, 56, 63, 64, 66, 68, 73, 78, 82, 83, 86, 91, 93, 95, 96. **Decided value:** Adopt each spec's stated recommended default as the provisional threshold, routed through the OPS-ALERTING-001 stack (Checkly plus Pushover default, Better Stack fallback) to the solo on-call owner. Invariant breaches page at a threshold of one and are never tuned away: publication without consent read or public projection without PUBLISHED record (03), double open loan for one copy (23), any job_effect_duplicate_total increment (95), any admission without a capability owner or impersonation row without expires_at (82), any committed audit-write failure (03). Age/ratio alerts start at the spec defaults (for example 09: 1 h/24 h indeterminate, 10 min outbox, 2 school days untriaged; 56: provider-effect indeterminate ticket 15 min, page 4 h, payment-class 1 h; 95: pending > 10 min, 3 lease losses in 1 h, lag > 2x interval; 96: accept failures > 5 per invitation per hour or 3x trailing rate; 82: cross-scope denials > 5x trailing 7-day hourly mean, minimum 20/h; 28: > 20 denials per class in 15 min or 3x median after a generation change; 38: open uncertain handover 10 min; 63: stale cue 5 school days; 91: conflicted component 10 school days as a rule value). Evidence that changes it: alert volume and false-positive rate over staging and the 28-day observation window (only age/ratio thresholds may move; invariant pages stay at one).
- **PROFILE-R1-ENVELOPE** (OWNER-ONLY). PROFILE-R1 approval of FIRST_SCHOOL_PORTAL_V1 and the ADR-007 signed envelope, including TRUST-R1/R2 receipts and signer identities (39 Q1, 80, 08). **Decided value:** Content as amended by LB-05 (LB-10, ADR-007-A1..A7), subject to reconciliation with the second blind LB-06-K14 review (the more conservative outcome stays): 54 rows, or 55 if the reviewer splits enrolment (J-C25), or 46 without the academic policy by 2026-11-06. The receipts are owner acts: TRUST-R1 by 2026-10-30, R1 after the reconciled second review (target 2026-11-06 to 2026-11-13), TRUST-R2 by 2026-11-16, R2 2026-11-20, plus the boot-root and release-approver keys. Until signed, ADR-007 stays Proposed and no row is ENABLED. Stays open, owner-only.
- **O-81-3** (DECIDED-PENDING-EVIDENCE). Are RTO 4 h / RPO 24 h approved? **Decided value:** Evidence-gated targets only: no RPO or RTO statement until 7 green backup nights and one real-artifact restore on the production project; then claimable only while the heartbeat is green (<= 26 h) and the restore receipt is <= 35 days old with paper dual-running; RTO replaced by the measured drill value plus 50 percent. Evidence that changes it: the 7 nights and the restore receipt (earliest about 2026-12-01).
- **O-95-2** (DECIDED). Misfire rule per recurring job. **Decided value:** Default skip-and-record (one misfire event, no catch-up); bounded catch-up of at most one run only for idempotent jobs whose missed run leaves state inconsistent (expiry and retention sweeps, backup heartbeat checks); each job declares its rule in the schedule policy.
- **O-95-3** (DECIDED). Where the queues/status role-label authorization is migrated. **Decided value:** Feature 95 adds tenant and school predicates, rate limit and redaction now (FR-011) and consumes capability ids from feature 30 when they exist.
- **OWNER-ONLY-ACTIONS** (OWNER-ONLY). Owner-only actions these decisions depend on (not decidable by an agent). **Decided value:** Money, contracts, counsel, secrets, merges, GitHub billing, naming the school and per-change GE approvals stay the owner's acts, with the dates in the record (first: off-site dump copy by 2026-10-10 21:17 CDT; country by 2026-10-16; legal identity by 2026-10-23; TRUST-R1 by 2026-10-30). Stays open, owner-only.


---

## Testing Strategy & Quality Gates

| Layer | Scope for this feature | Where | Gate |
|-------|------------------------|-------|------|
| Unit (pure policy) | decision functions for every AC, no I/O | `backend/src/common/graph-workflow-files-offline-jobs-policy-helper.spec.ts` | JEST via canonical backend battery |
| Service / integration | domain behaviour, concurrency, scope predicates; real PostgreSQL for compare-and-set, uniqueness and Serializable cases (existing `*.integration.spec.ts` pattern) | D3 spec files named in the Test Coverage Map | canonical backend battery (Docker), coverage 99/99/99/81 (lines/stmts/funcs/branches) |
| Contract | DTO bounds, OpenAPI document, generated TypeScript (`packages/shared`) and Dart (`packages/dart-sdk`) clients | DTO specs, `backend/openapi.json`, SDK contract checks | CI `openapi-freshness` (`cd backend && npm run swagger:export`), `scripts/check-openapi-freshness.mjs` |
| Surface (portal / native) | screens and states, denied/empty/error/offline, accessibility | D4 anchors (Vitest `pnpm --filter @brightpath/portal test`; Playwright where named; Flutter `cd apps/flutter && FLUTTER_SUPPRESS_ANALYTICS=true flutter test`) | portal and Flutter suites |
| Acceptance | every PRODUCT_SPEC acceptance criterion as one scenario | `backend/src/common/graph-workflow-files-offline-jobs-acceptance.spec.ts` | graph D5 completion |
| Load / performance | list and batch endpoints at the profile limits on a constrained network profile | `k6/` and `load-tests/` scripts | calibrated by LB-33 / LB-34, not invented here |
| Security | wrong tenant / school / resource, stale or revoked authority, role-label-only claims, replay with changed payload, PII-in-logs scan | negative cases inside the D3/D4/D5 specs | `INV-AUTHZ-*` and `INV-VERIFY-*` clauses; semgrep ratchet |

**Mandatory gates before any "fixed" claim:** `docker info` first (a dead daemon gives a false green), then `node scripts/canonical-backend-verification.mjs run` and, immediately before reporting, `node scripts/canonical-backend-verification.mjs check`; `bash scripts/ci-local-gates.sh` (includes the `tsc` gate, which matters because ts-jest is transpile-only); lint with zero warnings; god-file caps (service <= 200, controller <= 150, portal src <= 300, flutter lib <= 200 lines); `bash scripts/semgrep-invariants-ratchet.sh` (count may not exceed `.semgrep-baseline`); `node scripts/check-migration-only-ddl.mjs` for migrations; the mutation proof (revert, watch fail, restore, watch pass) is the conformance proof for each controlling guard.

---

## DevSecOps & Supply Chain

**STRIDE (per operation family):**

| Threat | Scenario | Control |
|--------|----------|---------|
| Spoofing | forged cron trigger or a worker claiming under another identity | cron secret bearer (constant-time compare), lease token bound to the claimant, profile gate before any claim |
| Tampering | altering a job payload or a schedule policy to change the effect | payload holds references not secrets; policy rows append-only with operator-only writes and audit |
| Repudiation | who disabled a schedule or created a version | `schedule.*` audit events with operator id, reason and `intent_id` in the same transaction |
| Information disclosure | payloads or results in logs; cross-tenant queue statistics | redacted logs; per-tenant statistics; no payload viewer in support tooling |
| Denial of service | one tenant floods the queue or a trigger loops forever | time and work budget per invocation, per-tenant fair share, bounded attempts, disable switch |
| Elevation of privilege | job runs an effect after authority/entitlement was revoked | gate recheck before effect; blocked state; lease fencing prevents stale workers acting |

**OWASP mapping:** OWASP API Top 10 2023: API4 unrestricted resource consumption (budgets, fairness), API6 sensitive business flows (idempotent effects), API8 security misconfiguration (cron secret, trigger exposure), API10 unsafe consumption of APIs (provider effects reconciled, timeouts not success). ASVS V1 architecture, V8 data protection, V11 business logic, V13 API.

- **SAST/DAST:** new invariants go into `.claude/semgrep/brightpath-invariants.yml` (never a one-off script) and are held by the ratchet; the PreToolUse guards (`god-files-guard`, `guard-invariants`, `guard-dangerous-bash`) are not bypassed; any DAST pass uses the authorized pentest profile against a local/non-production target only.
- **Secrets:** none in code, tests or fixtures; keys, cron secret, mail and provider credentials live in environment/secret stores with rotation per OPS-KEYS-001; test fixtures use synthetic values; logs and audit rows carry ids, never secrets.
- **Dependencies:** no new runtime dependency is expected; if one is proposed it needs licence review, maintenance status, CVE check, exact pinned version and lockfile update (pnpm / backend lockfile) before merge.
- **SBOM / signed release:** no change to the SBOM shape expected; any new package, migration or generated artifact enters the artifact manifest (ADR-007) and the build provenance; hand-edited generated files fail the freshness gates.
- **Least privilege:** workers and controllers use the narrowest service role and explicit tenant/school predicates; browser roles have no table grants on the new tables; control-plane operations are operator-only with no school-content capability.

---

## Code Quality & Consistency

- **Layering:** controller (thin, DTO-validated, Swagger-decorated) -> service (<= 200 lines) -> helper/guard (uncapped, single responsibility); errors only through `DomainException` / the registered `ErrorCode` set and the typed envelope; no ad-hoc `HttpException` strings.
- **Reuse (named):** `JobDrainService`, `JobReaperService`, `PgQueueService`/`QueueService`, `job-completion.ts`, `queue-edge-contracts.spec.ts`, `CronSecretGuard`, `FilesCronController`, `BulkImportProcessorService` (`owner_token` pattern), `tenant-timezone.util`, `time-of-day.helper`, `utc-calendar-day`; lease logic is a new `job-lease.helper.ts` so `job-drain.service.ts` stays under 200 lines.
- **Naming:** snake_case tables/columns (Prisma/PostgreSQL), kebab-case files, `*.helper.ts` / `*-guard.ts` for extracted logic, spec files beside the unit; operation ids follow the catalogue convention assigned by LB-09.
- **Generated code:** `apps/portal/src/integrations/supabase/types.ts`, `client.ts`, `supabase/config.toml` and generated OpenAPI clients are never hand-edited; regenerate through the pinned scripts and review the whole diff.
- **Consistency with siblings:** same idempotency, pagination (<= 100), error-envelope and audit-in-transaction patterns as the neighbouring features listed under Depends on; any intentional divergence is recorded in the PR.

---

## UX Content, Design System & Accessibility

- **Design system:** MUI v7 with `sx`/`styled()` on web (no Tailwind, no other UI kit); Material 3 / Cupertino on native; shared tokens (spacing, colour, typography) from the existing theme; no new colour used as the only carrier of meaning.
- **Operator Schedules page:** table with columns policy, version, timezone, misfire, overlap, max work, enabled, effective; row action menu **New version**, **Disable**, **Roll back**; version diff drawer; state chips with text (Enabled, Disabled, Draining).
- **Copy:** "Disable this schedule? In-flight work will finish; no new runs will start." / "This schedule changed. Reload to see the latest version." / job status "Waiting to run", "Running", "Blocked: approval or access changed", "Needs attention".
- **Microcopy rules:** plain language, say what happened and what to do next, no internal ids or stack text, no blame; error text maps from the registered error code; destructive actions state their consequence before confirm.
- **Localisation / RTL:** strings externalised; English only in FIRST_SCHOOL_PORTAL_V1; layout uses logical properties so right-to-left scripts and long, multi-part names do not break; dates, numbers and currency formatted per locale from exact values.
- **Responsive / low bandwidth:** works at phone width with a 16px gutter and no horizontal page scroll; lists paged (<= 100); no large images; skeletons instead of spinners that block; data cost per screen measured on the reference constrained network.
- **WCAG 2.2 AA checks and how tested:** keyboard-only path through every action (Playwright/Vitest user-event), visible focus, focus return after dialogs, programmatic names and roles for icon buttons, status/error announced via live regions, contrast >= 4.5:1 text and 3:1 UI, touch targets >= 48 x 48 CSS px on web and 48 dp on native (UX_SPEC section 7; the WCAG 2.2 24 x 24 px floor only as a recorded exception), no motion-only cues; automated axe pass in the component tests plus a manual screen-reader pass recorded in the PR.

---

## Compliance & Data Governance

- **Data classes:** job rows hold references and operational metadata; payloads that carry recipient e-mail follow staff-contact handling and are purged after the debugging window.
- **Minimisation / retention:** completed rows retained for the window set by the operations decision, then purged by a bounded job; schedule policy versions and runs retained as audit records.
- **Subject access / erasure:** payload references allow inventory by principal; a rights/erasure case includes queued payloads and results (primary data, caches, provider copies) per BLUEPRINT 17.12.
- **Processors:** the single mail provider (OWNER-PROVIDER-001) is the only external effect in the first profile; no cross-border transfer introduced here.
- **Cross-links:** legal matrix, minimum fields, lawful basis, DPO duties and retention are decided in LB-08 (OWNER-LEGAL-001) and are not invented here; telemetry limits follow LB-26; exports and data return follow OWNER-EXPORT-001 and the LB-06-F12 increment. Nothing in this feature claims legal compliance in any country (CLAUDE.md rule 7); the release profile names the one country and jurisdiction it supports.

---

## Documentation & Support

- **API documentation:** Swagger decorators on every endpoint, regenerated `backend/openapi.json`, request/response examples with exact-money strings and error codes; living reference files listed under Agent implementation request.
- **Runbooks:** stuck processing job, lease storm, disable a schedule, DST/calendar rehearsal, drain budget exceeded; operator guide for the Schedules page.
- **Reference:** a table of all recurring jobs with owner, policy key, timezone source and misfire rule is kept in `docs/` and checked against `vercel.json` in CI.
- **Release notes / training / support:** a release-note entry per profile enablement; a one-page staff guide per enabled screen; support routes follow the OWNER-OPS-001 on-call decision (solo, school hours); runbook links are added to `docs/LAUNCH_RUNBOOK.md` when a runbook above is new.

---

## Blueprint Reconciliation

BLUEPRINT.md section 17.10 (Jobs, events and schedules) is the source for both requirements; sections 17.8 (files) and 17.9 (offline intent) are the consumers and are owned by other features. Reconciled through BP-CAND-0485 and BP-CAND-0486. Both rows are `FULL_SCOPE_PROPOSAL_UNAPPROVED`, with every `BP_GLOBAL_AC_001..012` cell unresolved.

### Blueprint spans behind this feature

| Requirement | Register profile / source class | Candidate | Span | BLUEPRINT.md lines | Class |
|-------------|-------------------------------|-----------|------|--------------------|-------|
| `BP-BLUEPRINT-0485-001` | FULL_SCOPE_PROPOSAL_UNAPPROVED / BLUEPRINT_DERIVED_PENDING_RECONCILIATION | `BP-CAND-0485` | `BP-SPAN-0762` | 3913-3919 | NORMATIVE |
| `BP-BLUEPRINT-0486-001` | FULL_SCOPE_PROPOSAL_UNAPPROVED / BLUEPRINT_DERIVED_PENDING_RECONCILIATION | `BP-CAND-0486` | `BP-SPAN-0763` | 3919-3924 | NORMATIVE |

### Contradictions and resolutions

| # | BLUEPRINT.md says | Conflicts with | Resolution |
|---|-------------------|----------------|------------|
| BR-01 | 3913-3919: "Vercel cron is only a bounded trigger." | `backend/vercel.json` crons run every minute / hourly / daily; `JOB_DRAIN_BUDGET_MS` default 50 s inside a 300 s function | Consistent with the Blueprint; the delta is the missing lease fence, recorded in the API notes. The trigger frequency is deployment configuration, not product policy. |
| BR-02 | 3919-3924: "There are no universal daily/weekly clock times in this Blueprint." | `backend/vercel.json` carries fixed UTC expressions (`30 3 * * *` file-purge, `15 * * * *` retention, `0 * * * *` subscription lifecycle) | Resolved: Vercel expressions stay as UTC trigger frequency only; whether a logical fire happens, for which tenant timezone/calendar, is decided by the versioned policy (FR-007/FR-008). No clock time is a product rule. |
| BR-03 | 3913-3919: workers "atomically claim with lease/CAS" | Code claims by status flip and finishes by id only | Resolved by FR-002 and the migration plan; this is an implementation gap, not a spec conflict. |
| BR-04 | 3913-3919 / 3880-3910: files and offline jobs in the chapter | OWNER-FILE-001 and LB-18: no private file operations and no offline portion in release 1 | Resolved as scoping: the file and offline consumers stay disabled in FIRST_SCHOOL_PORTAL_V1; this feature ships only generic job primitives. Decision ids: OWNER-FILE-001, OWNER-UX-001 (DECIDED). |
| BR-05 | 3913-3919: "recheck profile/authorization/entitlement/provider gates before effect" | ADR-007 (PROPOSED) supplies the signed profile decision; today only blanket containment exists | OPEN: the profile gate is implemented against the interface only; the real signed-decision recheck waits for ADR-007 acceptance. Decision ids: ADR-007 amendments A1-A7 and LB-10 D10-1..9 (decided under the owner delegation of 2026-10-07 but not owner-ratified: TRUST-R1/R2 receipts pending; ADR-007 stays PROPOSED). |

---

## Acceptance Criteria (Gherkin)

### US-95.1 — One durable lease owns each operation

#### Scenario: Overlapping Vercel triggers and a crashed claimant leave one durable lease owner (`BP-BLUEPRINT-0485-AC-001`, requirement `BP-BLUEPRINT-0485-001`)
*   **Given** one due job and two concurrent drain invocations
*   **When** both attempt to claim the job and the first claimant crashes after claiming
*   **Then** exactly one invocation holds a valid lease token
*   **And** the crashed claimant's lease expires and the job is reclaimed by another worker and run once
*   **And** no process-local queue, timer or listener is involved in the outcome

#### Scenario: A stale claimant cannot complete or fail the job (`BP-BLUEPRINT-0485-AC-001`, requirement `BP-BLUEPRINT-0485-001`)
*   **Given** a job whose lease expired and was reclaimed by worker B
*   **When** worker A, the slow original claimant, calls complete or fail
*   **Then** the update is rejected with `JOB.LEASE.LOST` and the job state is unchanged
*   **And** worker B's result is the only one persisted

#### Scenario: A crash between the business commit and the job insert is atomic (`BP-BLUEPRINT-0485-AC-001`, requirement `BP-BLUEPRINT-0485-001`)
*   **Given** a domain transition that must enqueue a job
*   **When** the instance crashes inside the transaction or immediately after commit
*   **Then** either both the transition and its job exist, or neither does
*   **And** an expired claim recovered on another instance runs the job once and revoked authority prevents a new effect

---

### US-95.2 — Versioned schedule timezone, misfire, fairness and disable policy

#### Scenario: Overlapping runs across a daylight-saving change then disable produce no duplicate or starved effect (`BP-BLUEPRINT-0486-AC-001`, requirement `BP-BLUEPRINT-0486-001`)
*   **Given** a recurring job under policy version 3 in the tenant timezone with a declared misfire, overlap and fairness rule
*   **When** two runs overlap across the daylight-saving transition and the operator then disables the job
*   **Then** each logical fire key produced at most one run under the declared repeated-hour rule
*   **And** the declared misfire rule decided the catch-up exactly once
*   **And** after disable no new run starts and in-flight work drains deterministically
*   **And** no tenant waited beyond its declared starvation bound

#### Scenario: A schedule change is a new version and never rewrites a past run (`BP-BLUEPRINT-0486-AC-001`, requirement `BP-BLUEPRINT-0486-001`)
*   **Given** policy version 3 has executed runs
*   **When** the operator creates version 4 with a different calendar reference
*   **Then** past runs still show version 3 and the new rule applies from the effective instant
*   **And** a stale base version is refused with `SCHEDULE.POLICY.STALE_VERSION`

---

## Test Coverage Map

Every row below is one `ac_map` entry of one graph task, in `ac_map` order; the same anchors are machine-readable in `features/anchors/BPB-WORKFLOW-FILES-OFFLINE-JOBS.json`. D1 is the specification trace; D2 is the pure policy helper; D3 is backend domain behaviour; D4 is the surface (controller contract, portal, native) behaviour; D5 is the cross-cutting acceptance proof.

| Scenario | Task | Requirement | AC | Executable anchor |
|----------|------|-------------|----|-------------------|
| US-95.1 Overlapping Vercel triggers and a crashed claimant leave one durable lease owner | `PRODUCT-D1-BPB-WORKFLOW-FILES-OFFLINE-JOBS` | `BP-BLUEPRINT-0485-001` | `BP-BLUEPRINT-0485-AC-001` | `SPEC-CASE requirement-trace` |
| US-95.2 Overlapping runs across a daylight-saving change then disable produce no duplicate or starved effect | `PRODUCT-D1-BPB-WORKFLOW-FILES-OFFLINE-JOBS` | `BP-BLUEPRINT-0486-001` | `BP-BLUEPRINT-0486-AC-001` | `SPEC-CASE requirement-trace` |
| US-95.1 Overlapping Vercel triggers and a crashed claimant leave one durable lease owner | `PRODUCT-D2-BPB-WORKFLOW-FILES-OFFLINE-JOBS` | `BP-BLUEPRINT-0485-001` | `BP-BLUEPRINT-0485-AC-001` | `JEST-CASE backend/src/common/graph-workflow-files-offline-jobs-policy-helper.spec.ts::Graph workflow-files-offline-jobs policy helper BP-BLUEPRINT-0485-AC-001 gives one durable CAS lease owner per operation and recovers expired claims without a process-local queue` |
| US-95.2 Overlapping runs across a daylight-saving change then disable produce no duplicate or starved effect | `PRODUCT-D2-BPB-WORKFLOW-FILES-OFFLINE-JOBS` | `BP-BLUEPRINT-0486-001` | `BP-BLUEPRINT-0486-AC-001` | `JEST-CASE backend/src/common/graph-workflow-files-offline-jobs-policy-helper.spec.ts::Graph workflow-files-offline-jobs policy helper BP-BLUEPRINT-0486-AC-001 honours versioned timezone misfire fairness and disable policy without duplicate or starved effects` |
| US-95.1 Overlapping Vercel triggers and a crashed claimant leave one durable lease owner | `PRODUCT-D3-BPB-WORKFLOW-FILES-OFFLINE-JOBS` | `BP-BLUEPRINT-0485-001` | `BP-BLUEPRINT-0485-AC-001` | `JEST-CASE backend/src/queues/job-drain.service.spec.ts::JobDrainService BP-BLUEPRINT-0485-AC-001 gives one durable CAS lease owner per operation and recovers expired claims without a process-local queue` |
| US-95.2 Overlapping runs across a daylight-saving change then disable produce no duplicate or starved effect | `PRODUCT-D3-BPB-WORKFLOW-FILES-OFFLINE-JOBS` | `BP-BLUEPRINT-0486-001` | `BP-BLUEPRINT-0486-AC-001` | `JEST-CASE backend/src/queues/queue-edge-contracts.spec.ts::queue edge contracts BP-BLUEPRINT-0486-AC-001 honours versioned timezone misfire fairness and disable policy without duplicate or starved effects` |
| US-95.1 Overlapping Vercel triggers and a crashed claimant leave one durable lease owner | `PRODUCT-D4-BPB-WORKFLOW-FILES-OFFLINE-JOBS` | `BP-BLUEPRINT-0485-001` | `BP-BLUEPRINT-0485-AC-001` | `JEST-CASE backend/src/queues/job-queue.controller.spec.ts::JobQueueController BP-BLUEPRINT-0485-AC-001 gives one durable CAS lease owner per operation and recovers expired claims without a process-local queue` |
| US-95.2 Overlapping runs across a daylight-saving change then disable produce no duplicate or starved effect | `PRODUCT-D4-BPB-WORKFLOW-FILES-OFFLINE-JOBS` | `BP-BLUEPRINT-0486-001` | `BP-BLUEPRINT-0486-AC-001` | `JEST-CASE backend/src/queues/job-queue.controller.spec.ts::JobQueueController schedule policy BP-BLUEPRINT-0486-AC-001 honours versioned timezone misfire fairness and disable policy without duplicate or starved effects` |
| US-95.1 Overlapping Vercel triggers and a crashed claimant leave one durable lease owner | `PRODUCT-D5-BPB-WORKFLOW-FILES-OFFLINE-JOBS` | `BP-BLUEPRINT-0485-001` | `BP-BLUEPRINT-0485-AC-001` | `JEST-CASE backend/src/common/graph-workflow-files-offline-jobs-acceptance.spec.ts::Graph workflow-files-offline-jobs acceptance BP-BLUEPRINT-0485-AC-001 gives one durable CAS lease owner per operation and recovers expired claims without a process-local queue` |
| US-95.2 Overlapping runs across a daylight-saving change then disable produce no duplicate or starved effect | `PRODUCT-D5-BPB-WORKFLOW-FILES-OFFLINE-JOBS` | `BP-BLUEPRINT-0486-001` | `BP-BLUEPRINT-0486-AC-001` | `JEST-CASE backend/src/common/graph-workflow-files-offline-jobs-acceptance.spec.ts::Graph workflow-files-offline-jobs acceptance BP-BLUEPRINT-0486-AC-001 honours versioned timezone misfire fairness and disable policy without duplicate or starved effects` |

---

## Agent implementation request

Copy when asking an implementation agent to build this feature (`@` this file):

```text
Implement Feature 95 from @features/feature-95-workflow-files-offline-jobs.md on branch `feature/95-workflow-files-offline-jobs` (branch from current `dev`; PR to `dev` only).

Work graph tasks PRODUCT-D2..D5-BPB-WORKFLOW-FILES-OFFLINE-JOBS in order. For each, make every anchor in the Test Coverage Map and in features/anchors/BPB-WORKFLOW-FILES-OFFLINE-JOBS.json real: write the failing test first at the named path and full name, watch it fail, then implement, then watch it pass. Never edit a generated file by hand (Supabase types/client, supabase/config.toml, generated OpenAPI clients); regenerate through the pinned scripts (`cd backend && npm run swagger:export`) and review the whole diff.
Respect CLAUDE.md: tenant plus school/resource predicates in every backend query (Prisma bypasses RLS), validated class-validator DTOs on every endpoint, pages of at most 100, MUI v7 only on web, Flutter Material 3/Cupertino native only, no direct Supabase business-data calls from any client, no queued arbitrary HTTP mutations, god-file caps (service <= 200 lines, controller <= 150, portal src <= 300; extract helpers).
Run the canonical backend verification (`docker info` first, then `node scripts/canonical-backend-verification.mjs run` and `check`) and the relevant portal/Flutter suites before claiming anything is fixed. Record the round in scripts/masterpiece/state.json with spec_clauses.
Do not implement behaviour not in this spec. A choice marked OPEN in Blueprint Reconciliation stays unimplemented (the operation stays absent or denied at the server) until its decision id is DECIDED.
```

**Reference updates for this feature** (existing reference homes only; there is no `features/reference/` directory and the series does not create one, cross-spec convention in `features/README.md`): `backend/openapi.json` and the generated TypeScript/Dart projections (regenerated through the pinned scripts, never hand-edited) (internal trigger and schedule routes, error codes), `docs/database-schema.md` (`job_queue` lease columns, `job_schedule_policies`, `job_schedule_runs`), the behaviour rules kept in this file (lease and schedule semantics).

### Declared implementation files

These exact paths are this feature's `implementation_paths` in `features/anchors/BPB-WORKFLOW-FILES-OFFLINE-JOBS.json`. The catalogue rebind adds them, with the test files under `new_paths`, to the named task's write paths (graph write scopes are exact files, so a file not listed here or in `new_paths` cannot be written). New logic goes in the named helper files so services stay within 200 lines, controllers 150 and portal files 300. If the implementation needs a file that is not listed, stop and request a catalogue rebind; do not write outside the declared paths.

- `PRODUCT-D3-BPB-WORKFLOW-FILES-OFFLINE-JOBS`: `backend/src/queues/workflow-files-offline-jobs.controller.ts`, `backend/src/queues/workflow-files-offline-jobs.helper.ts`, `backend/src/queues/dto/workflow-files-offline-jobs.dto.ts`

---

## Definition of Done

- [ ] every anchor in the Test Coverage Map and `features/anchors/BPB-WORKFLOW-FILES-OFFLINE-JOBS.json` implemented and passing in its canonical check (JEST via the canonical backend verification; VITEST/PLAYWRIGHT/DART as named)
- [ ] Backend, portal and native work implemented per this spec (every **FR-00N** satisfied); success criteria **SC-00N** met
- [ ] migrations applied and reversible (`supabase/migrations/<timestamp>_job_leases_and_schedules.sql`, new, named per the `YYYYMMDDHHMMSS_description.sql` rule; RLS enabled, `tenant_id` on tenant-scoped tables; only after the write-boundary OPEN item is resolved); OpenAPI (`backend/openapi.json`) and generated TypeScript/Dart clients regenerated and freshness-checked
- [ ] isolation / authorization negative tests pass (wrong tenant, wrong school, wrong resource, stale or revoked authority, role-label-only claim)
- [ ] UX states (loading, empty, error, offline or online-only, denied, conflict, stale) and accessibility (WCAG 2.2 AA) verified for every enabled screen; list pages capped at 100 rows
- [ ] each mutation of the listed transitions proven by the mutation drill: remove one controlling guard, watch the named anchor fail, restore, watch it pass
- [ ] docs and living reference updated (API, data model, behaviour) in the same PR
- [ ] graph product completion recorded for D2..D5; release-profile status updated (see Release Status); no release claim made beyond that status
- [ ] mutation drill: remove the lease predicate from complete/fail, watch `BP-BLUEPRINT-0485-AC-001` anchors fail, restore, watch pass
- [ ] DST and calendar-change rehearsal executed on staging and the run keys inspected
- [ ] `@SkipThrottle()` removed from every job read surface and a rate-limit negative test (burst beyond the limit returns `429`, counter shared across two app instances) passes; cross-tenant and cross-school `jobId` probes on `queues/jobs/:jobId/result` return the same `404` as an absent id
- [ ] retention purge job proven: a `pending`/`processing` or unreconciled row is never purged; mutation drill removes the status predicate and the anchor fails

---

## Out of Scope

- File lifecycle states (reserve, confirm, quarantine, scan, attach, read, cleanup, transfer): BPB-API-FILE-ISSUANCE and the `BP-FILE-*` rows (disabled in release 1 by OWNER-FILE-001).
- Native offline intent persistence, pull/send/conflict/repair, and PWA caching: BPA-OFFLINE-BOUNDARIES, BPA-OFFLINE-RECOVERY, BPA-TYPED-OFFLINE, BPB-API-SYNC.
- Provider webhook delivery and provider reconciliation workers: BPB-PROVIDER-WEBHOOK-DELIVERY, BPB-PROVIDER-MONEY-MESSAGES-IDENTITY.
- Subscription renewal/past-due scheduling semantics: [feature-93](feature-93-workflow-account-release-recovery.md).
- Transition contract and identifiers: [feature-94](feature-94-workflow-contract.md). Learner batch worker semantics: [feature-96](feature-96-workflow-identity-enrolment.md).
- Concrete schedule values (times, intervals, budgets): set by measured configuration and policy versions, not by this spec.

---

## Release Status

- FIRST_SCHOOL_PORTAL_V1: not itself a list A row. It underpins list A rows that run jobs (e-mail operation, learner batch, operational signals) and the control prerequisite `BP-OPS-SIGNAL-001`. All file, offline, payment and subscription-lifecycle jobs stay disabled/denied (list B/C rows, OWNER-FILE-001).
- Waiting on owner decisions: PROFILE-R1/R2 receipts, ADR-007 acceptance for signed-decision recheck, OWNER-OPS-001 targets per queue, LB-09 operation ids.
- Post-launch: file cleanup/scan schedules, native offline sync workers, provider reconciliation schedules.

**Activation blockers from the register (generated).** 2 of the 2 owned rows carry at least one `PENDING` global cell (table under Requirements); each such row stays unapprovable and unactivatable until its cells are dispositioned (BP-GLOBAL-AC-013). `FIRST_SCHOOL_PORTAL_V1` is a DRAFT, unapproved profile with activation state `NOT_LISTED`, so a list-A row is only "proposed ENABLED (draft, unapproved)" until PROFILE-R1 approval and the ADR-007 signed envelope admit it; nothing in this file is ENABLED today.

---

## Masterpiece Conformance

Guiding question: if this spec is followed strictly, does it produce the PRODUCTION-COMPLETE outcome defined in `docs/architecture/MASTERPIECE_WORKFLOW.md`? Answer: only together with the evidence, owner actions and observation window below; repository work alone ends at VERIFIED / CODE-CONVERGED and is reported as FIXED-NOT-LIVE where an owner action remains. This section claims nothing is implemented, enabled, lawful or healthy today.

### 1. Specification integrity

**Objective evidence that this spec is the correct, current, complete-enough expression of the intended outcome:**

- FRs cite `BP-BLUEPRINT-0485-001` and `0486-001`; scenarios cite their acceptance ids; BLUEPRINT.md 3913-3924 (section 17.10) and candidates BP-CAND-0485/0486 are listed.
- Current-state claims (SKIP LOCKED claim, `locked_at` reaper, unfenced completion by id, cron table, 50 s default budget, `bulk_import_jobs.owner_token`) were read from `job-drain.service.ts`, `job-completion.ts`, `job-reaper.service.ts`, `vercel.json` and `schema.prisma` on 2026-10-09.
- Scope claims (files and offline disabled; online-only portal) come from OWNER-FILE-001, LB-18 and the release profile.

**Evidence that would prove the specification wrong (falsifiers):**

- A job type exists whose effect cannot be made idempotent or reconcilable by an effect id (the lease alone would then be insufficient).
- Measured lease/heartbeat overhead on Vercel exceeds the function budget at the profile limits.
- A declared misfire/fairness rule cannot be expressed in the policy schema, or DST handling still double-runs in a staged rehearsal.
- Independent review finds a correctness dependency on process-local state (timer, listener or in-memory queue).

### 2. Implementation conformance

Trace per requirement (approved outcome -> reviewed requirement -> acceptance criterion -> decision -> implementation boundary -> independent evidence -> production signal -> recovery control):

| Requirement | Acceptance criterion | Decision record | Implementation boundary | Independent evidence (D5 anchor) | Production signal | Recovery / containment |
|-------------|----------------------|-----------------|-------------------------|----------------------------------|-------------------|------------------------|
| `BP-BLUEPRINT-0485-001` | `BP-BLUEPRINT-0485-AC-001` | `DECISION::BP-BLUEPRINT-0485-001` | `PRODUCT-D3-BPB-WORKFLOW-FILES-OFFLINE-JOBS` / `PRODUCT-D4-BPB-WORKFLOW-FILES-OFFLINE-JOBS` | `JEST-CASE backend/src/common/graph-workflow-files-offline-jobs-acceptance.spec.ts::Graph workflow-files-offline-jobs acceptance BP-BLUEPRINT-0485-AC-001 gives one durable CAS lease owner per operation and recovers expired claims without a process-local queue` | `job_lease_lost_total`, `job_reclaimed_total`, `job_age_seconds`, `schedule_run_total`, `schedule_lag_seconds` | disable schedule; reclaim or requeue blocked jobs; roll back policy version |
| `BP-BLUEPRINT-0486-001` | `BP-BLUEPRINT-0486-AC-001` | `DECISION::BP-BLUEPRINT-0486-001` | `PRODUCT-D3-BPB-WORKFLOW-FILES-OFFLINE-JOBS` / `PRODUCT-D4-BPB-WORKFLOW-FILES-OFFLINE-JOBS` | `JEST-CASE backend/src/common/graph-workflow-files-offline-jobs-acceptance.spec.ts::Graph workflow-files-offline-jobs acceptance BP-BLUEPRINT-0486-AC-001 honours versioned timezone misfire fairness and disable policy without duplicate or starved effects` | `job_lease_lost_total`, `job_reclaimed_total`, `job_age_seconds`, `schedule_run_total`, `schedule_lag_seconds` | disable schedule; reclaim or requeue blocked jobs; roll back policy version |

**Detect, contain, reverse:** detect via the queue-age, reclaim and lease-loss signals; contain by disabling a schedule or restricting a tenant; reverse by rolling back the policy version, reclaiming expired leases and, if needed, running the previous worker against the additive schema.

### 3. Completion path

| State | What makes it true for this feature |
|-------|--------------------------------------|
| IMPLEMENTED | D2-D5 code and migrations written on `feature/95-workflow-files-offline-jobs`; every anchor exists at its named path and full name |
| VERIFIED | all anchors green on the exact tree under the canonical backend battery (and portal/Flutter suites where named); mutation drills recorded; coverage gate unchanged |
| CODE-CONVERGED | the content-addressed zero anchor and the INV-VERIFY-053 stopping condition (MASTERPIECE_WORKFLOW.md) at the unchanged commit H (`MASTERPIECE_WORKFLOW.md`); learning may change the contract only before the zero anchor |
| RELEASE-READY | expand-only migrations applied and backfilled on staging, lease-fenced workers deployed, DST/calendar rehearsal evidenced, disabled-row cron routes denied, recovery rehearsal (worker crash, trigger loss) evidenced |
| PRODUCTION-COMPLETE | the jobs behind the enabled rows run through the observation window with no duplicate effects, bounded job age and owned follow-ups; file and offline job families are production-complete only under their own profiles |

**FIXED-NOT-LIVE rule:** any item below that needs an owner or provider action is listed with its owner and is never reported as deployed or closed until that action is evidenced:

- Set per-queue lease durations, drain budgets and misfire rules from measured evidence - owner: operations/engineering (OWNER-OPS-001 targets, LB-33).
- Decide whether disabled-row cron routes are removed from `vercel.json` or denied in code for the controlled release - owner: engineering lead with the profile owner.
- Raise a file-scanner and file-policy decision before any file job is enabled - owner: product + security (OWNER-FILE-001 successor).
- Accept ADR-007 for the signed-decision recheck in the pre-effect gate - owner: accountable owner.

**Observation window (cross-spec convention).** For `FIRST_SCHOOL_PORTAL_V1` the controlled-release observation window is 28 days from S3 (the first qualifying teaching day under LB-06-F13, planning 2027-01-11) to S3+28, with paper dual-running and the solo on-call of OWNER-OPS-001-ONCALL; for a row that profile does not enable, PRODUCTION-COMPLETE means the server denial proof stays healthy through that window. A later profile names its own window in its approved profile (planning default 28 days). Platform RPO/RTO follow the OWNER-OPS-001-TARGETS evidence gate (README cross-spec conventions).
