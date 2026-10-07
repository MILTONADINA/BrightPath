# Operational readiness for the controlled first-school release

> **Census item:** LB-33. **Prepared:** 2026-10-07 by LANE-OPS on
> `feature/ops-readiness`. **Governing requirements:** `BP-OPS-READINESS-001`
> (journeys, SLOs, capacity, alerts, redaction, ownership, RTO/RPO,
> staging/canary, abort thresholds, observation window), `BP-GLOBAL-AC-011`
> (signals without personal data, thresholds with an owner and a runbook),
> `AUTH-WEB-AC-009` (session detection and containment), `HOST-AC-005` and
> `HOST-AC-006` (rollback evidence; live evidence over a risk window),
> `docs/architecture/PREFLIGHT_CHECKLIST.md` Gate 7.
>
> **How to read the marks.** **[M]** measured from a cited file, log or
> document. **[P]** proposed, owner decision pending (`OWNER-OPS-001`, packet on
> `origin/feature/release-profile`; `OPS-ALERTING-001` here). **[D]** designed
> and not built. A number marked **[P]** is a starting value to be replaced by a
> measurement in staging (census LB-34); nothing in this document is a promise
> to the school until the owner has answered the packets.

## 0. Summary

- The five journeys to protect are the ones `OWNER-OPS-001` option A names:
  sign-in, attendance commit, grade publication, invoice issue and manual
  payment record. Targets are 99.5 percent availability in school hours over a
  rolling 28 days, recovery time 4 hours and recovery point 24 hours, all **[P]**,
  with the school keeping paper registers and receipt books for the first four
  weeks.
- **What can actually be observed today [M]:** a JSON request line per request
  (`LoggingInterceptor`), backend Sentry events with email and IP removed,
  `/api/v1/health` and `/api/v1/health/detailed`, the admin-only queue status,
  Vercel runtime logs (1 day on Pro), and the BFF session event table once its
  migration is applied. **Nothing pages anyone.** There is no external probe, no
  heartbeat, no dashboard and no cron-freshness signal.
- **Two facts shape the design.** Vercel's runtime logs are kept for one day on
  Pro and its anomaly alerts need the Observability Plus add-on and stay quiet at
  low traffic, so a 28-day availability figure for one school must come from
  **external synthetic probes**, not from request logs. And a login canary may
  not write into the school's data, so only sign-in can be probed end to end;
  the four write journeys are covered by dependency probes, Sentry and a
  supervised go-live day.
- **Seven gaps need small code or configuration work** that this lane does not
  do (section 8). The sharpest: the request log line carries `userId`, `tenantId`
  and client IP, which sits badly with `BP-GLOBAL-AC-011` and must be settled
  with `OWNER-TELEMETRY-001`; and no signal distinguishes the *expected* 503 of
  a contained release from an unexpected one.
- **Delivered here:** SLIs/SLOs and error-budget arithmetic (section 2), the
  signal inventory with redaction rules (3, 7), 17 alert rules with owners and
  runbooks (4), a solo on-call plan (5), canary, abort and observation criteria
  (6), five runbooks in `RUNBOOKS/`, one tabletop exercise
  (`INCIDENT_TABLETOP.md`) and an owner packet `OPS-ALERTING-001`.

## 1. Scope and assumptions

| Item | Value | Source |
| --- | --- | --- |
| Cohort | one school, staff only, portal only | `FIRST_SCHOOL_PORTAL_V1` (draft, `origin/feature/release-profile`), mandate D3.6 |
| Offline | none: online-only, paper as the fallback | same, section 6 |
| School hours | **unknown until LB-04**; every figure below takes them as a parameter `H` (hours per week in which staff use the system) | [P] |
| Telemetry | operational signals and scrubbed backend errors only; portal Sentry and PostHog off | LB-26 option A [P] |
| Providers in scope | Vercel (portal, backend, marketing), Supabase (Postgres, Auth), one transactional-email provider, one uptime/heartbeat provider (new), backend Sentry | profile section 8; `OPS-ALERTING-001` |
| Hosting plan | Vercel Pro (the cron schedule needs it, ADR-002); Supabase Pro | LB-28 [P] |
| Operator | one person (the owner), reachable by phone | `OWNER-OPS-001` option A |

