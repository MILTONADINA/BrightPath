# Service level objectives (SLO) and release halt rule

Status: DRAFT. No measurement has been taken. The owner has not approved any
target. This document fixes the arithmetic and the rule so that a measurement
can start when a release exists. The scorecard row is C4: "Per-journey SLO of
99.5% by default, with declared maintenance windows, pending owner
confirmation; 99.9% once a second node exists. A spent error budget halts
releases" (`docs/architecture/MASTERPIECE_WORKFLOW.md:388-390`).

## 1. Which journeys

The release profile does not name "critical journeys" as a list. Its section
10 groups journey evidence as provisioning, people and access, isolation, school
journeys, and finance and reports (`docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1.md:355-358`).
The owner packet for operations does name five critical journeys in its
recommended option: "sign-in, attendance commit, grade publication, invoice
issue, manual payment record" (`docs/product/owner-decisions/OWNER-OPS-001.md:32`).
That packet is OPEN (`OWNER-OPS-001.md:7`; queue row 18 at
`docs/product/owner-decisions/OWNER_DECISION_QUEUE.md:63`). This document uses
those five and maps each to profile list A rows. The list becomes final when
the owner answers.

| # | Journey | Profile list A rows | Operations |
| --- | --- | --- | --- |
| J1 | Sign-in | 5, 7, 52 | `BP-IDENTITY-PASSWORD-001`, `BP-SESSION-CREATE-001`, `BP-IDENTITY-MFA-001` (`FIRST_SCHOOL_PORTAL_V1.md:91,93,138`) |
| J2 | Attendance commit | 26 | `BP-ATTENDANCE-COMMIT-001` (`:112`) |
| J3 | Grade publication | 33 | `BP-GRADE-PUBLISH-001` (`:119`) |
| J4 | Invoice issue | 37 | `BP-INVOICE-ISSUE-001` (`:123`) |
| J5 | Manual payment record | 38 | `BP-FIN-MANUAL-SETTLEMENT-001` (`:124`) |

## 2. Objective and error budget

Default objective: 99.5% per journey over a rolling 28-day window. It rises to
99.9% only when a second node exists. Today the draft topology is one node
(ADR-009 candidate is one VM, `OWNER_DECISIONS_2026-11-07.md:45`), so 99.5%
applies.

