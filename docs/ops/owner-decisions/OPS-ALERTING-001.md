# OPS-ALERTING-001 — Who tells the operator, how, and the backup contact

| Field | Value |
| --- | --- |
| Decision IDs | Census LB-33; `BP-OPS-READINESS-001`, `BP-GLOBAL-AC-011`; sibling of `OWNER-OPS-001` and `LB-26` (both on `origin/feature/release-profile`) |
| Accountable | Product and operations owner (the owner) |
| Status | OPEN |
| Unblocks | Alert rules A01 to A17 of `docs/ops/OPERATIONAL_READINESS.md`, the staging canary, go-live stage S3 |
| Needed by | The staging stage (about 2026-11-14 to 2026-11-28) |

## Question

Which service probes the system from outside, keeps the heartbeats, and reaches
the owner's phone, and who can the owner call to authorize a suspension or a
rollback when they cannot act alone?

## Facts

- Nothing alerts anyone today. The nightly backup failed on 92 of its 179 runs
  in 188 days (66 never started, 20 hit the database error, 6 other), 54 of its
  87 "successes" archived an empty file (they ran before the `DATABASE_URL` secret
  existed), and all of it was found by reading the run list. A green job is not
  a signal; only an outside observer catches a job that does not run.
- The login canary needs a provider that runs a **multi-step HTTP script with a
  cookie jar and custom headers** (`Origin`, `Sec-Fetch-Site`, `Sec-Fetch-Mode`,
  `Sec-Fetch-Dest`, later `X-BP-CSRF`): the BFF refuses cookie requests without
  them. Plain "is the page up" monitors cannot do it.
- Vercel keeps runtime logs 1 day on Pro (30 with Observability Plus). Its
  anomaly alerts need Observability Plus and stay quiet at low volume. Drains are
  billed per GB. (Vendor documentation read 2026-10-07; verify at purchase.)
- `LB-26` option A (recommended there) sends no analytics to third parties. A
  probe provider receives only status codes, timings, and the credentials of a
  **synthetic identity-scope account that holds no school data**; a heartbeat
  provider receives pings. Neither is a school-data processor, but both belong in
  the subprocessor inventory (`LB-08`).
- A rollback or suspension needs someone to authorize it when the owner is
  unreachable; today nobody is named.

## Options

| Option | Consequence | Cost (owner verifies) |
| --- | --- | --- |
| **A. One synthetic-monitoring provider with scripted checks, phone push/call and heartbeats; backend Sentry alerts; Vercel failure emails; a named backup contact** | Rules A01 to A05, A11 and A16 become live; A09, A13 and A14 need the small code changes of gaps G3 and G4 | A paid tier of the provider is likely needed for 5-minute scripted checks and a call route; low, recurring |
| B. A plus Vercel Observability Plus | Adds 5xx anomaly alerts (A08) and 30-day logs, so a request-based SLI becomes possible | An add-on on top of Pro |
| C. A canary run from the owner's always-on Mac plus a free heartbeat service | No provider cost; fine for staging. Goes blind whenever the Mac sleeps or loses power, so it cannot back a go-live claim | $0 |
| D. No external alerting | The owner cannot meet `OWNER-OPS-001`; no go-live | $0 |

## Recommendation

**Option A** for staging and go-live, **C** only as the stopgap until A is
chosen, and revisit **B** after the first observation month shows whether
anomaly alerts add anything at one school's volume. Name the backup contact now
and give them `docs/ops/RUNBOOKS/README.md`. Rotate the synthetic account's
password quarterly and keep it identity-scope only.

## Until decided

Alert rules are listed as **blocked**, not live, in the evidence record; the
profile is not activated for the school (stage S3); a contained release may be
deployed because it serves nothing.

## How to answer

"Alerting: Option A; provider _name_; backup contact _role or name_; coverage
window _hours_."