## 2. Journeys, indicators and targets

### 2.1 The five journeys

| ID | Journey (catalogue row) | User outcome | Candidate operations (confirm against the LB-09 catalogue) |
| --- | --- | --- | --- |
| J1 | Sign-in (`BP-IDENTITY-PASSWORD-001`, `BP-SESSION-CREATE-001`) | A staff member reaches the portal with a valid session | `POST /api/v1/auth/web-session/login`, `GET .../current`, `POST .../refresh` (branch `origin/feature/d3-session-bff`) |
| J2 | Attendance commit (`BP-ATTENDANCE-COMMIT-001`) | A teacher commits one complete session once, even if the response is lost | `POST /api/v1/attendance/sessions`, `POST /api/v1/attendance/entries` |
| J3 | Grade publication (`BP-GRADE-PUBLISH-001`) | An approved grade becomes visible to the staff audience | `POST /api/v1/grades/{id}/publish`, `POST /api/v1/grades/publish-bulk` |
| J4 | Invoice issue (`BP-INVOICE-ISSUE-001`) | Obligations are issued from a fee version | `POST /api/v1/finance/invoices` |
| J5 | Manual payment record (`BP-FIN-MANUAL-SETTLEMENT-001`) | A cash or bank payment is recorded and allocated | not yet catalogued; `OWNER-FINANCE-001` and LB-09 decide |

Routes are candidates read from `backend/openapi.json` at the base commit. The
enabled set is whatever LB-05, LB-06 and LB-09 settle; the SLIs below are keyed
to the journey, and the operation list is a table to update, not an assumption.

### 2.2 Indicators

An SLI is a ratio of good events to valid events. Two kinds are used because the
cohort is small enough that request-based ratios are statistically empty most of
the time.

| Kind | Good event | Valid event | Why |
| --- | --- | --- | --- |
| **Probe** (primary for availability) | A scripted check from outside the platform returns the expected status and body | Every probe attempted in school hours | Independent of the system's own logs; the provider keeps the history for 28 days; one failed probe is meaningful when traffic is low |
| **Request** (supporting, needs Observability Plus or a drain) | A response that is not 5xx and not a timeout | Authenticated requests to the journey's operations, counted only when at least 50 occur in the window | A ratio over a handful of requests is noise. 4xx are good events (business refusals); 429 is a separate signal because the login limit can fail real users |
| **Error count** (Sentry) | n/a | n/a | A count of unhandled errors per journey tag; the cheapest signal that exists today |

### 2.3 Targets **[P]**

| Quantity | Proposed | Notes |
| --- | --- | --- |
| Availability, J1 to J5 combined | 99.5 percent of probe intervals in school hours, rolling 28 days | `OWNER-OPS-001` option A |
| Error budget | `0.005 x H x 4 x 60` bad minutes per 28 days, which is `1.2 x H`. Example only: `H = 57.5` (Monday to Friday, 06:30 to 18:00) gives about 69 minutes | The school's real `H` comes from LB-04 |
| Recovery time (RTO) | 4 hours from decision to smoke pass | Measured by the drill record (`BACKUP_AND_RESTORE.md` 7.3) |
| Recovery point (RPO) | 24 hours | Claimable only while the backup heartbeat is green (`OPS-BACKUP-002`) |
| Latency | **No number is proposed here.** Freeze `1.5 x` the staging p95 per journey under the LB-34 load profile, rounded up, before go-live | A figure invented now would be false precision. Until then alerts use availability and error counts only |
| Error budget policy | If a 28-day budget is spent, no feature release until it recovers; fixes only | Solo-operator discipline, not a contract term |

## 3. What can be observed, and what it carries

### 3.1 Signals that exist at `e75af030d` [M]

