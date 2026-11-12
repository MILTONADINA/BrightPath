# Runbook: Timetable Publication (feature 89)

**Status:** Draft for the LB-06 review. Feature 89 rows are not enabled by any approved
release profile; `FIRST_SCHOOL_PORTAL_V1` does not enable them. Every capability grant is
deny-by-default (OWNER-GRANT-001 undecided), so in a deployed system today every
timetable-version route answers `403 TIMETABLE.CAPABILITY_DENIED`.

**Owner:** per OWNER-OPS-001 (undecided). Until that decision, the solo school-hours
on-call of OWNER-OPS-001-ONCALL is the planning assumption only, not an assignment.

**Source of truth:** `features/feature-89-tertiary-timetable.md`, sections
*Observability & Operations* and *Failure Modes & Recovery*. When this runbook and the
spec disagree, the spec wins and this file is corrected.

**Scope:** publish conflicts, a wrongly published timetable (withdraw or supersede),
the daylight-saving (DST) rehearsal, notification delivery failure and stale-cache
complaints. Every action below goes through the NestJS API with the operator's own
assignment; no step edits the database directly, and no step bypasses validated
publication.

---

## 1. Ground rules

- Publication is one database transaction (`public.timetable_version_publish`): it
  re-validates, reserves rooms, staff and cohorts behind the exclusion constraint,
  supersedes the previous version and moves the publication pointer. A refusal leaves
  the published version and every reservation untouched.
- Supersession happens **only** by publishing a corrected version. Withdrawal records an
  immutable withdrawal fact with an effective time and notice; it never deletes history
  and never turns a draft into the current timetable.
- Every publish and withdraw carries one logical `intent_id` plus the `Idempotency-Key`
  header (FR-018, AC-004). Retrying with the **same** `intent_id` is always safe and
  returns the same result; never mint a new `intent_id` to "retry".
- A notification delivery is not publication proof. The publication pointer is.
- Logs and metrics carry outcome/kind/reason labels only: never names, schedules,
  student or staff identifiers. Do not paste schedules or names into tickets.

## 2. Signals

Signals are structured log lines from `backend/src/timetable/timetable-version-signals.helper.ts`
(`{"metric": ..., "value": 1, "labels": {...}}`), aggregated by log-based metrics.

| Metric | Labels | Emitted by | State in code |
|--------|--------|------------|---------------|
| `timetable_publish_total` | `outcome` = `ok` / `refused` / `error` | publish service | emitted |
| `timetable_withdraw_total` | `outcome` = `ok` / `refused` / `error` | withdraw service | emitted |
| `timetable_resource_conflict_total` | `kind` (room, staff, cohort, ...) | publish refusal mapping | emitted |
| `timetable_validation_failure_total` | `type` (collision type) | draft validation | emitted |
| `timetable_view_denied_total` | `reason`, and `operation` on the authoring list reads | view service; version list and exception list reads | emitted |
| `timetable_cache_expired_total` | aggregate, client-reported | native client | **not yet emitted** (native custody policy pending) |
| `timetable_delivery_state` | `state` = `queued` / `sent` / `failed` / `acknowledged` | delivery dispatcher | **not yet emitted** (no dispatcher implemented) |

Two invariants have no metric of their own yet and need a probe query when an alerting
backend exists: (a) a publication committed without a pointer update, and (b) any view
returning a non-published version.

## 3. Alerts (proposed thresholds; owner per OWNER-OPS-001)

These are the spec's proposed values. They are planning targets, not calibrated
thresholds; they are frozen only after staging measurement (LB-33).

| Condition | Severity | Section |
|-----------|----------|---------|
| Publication committed without a pointer update, or any view returning a non-published version | **Page immediately** (must be zero) | 4, 5 |
| `timetable_publish_total{outcome="error"}` above 5 percent of publish attempts over 1 hour, minimum 20 attempts | Warning | 4 |
| Deliveries in `queued` for more than 30 minutes | Warning | 7 |
| Deliveries in `queued` for more than 2 hours | Page | 7 |
| `timetable_cache_expired_total` or gap-resync count above 3x the trailing 7-day daily median | Warning (custody boundary miscalibrated or feed broken) | 8 |
| `timetable_view_denied_total` above 3x the trailing 7-day hourly median for one tenant | Warning (possible enumeration) | 9 |

Note that `outcome="refused"` is a correct business refusal (conflict, stale policy,
validation) and is **not** part of the error-rate alert.

## 4. Publish conflict

**Symptoms:** the officer sees a conflict naming a resource, "draft changed", or
"policy changed"; `timetable_publish_total{outcome="refused"}` and
`timetable_resource_conflict_total{kind}` rise.

| Response code | Meaning | Officer action |
|---------------|---------|----------------|
| `409 TIMETABLE.RESOURCE_CONFLICT` | Another published version already holds the room, staff member or cohort for an overlapping school-local interval (including margins) | Change the slot in the draft, re-validate, publish again |
| `409 TIMETABLE.VERSION_CONFLICT` | Stale base: another version was published after this draft was based | Reload; rebase the draft on the current version, re-validate, publish |
| `409 TIMETABLE.POLICY_STALE` | The policy or accommodation version changed after the draft or an exception was recorded | Open the Exceptions drawer (`GET /timetables/versions/:id/exceptions`): rows with `status = stale` must be re-recorded under the current policy; then re-validate |
| `422 TIMETABLE.VALIDATION_FAILED` | Validation failed at commit, or the draft was never validated | Fix every listed slot, validate, publish |
| `409 TIMETABLE.POLICY_NOT_CONFIGURED` | The school has no timetable policy | A policy holder configures the policy first |
| `409 IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST` | An `intent_id` was reused for a different publication | Client defect: file it; never reuse intents across drafts |