The unit of measure is a good outcome of the journey, not a server being up.
A request counts as good when it ends with a success or with an expected
refusal (4xx for the caller's own error). It counts as bad on a 5xx, a
timeout, or an indeterminate result. The exact "good" definition per journey is
TO BE ESTABLISHED by the owner (Open facts).

Arithmetic, window = 28 days:

| Item | 99.5% | 99.9% |
| --- | --- | --- |
| Minutes in 28 days (28 x 24 x 60) | 40,320 | 40,320 |
| Allowed bad fraction | 0.5% | 0.1% |
| Time budget if measured by time (24x7) | 201.6 min (3 h 21 min 36 s) | 40.32 min |
| Request budget per 1,000,000 requests | 5,000 bad | 1,000 bad |
| Request budget when a journey has N requests in the window | floor(0.005 x N) | floor(0.001 x N) |

Low volume warning: one school has few commits. For example, with 2,000
attendance commits in 28 days the 99.5% budget is 10 bad commits. One bad day
can spend it. The owner may prefer a time-based measure for low-volume
journeys. That choice is TO BE ESTABLISHED.

School hours. `OWNER-OPS-001.md:32` proposes "99.5% availability in school
hours". The hours are not defined anywhere in the repository. If the
measure is limited to school hours, minutes in the window = hours per day x 60 x
days in the window, and the budget is 0.5% of that number. The hours are TO BE
ESTABLISHED by the owner and the school.

Spend rate. Burn rate = (bad fraction in a period) / 0.005. A burn rate of 1
spends exactly the budget over 28 days. Alert levels are not set. Thresholds
are open under `OPS-ALERTING-001` (`backend/src/privacy-rights/telemetry-signal-inventory.ts:16`).

## 3. Declared maintenance windows

Pending owner confirmation. The scorecard wording is kept: "declared
maintenance windows, pending owner confirmation". No window is declared in the
repository. A search of `docs` for "maintenance window" found only database,
migration and admin-guide mentions (`docs/OWNER_PENDING_MIGRATIONS.md:109`,
`docs/admin-guide.md:434`), not a declared schedule.

Rule when the owner confirms: a declared window is announced to the school in
advance, is written down with a start and end in UTC, and its minutes are
removed from the denominator. An undeclared outage is never excused.
The announcement lead time and the maximum minutes per window are TO BE
ESTABLISHED.

## 4. Signals: what measures each journey today

Findings that apply to every journey:

- The backend has no metrics library and no `/metrics` route
  (`backend/src/common/session-custody/session-custody-metrics.helper.ts:8-9`).
  The Prometheus rules in `monitoring/alert-rules.yaml` read
  `http_requests_total`, `auth_login_failed_total` and similar names. No code
  emits them (search of `backend/src`, `backend/package.json` and
  `apps/portal/src` found none). Those rules cannot fire.
- The inventory defines a `backend_request` signal: route template, status,
  duration, release sha (`telemetry-signal-inventory.ts:54-82`), sourced from
  "Vercel runtime logs". It is a definition. A search of `backend/src` for
  `durationMs` finds it only in the inventory and in an unrelated helper, so I
  found no code that writes that log line (not proven absent: the search of
  `routeTemplate` timed out).
- The inventory also defines `synthetic_probe` (`:100-112`). The SLO targets
  table is empty: `TELEMETRY_SLO_TARGETS = {}`
  (`backend/src/privacy-rights/telemetry-signal-health.service.ts:30`), so
  `GET /privacy/telemetry/signals/health` reports no SLO.
- The uptime-monitor file lists five URLs, including `/api/health`
  (`monitoring/uptimerobot-monitors.json:28`). The backend prefix is `api/v1`
  (`backend/src/app-setup.ts:156`), and the runbook says a bare `/health` is not
  routed (`docs/ops/SELFHOST_RUNBOOK.md:214`). The file also uses a placeholder
  Supabase project (`:43`). It probes pages, not journeys.
- The nearest journey probe is `deploy/selfhost/practice/practice-probe.mjs`.
  It runs one pass of list A requests against a practice stack and prints
  status and error code (`practice-probe.mjs:1-8,57-65`). It is practice-only
  and runs when someone starts it.

| Journey | Signal that would measure it | Exists today? |
| --- | --- | --- |
| J1 Sign-in | Outcome of `POST /auth/web-session/login` (`backend/src/auth/bff-web-session.controller.ts:72`) and the MFA step, by status class | GAP: no emitter. Page probes only (`uptimerobot-monitors.json:58`) |
| J2 Attendance commit | Outcome of the commit with `intent_id` (`backend/src/attendance/attendance-configured-commit.service.ts:145`): committed once, replayed, or failed | GAP: no counter. The `intent_id` replay gives a way to define "good" (`FIRST_SCHOOL_PORTAL_V1.md:277`) |
| J3 Grade publication | Outcome of the publish call (practice-probe reads `/api/v1/academic-publication/grades/published`, `practice-probe.mjs:57-58`) | GAP: read probe only, no outcome counter |
| J4 Invoice issue | Outcome of invoice issue | GAP: no counter |
| J5 Manual payment record | Outcome of manual settlement | GAP: no counter |

A pattern exists to copy. The LMS quiz journey emits typed journey signals
(`backend/src/assessments/lms-quiz-journey-signals.helper.ts`). No equivalent
exists for J1 to J5.

## 5. Release halt rule

1. Each journey has a budget per section 2 over the trailing 28 days.
2. When the budget of any journey is spent (bad outcomes reach 100% of the
   budget), releases halt for the whole product. This is the scorecard rule
   "A spent error budget halts releases".
3. While halted, only these may ship: a change that fixes the cause of the spent
   budget, a security fix, and a rollback. Each carries a note naming the
   journey and the budget figures.
4. Releases resume when the trailing-28-day budget is positive again, or when
   the owner records a written exception with the reason and the risk.
5. The halt is evaluated before each production release. The owner is the
   decision maker (solo operator, `OWNER-OPS-001.md:32`). Who may declare an
   exception: TO BE ESTABLISHED.
6. The halt does not stop incident containment (`docs/ops/RUNBOOKS/PERSONAL_DATA_BREACH.md`,
   section 3).

Where the check would run. No gate reads a budget today. The release steps are
in `docs/ops/RELEASE_PROCESS.md` (production release at line 68), which has no
budget step. GAP.

Owner alert. No alert reaches a person (GAP 1 of the breach runbook). The
budget needs a paging channel (TO BE ESTABLISHED).

## 6. Gaps summary

- GAP 1: no emitter writes a good or bad outcome for J1 to J5.
- GAP 2: `TELEMETRY_SLO_TARGETS` is empty, so no SLO is computed.
- GAP 3: `monitoring/alert-rules.yaml` and the uptime monitors point at metrics
  and paths the backend does not emit or route.
- GAP 4: no gate evaluates the budget before a release.
- GAP 5: no declared maintenance schedule exists.

## Open facts

TO BE ESTABLISHED items. Each goes to the launch packet.

1. TO BE ESTABLISHED: the final list of critical journeys (OWNER-OPS-001 is OPEN). Who: the owner.
2. TO BE ESTABLISHED: the definition of a good outcome per journey, and whether to measure by request or by time. Who: the owner.
3. TO BE ESTABLISHED: school hours, if the objective is limited to them. Who: the owner and the school.
4. TO BE ESTABLISHED: the declared maintenance windows, notice period and maximum length. Who: the owner. Pending owner confirmation.
5. TO BE ESTABLISHED: alert thresholds and the paging channel (OPS-ALERTING-001). Who: the owner.
6. TO BE ESTABLISHED: who may grant a halt exception. Who: the owner.
7. TO BE ESTABLISHED: the log or metric store that holds the signal at the chosen host (Vercel logs, or the self-host stack). Who: the owner, once the host is chosen.
8. TO BE ESTABLISHED: the date a second node exists, which raises the objective to 99.9%. Who: the owner.