| Signal | Where | Fields | Redaction status |
| --- | --- | --- | --- |
| Request line | `backend/src/common/interceptors/logging.interceptor.ts` | JSON: `requestId`, `method`, route **template** (never the URL or query), `statusCode`, `duration`, `tenantId`, `userId`, `ip`; on error also `error` (message) | **Not clean.** `userId`, `tenantId`, `ip` and the error message are personal or high-cardinality data. They must never become metric labels. The line is personal-data log content and needs a retention decision (section 3.3) |
| Request id | same | `X-Request-Id` honoured inbound, minted otherwise, returned in the response | Safe; the support handle |
| Backend errors | `backend/src/common/monitoring/sentry.service.ts` | exception, optional extras; `beforeSend` deletes `user.ip_address` and `user.email`; `setUser(id)` and tag `tenant_id`; 10 percent trace sampling in production | Emails and IPs removed; extras and exception text are not scrubbed, so a message that embeds a value reaches Sentry |
| Liveness | `GET /api/v1/health` (`@ReleaseAuthorityProbe`) | `{status:'ok', timestamp}`; always 200 while the function runs, **does not touch the database** | Safe |
| Readiness | `GET /api/v1/health/detailed` | `status` (`healthy`, `degraded`, `unhealthy`), `version` (the Vercel Git commit SHA), `provider`, `uptime`, `checks.database`, `checks.cache` (process-local, not Redis), `checks.artifact`, `checks.releaseAuthority`; **HTTP 503 unless every check is up** | Safe. Note `releaseAuthority` is `down` on every deployed runtime until the envelope exists (`isReleaseRestrictedRuntime`), so a contained deployment is permanently `degraded` with a 503 |
| Queue health | `GET /api/v1/queues/status` | `pending`, `processing`, `failed`, recent failures (redacted) | Admin or platform-admin only; tenant scoped; **no age** |
| Cron results | `JobQueueController.drain` returns `{processed, failed, remaining, bulkImports}`; the event-feed job logs `deleted`, `backlog`, `oldest_expired_at` | counts | Safe; visible only in Vercel's log of the invocation |
| BFF session events | `public.bff_session_events` (`CREATED`, `REFRESH_CLAIMED`, `REFRESHED`, `REAUTH_REQUIRED`, `REVOKED`, `ALL_REVOKED`), migration `20260906020000` on `origin/feature/d3-session-bff` | user id, session id, kind, time | In the database only; **nothing emits a metric or an alert** |
| Platform logs | Vercel runtime logs (filter by status, route, request path, request type `cron`, deployment id, request id; 256 lines per request); Supabase dashboard logs and reports | platform defaults | Vercel Pro keeps **1 day** of runtime logs; 30 days needs Observability Plus (Vercel docs, `last_updated` 2026-08-28) |

### 3.2 Platform alerting facts that constrain the design

| Fact [M, vendor documentation, verify at purchase] | Consequence |
| --- | --- |
| Vercel Alerts are "available on Enterprise and Pro plans with Observability Plus"; error anomaly alerts compare a route's five-minute 5xx count with its trailing baseline and apply Vercel's minimum-activity thresholds | An add-on, and built to be quiet at low volume. Useful as a secondary signal; it cannot be the primary alarm for one school |
| Vercel Drains are available on Pro, billed per GB of uncompressed JSON, with an option to hide IP addresses | The route to a request-based SLO without Observability Plus; costs money and moves log lines to a new subprocessor |
| Vercel never retries a failed cron invocation, delivery is best effort and an invocation can occasionally be duplicated or missed | Cron health needs an independent freshness signal, and every cron body must tolerate a repeat |
| Supabase Pro keeps seven daily backups; PITR needs the paid add-on **and** a Small compute add-on; restoring a project from a backup makes it inaccessible during the restore | RTO for a managed restore includes downtime that scales with database size |

### 3.3 Redaction rules for exported signals (`BP-GLOBAL-AC-011`)

A signal that leaves the platform (to an uptime provider, a heartbeat, a pager,
a drain or Sentry) may carry **only**:

- a probe's status code, latency and a boolean per documented `checks.*` field;
- the deployment commit SHA and environment;
- route **templates** and status classes, never concrete paths with identifiers;
- counts and ages (jobs, sessions, requests), never rows;
- the `X-Request-Id` of a request, as a lookup handle.

It may **not** carry: `userId`, `tenantId` (as a label; one tenant today, many
tomorrow), IP addresses, email, names, query strings, request or response
bodies, or exception messages (Sentry extras included) unless the owner has
approved that field in the telemetry inventory (`OWNER-TELEMETRY-001`, LB-26).
Verification: sample the first export from each provider once, and keep the
sample with the provider's sign-off in the evidence folder.