**Network loss or lost response during publish:** the UI shows "Publishing - status
unknown". Reload the Versions list (`GET /timetables/versions`). If the draft's
published version is listed with `state = published`, publication succeeded. Otherwise
retry the publish **with the same `intent_id`**; the replay returns the same version and
never creates a second one.

**Error rate above threshold (`outcome="error"`):** the database function or connection
is failing, not the officer.

1. Check backend health and database connectivity (`docs/runbooks/database-performance.md`).
2. A `503` naming `20261110175601_timetable_versions_functions.sql` means the migration is
   not applied in this environment: apply it through the normal migration path; never
   hand-create the function.
3. Confirm the current published version is unchanged (the transaction guarantees it).
4. Officers may retry with the same `intent_id` once the error rate falls.

## 5. Wrongly published timetable (withdraw or supersede)

**Detection:** officer report, teacher or learner complaint, or the zero-non-published
view alert.

Choose one:

- **Supersede (preferred when the correct timetable is ready):** create or edit a draft
  based on the current version, validate, publish. The wrong version becomes
  `superseded`, its reservations are released in the same transaction, a supersede fact
  is recorded, and views show the corrected version with a "This timetable was
  replaced" banner. History is retained.
- **Withdraw (when no correct timetable is ready):** `POST /timetables/versions/:id/withdraw`
  with `intent_id`, `base_version` (the pointer version last observed), `effective_at`,
  `reason` and an optional `notice_message`. `effective_at` must be at least the policy's
  `notice_minutes` in the future, else `422 TIMETABLE.VALIDATION_FAILED`
  (`notice_too_short`). The draft is kept; nothing becomes current until a validated
  publication. A second withdraw of the same version answers `409 TIMETABLE.NOT_PUBLISHED`.

**Never:** delete version rows, edit slots of a published version, or flip state in the
database. Published, superseded and withdrawn versions are immutable by trigger.

**If the alert fired for a non-published view (page):** treat it as a potential
disclosure incident. Contain by removing the timetable operations from the profile or
restricting the tenant, preserve logs, then follow `docs/runbooks/security-breach.md`.

**Verification:** the Versions list shows exactly one `published` version for the period;
the wrong version shows `superseded` or `withdrawn` with its timestamp.

## 6. DST rehearsal (before each term, on staging)

Intervals are computed per school-local date in the school timezone; a slot whose local
time does not exist or repeats on a transition day is a validation error on that slot.

1. On staging, choose fixtures covering one forward transition, one backward transition
   and one school without daylight saving (SC-004).
2. Create a draft whose slots cross the transition dates; validate.
3. Expected: impossible or repeated local times are reported per slot; the week grid
   shows the daylight-saving note on affected days; results are identical when the
   backend runs with different system timezones.
4. Record the run (date, fixtures, outcome) as release evidence. A failure blocks
   enabling the rows for the affected cohort.
5. A production timezone-data error is handled like a validation error: fix the slot,
   re-validate, publish a superseding version.

## 7. Delivery failure

**Current state:** publication inserts one `queued` delivery row per recipient in the same
transaction. No delivery dispatcher or retry job exists yet, so rows stay `queued`;
the alert in section 3 is therefore expected to fire for any enabled profile until a
lease-fenced dispatcher ships. Do not enable the rows without it.

Once a dispatcher exists:

1. Inspect `GET /timetables/versions/:id/deliveries` (paged, at most 100): per-recipient
   `state`, `attempt_count`, `last_failure_code`.
2. Provider outage: check the provider adapter status; rows move to `failed`;
   publication is unaffected and remains authoritative.
3. Retry only through the lease-fenced job; never resend by hand and never re-publish to
   "re-notify".
4. Learners and staff can still see the current timetable in the app/portal; tell the
   school so through the normal support route.

## 8. Stale cache complaints

**Symptoms:** "my timetable is old", "Expired - reconnect to refresh", or a locked
timetable after an assignment change.

1. Ask for the freshness label shown ("Last updated ..."); never ask for a screenshot of
   the schedule itself.
2. Beyond the custody boundary the native app shows no schedule by design; the fix is to
   reconnect, which triggers a full resync.
3. After an observed revocation (staff removed, learner transferred) the cache locks or
   purges; if the person should still have access, the assignment is the problem: route
   to the school administrator, not to timetable support.
4. A cursor or retention gap triggers a scoped full resync with a brief "Refreshing"
   state; repeated gaps across many users mean the feed is broken (section 3 alert).
5. Portal (FIRST_SCHOOL_PORTAL_V1) is online-only: a stale portal view means the user
   has not reloaded or the request failed; reload.

## 9. Possible enumeration (`timetable_view_denied_total` spike)

1. Break the spike down by `reason` (`relationship`, `school_context`, `not_found`, ...)
   and `operation` labels; no identifiers are in the metric.
2. A single tenant with many `not_found` denials suggests id probing: every foreign or
   missing id already answers one generic not-found, so nothing leaks, but review the
   per-principal throttle and the authentication logs.
3. A school-wide `school_context` rise usually follows an assignment or profile-school
   change; confirm with the school administrator.
4. Escalate to `docs/runbooks/security-breach.md` if a single principal crosses schools.

## 10. Open items

- Owner, on-call and paging route: OWNER-OPS-001 (undecided).
- Capability grants for every timetable route, including the authoring list reads
  gated by `timetable.draft`: OWNER-GRANT-001 (undecided).
- `timetable_cache_expired_total` and `timetable_delivery_state` emitters and the two
  zero-invariant probes are not implemented.
- Thresholds above are proposed; calibrate after LB-33 staging measurement.