Raw backend logs stay inside Vercel with the retention above. If the owner
chooses a drain, enable the IP-hiding option and drop `userId`/`tenantId` at the
destination; the lasting fix is to stop logging them (gap G1, section 8).

## 4. Alert rules

Severity: **SEV1** the school cannot work or data may be exposed or lost;
**SEV2** degraded or one journey affected; **SEV3** needs action within the next
working day. Delivery: SEV1 phone call or push that overrides do-not-disturb;
SEV2 push; SEV3 email. These map to P0 to P3 in `docs/incident-response.md`.
"Probe" rules need the external provider of `OPS-ALERTING-001`. Phase column:
**C** = contained release (no profile enabled), **A** = activated profile.

| ID | Rule | Signal | Condition | Sev | Phase | Runbook |
| --- | --- | --- | --- | --- | --- | --- |
| A01 | API liveness | probe `GET {portal origin}/api/v1/health` every minute | 3 consecutive non-200 | 1 | C, A | `BACKEND_5XX.md` |
| A02 | Portal shell and manifest | probe portal root and `/manifest.json` (the identity of `INV-VERIFY-035`) | 3 consecutive failures | 1 | A | `BACKEND_5XX.md` |
| A03 | Readiness | probe `GET .../health/detailed` every 5 minutes, parsing the JSON, not the status code | `checks.database = down` twice in a row: SEV1. Phase **A**: any other non-`healthy` status twice in a row: SEV2. Phase **C**: `checks.artifact = down` twice in a row: SEV2; a 503 whose only failing check is `releaseAuthority` is the **expected** contained state and must not alert | 1 / 2 | C, A | `DATABASE_DOWN.md`, `RELEASE_ENVELOPE_503.md` |
| A04 | Version drift | the probe in A03 compares `version` with the commit in the current release receipt | mismatch for more than 10 minutes after a deploy | 2 | A | `FIRST_SCHOOL_CUTOVER.md` section 7 |
| A05 | Login canary | scripted: `POST /api/v1/auth/web-session/login` with the exact portal `Origin` and `Sec-Fetch-Site: same-origin`, `Sec-Fetch-Mode: cors`, `Sec-Fetch-Dest: empty` (the BFF refuses cookie API requests without them), keep the `__Host-bp_session` cookie, then `POST .../logout` with `Origin` and the `X-BP-CSRF` value from the login response; every 5 minutes in school hours; a synthetic identity-scope principal that holds no school data | 2 consecutive failures | 1 | A | `LOGIN_OUTAGE.md` |
| A06 | Backend error spike | Sentry: more than 10 events in 5 minutes in `production` | any | 2 | A | `BACKEND_5XX.md` |
| A07 | New backend error | Sentry: new issue first seen in `production` | any | 3 | A | `BACKEND_5XX.md` |
| A08 | 5xx ratio (needs Observability Plus or a drain) | requests per route template | at least 50 requests and ratio at least 2 percent over 10 minutes, or at least 3 5xx on a journey route in 10 minutes | 2 | A | `BACKEND_5XX.md` |
| A09 | Cron freshness | heartbeat pinged by the drain cron on success [D, gap G3] | none for 5 minutes | 2 | A | `CRON_FAILURE.md` |
| A10 | Queue backlog | `remaining` from the drain result, or `GET /queues/status` | `remaining` above 100 for 10 minutes, or `failed` rising across two drains | 3 | A | `CRON_FAILURE.md` |
| A11 | Backup freshness | heartbeat pinged by the nightly workflow (`OPS-BACKUP-002`) | no success ping for 26 hours | 2 | C, A | `BACKUP_AND_RESTORE.md` |
| A12 | Login throttling | requests answered 429 on `/auth/web-session/login` | at least 10 in 5 minutes | 3 | A | `LOGIN_OUTAGE.md` |
| A13 | BFF refresh health | `REAUTH_REQUIRED` and refresh failures per `bff_session_events` [D, gap G4] | refresh failures above 10 percent of refreshes in 15 minutes | 2 | A | `LOGIN_OUTAGE.md` |
| A14 | BFF anomaly | CSRF denials and suspected replays [D, gap G4] | at least 5 denials from one session or 20 overall in 10 minutes | 2 | A | `LOGIN_OUTAGE.md` |
| A15 | Release envelope change | any activation transition, receipted and sent out of band (ADR-007, LB-10 D10-1 control 3) | every transition | 2 | A | `RELEASE_ENVELOPE_503.md` |
| A16 | Deployment failure | Vercel email or integration for a failed production deployment | any | 2 | C, A | `BACKEND_5XX.md` |
| A17 | Spend and domain | Vercel and Supabase spend-cap notices; domain-registration expiry in the owner's calendar | any | 3 | C, A | n/a |

**Canary scope, and one open question.** The login canary proves the identity
provider, the BFF session store, cookie issue and revocation without touching
school data. It needs a provider that can run a multi-step HTTP script with a
cookie jar and custom headers (`OPS-ALERTING-001`). Whether an identity-scope
principal (one with no tenant) can also read `GET .../current` is **unproven**:
prove it on staging, and add `current` to the canary only if it works. Do not
solve it by creating a second tenant in production (the profile is one tenant).

Rules A05, A09, A13 and A14 depend on work in section 8. Rules without a
provider are blocked, not deleted: a rule that cannot fire is listed as such in
the evidence record so that nobody assumes it is live.

## 5. On-call for one operator

| Topic | Plan **[P]** |
| --- | --- |
| Coverage | School hours `H` plus 30 minutes either side, on school days. Outside it: best effort, next start-of-day review. This is what the school is told in the agreement (`OWNER-OPS-001`) |
| Response | SEV1 acknowledged within 15 minutes in coverage, first school message within 30 minutes; SEV2 within 1 hour; SEV3 next working day |
| Reachability | SEV1 and SEV2 reach the phone through the provider's push or call route; an unacknowledged SEV1 re-fires every 5 minutes. Test it monthly |
| Backup contact | The owner names one person who can be called to *authorize* a suspension or a rollback and read this document. Without one, a planned absence means no go-live and no deploy |
| Tools ready | Laptop charged, password manager unlocked, `gh`, `vercel` and `supabase` CLIs logged in, the encrypted backup reachable, a copy of the BFF key custody record, the ADR-007 emergency-disable token once it exists |
| Weekly 10 minutes | Check last night's backup heartbeat, the cron history, open Sentry issues, spend, and send one test alert to the phone |
| Planned absence | Tell the school, freeze deploys, designate the backup contact, and make sure the paper fallback is in place for the days covered |
| Deploy rules | Deploy outside school hours, never on the day before a holiday or an exam, and never while an incident is open. The same rule governs `release` activations |
| Fatigue | After 4 hours on one incident, hand over to the backup contact or take a 30-minute break with the school informed |
| Communication | One message when an SEV1 is confirmed (what is down, what staff should do now, next update time); an update at least every 30 minutes; a closing message. Templates are in the tabletop record. A public status page is optional; a pinned note on the marketing site is the cheapest version |
| After an incident | Short blameless review within 48 hours: timeline, what the signals showed and when, what the runbook missed, one change. Update the runbook in the same sitting |

## 6. Canary, abort and observation

### 6.1 Stages

| Stage | What happens | Exit evidence |
| --- | --- | --- |
| S0 Contained deploy | The guarded backend is live; every product route answers the registered 503; only the two probes answer | A01, A03 (phase C) and A11 green; cutover runbook section 3 smoke passes |
| S1 Staging rehearsal | The staging design of `STAGING_ENVIRONMENT.md`, a staged publication baseline, the A05 canary green for 7 days, one restore drill and one rollback drill | Receipts for each; tabletop run once |
| S2 Production publication baseline | Cohort-free baseline enabled (sign-in set only, no tenant scope) | A05 green on production; no tenant data reachable |
| S3 Go-live day | The cohort is staged. The owner and the school's administrator run J1 to J5 once each on real accounts in daylight, with the paper fallback open | Each journey completed and its result checked against the paper record |
| S4 Observation window | 28 days (`OWNER-OPS-001` option A) with a daily review | Section 6.3 |

### 6.2 Abort criteria

Any one of these is an abort: the operator stops exposure first and diagnoses
second. The action is the first column of the abort table in
`FIRST_SCHOOL_CUTOVER.md` section 8 (suspend the profile, revoke sessions, roll
back to a contained deployment).

| ID | Criterion | Action |
| --- | --- | --- |
| X1 | Any disclosure across tenants or schools, or any suspicion of one | Suspend the profile, revoke all sessions, preserve logs and request ids, notify the school |
| X2 | A committed record that cannot be read back, or an invoice or receipt number gap | Stop writes (suspend), reconcile against paper, restore only if the record cannot be rebuilt |
| X3 | At least 5 failed (5xx) attendance commits in 15 minutes, or at least 20 percent of at least 20 attempts | Suspend J2, switch the school to paper for the session |
| X4 | Login canary failing for 10 minutes while the platform is otherwise up | `LOGIN_OUTAGE.md`; if not resolved in 30 minutes, roll back |
| X5 | Database unavailable for 10 minutes | `DATABASE_DOWN.md`; restore decision at 60 minutes |
| X6 | BFF refresh failures above 10 percent for 15 minutes | Revoke all sessions and force re-login; roll back if it recurs |
| X7 | An unexplained envelope denial of an enabled operation for 5 minutes | `RELEASE_ENVELOPE_503.md`; roll back to the floor if it is not explained in 30 minutes |
| X8 | The backup heartbeat missed twice, or no restore receipt in the last 35 days | Treat as degraded; no new school data until fixed |
| X9 | Latency above `2 x` the frozen threshold for 30 minutes (after calibration) | Investigate; roll back if a release correlates |
| X10 | A high-severity security finding on the candidate | Contain first (LB-34) |

### 6.3 Observation window

Daily review (10 minutes, in the first two weeks every school day): last night's
backup, probe history, error budget spent, Sentry, cron history, queue, and any
school-reported problem. Exit after 28 days if: no X1 or X2 occurred, the error
budget was not exhausted, the backup heartbeat was green on at least 26 of 28
nights and a restore receipt is under 35 days old, and every SEV1 has a closed
review. `RELEASE-READY` or any readiness claim for the exact artifact is made
only after the window (`OWNER-OPS-001` "Until decided"); a failed criterion
restarts the clock from the fix.

## 7. Capacity

The draft profile proposes up to 1,500 active enrolments and 150 staff accounts,
all **[P]**, "capacity planning only; LB-33 and LB-34 calibrate". The shapes to
plan for are the two bursts: roughly everyone signing in within ten minutes at
the start of the day, and every teacher committing attendance within a few
minutes of period start. Known limits that bite first **[M]**:

| Limit | Value | Source |
| --- | --- | --- |
| Login route | 5 requests per minute per client address (one NAT for a whole school) | `bff-web-session.controller.ts` on `origin/feature/d3-session-bff` (`@Throttle({ long: { ttl: 60000, limit: 5 } })`) |
| Global throttle | 5 per second, 30 per 10 seconds, 120 per minute per principal, address as fallback; Postgres-backed | `backend/src/app.module.ts`, `app-throttler.guard.ts` |
| Function | `maxDuration` 300 s, 1024 MB | `backend/vercel.json` |
| Drain cron | every minute, 50 s budget, batch 50, concurrency 6 | `job-queue.controller.ts`, `job-drain.service.ts` |
| Database | Prisma as `service_role` through the session pooler; Supabase compute tier decides connection limits (**verify at purchase**) | `docs/LAUNCH_REQUIREMENTS_AND_BUDGET.md` |

The login limit is the first risk: 150 staff behind one address cannot sign in
inside ten minutes at 5 a minute (30 minutes for 150). It is a literal in a
route decorator, not an environment value, so changing it is a code change that
belongs to LB-34's rate-limit calibration. Alert A12 exists to catch it. The
method for the rest: use `scripts/run-load-tests.sh` and
`docs/load-testing-guide.md` against staging with the two bursts, record the
results in the evidence folder and freeze the latency thresholds from them.

## 8. Gaps against the requirements (not fixed here)

| ID | Gap | Requirement | Proposed change and lane |
| --- | --- | --- | --- |
| G1 | The request log line carries `userId`, `tenantId`, `ip` and `error` text | `BP-GLOBAL-AC-011`, `OWNER-TELEMETRY-001` | Decide the retention of platform logs (1 day on Pro) as personal-data logs, or drop the fields; either way never export them. Backend lane, with LB-26 |
| G2 | No signal separates the expected contained 503 from an unexpected one; `checks.releaseAuthority` is a static function of the environment | `HOST-AC-003`, `BP-OPS-READINESS-001` | After the envelope exists, make the check reflect the activation state and expose a typed, redacted denial reason in the operator-only view. LANE-RELEASE |
| G3 | No cron freshness signal; Vercel does not retry and may skip a run. The queue status counts `pending`, `processing` and `failed` only: rows stuck in `dispatching` (an email or SMS whose worker died, never retried by design) and the age of the oldest due job are invisible | `HOST-AC-006` | On a successful drain, ping a heartbeat URL held in a secret; add `dispatching` and the oldest due job age to the queue status. Interim: the read-only SQL in `RUNBOOKS/CRON_FAILURE.md`. Backend lane (small) |
| G4 | BFF events exist only as rows; no metric, no alert, no operator endpoint to revoke one or all sessions | `AUTH-WEB-AC-009` | Emit counters (creation, rotation, denial reason, revocation lag, refresh failure, replay, CSRF denial, provider outage); until then the operator uses the verified SQL in `BACKUP_AND_RESTORE.md` 6.5 and the env switch. D3-SESSION lane |
| G5 | The portal build does not state its commit SHA, so same-HEAD checks rest on the backend `version` and the portal manifest | `INV-VERIFY-035`, `HOST-AC-001` | Inject `VITE_APP_VERSION` from `VERCEL_GIT_COMMIT_SHA` at build; show it in the footer and a `/version` file. Portal lane |
| G6 | Login limit is a route literal shared by a school's NAT | `BP-GLOBAL-AC-003`, LB-34 | Calibrate and make the value configuration. LB-34 |
| G7 | No provider is chosen for probes, heartbeat or paging | `BP-OPS-READINESS-001` | `OPS-ALERTING-001` |

## 9. Gate 7 mapping

| Gate 7 item | Where it is addressed | Status |
| --- | --- | --- |
| ADR-002 plan, function and cron limits verified for the intended project; disposable-instance safety | LB-28 (owner purchase); cron table in `RUNBOOKS/CRON_FAILURE.md`; function limits in section 7 | Open until LB-28 |
| Exact tested artifacts selected, not floating aliases | `FIRST_SCHOOL_CUTOVER.md` sections 4 and 7 (deployment ids, rollback floor) | Designed |
| Staging rehearses configuration, secrets, migrations, backup/restore, suspension, rollback, forward recovery | `STAGING_ENVIRONMENT.md`, `BACKUP_AND_RESTORE.md` 6, `FIRST_SCHOOL_CUTOVER.md` 9 | Designed; needs the staging project (2026-11-28) |
| Critical journeys have approved SLOs, capacity, redacted signals, dashboards, alerts, owners, RTO/RPO, runbooks | This document and `RUNBOOKS/` | Proposed; needs `OWNER-OPS-001` and `OPS-ALERTING-001`; dashboards are the provider's history views, not built here |
| Canary or staged rollout has abort thresholds; synthetic and user outcomes observed through the risk window | Section 6 | Proposed |
| App-store signing, channel isolation, update policy for native | Not applicable: portal-only profile (mandate D3.6) | Needs a decision receipt (`N/A:<receipt>`) from the owner |
| Production completion only from live evidence bound to the promoted deployment | `FIRST_SCHOOL_CUTOVER.md` section 10 (receipts) | Designed |

## 10. Evidence the owner keeps

One folder per release candidate, outside the repository if it holds screenshots
or customer data: the alert rule list with a "live/blocked" mark for each rule;
the first sample export from each provider; the monthly phone test log; every
tabletop and restore drill record; the daily observation log; the incident
reviews. A claim in a status document links to a file here or does not exist.
