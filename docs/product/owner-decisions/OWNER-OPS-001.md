# OWNER-OPS-001 — Operating the controlled release as a solo operator

| Field | Value |
| --- | --- |
| Decision IDs | `PRODUCT_SPEC.md` row `OWNER-OPS-001`; `BP-OPS-READINESS-001`; census LB-32, LB-33 and LB-35 |
| Accountable | Product, operations and domain owners (the owner) |
| Status | OPEN |
| Unblocks | Operational readiness (LB-33), backup and restore evidence (LB-32), the release runbook (LB-35) |

## Question

Which journeys are critical, what levels count as healthy, who responds and
when, how much data may be lost, how fast service must return, and what stops
the release?

## Facts

- Nightly backups have failed at `pg_dump` with `ENOTFOUND` since 2026-09-12
  (census, GitHub run 37561902168): a paused or removed project or a stale URL,
  not billing, so paying GitHub will not restore them. The workflow also
  uploads an unencrypted dump to GitHub
  (`.github/workflows/backup-database.yml`).
- The last good backup artifact expires 2026-10-10 21:17 CDT (owner-only, LB-01).
- Supabase Pro keeps 7 daily backups; point-in-time recovery costs $100 per
  month extra (June 2026 snapshot, `docs/LAUNCH_REQUIREMENTS_AND_BUDGET.md`).
- Vercel rollback does not update crons (ADR-002).

## Options

| Option | Consequence |
| --- | --- |
| **A. Solo on-call in school hours, with dual-running paper** | Critical journeys: sign-in, attendance commit, grade publication, invoice issue, manual payment record. Proposed targets, to calibrate in staging: 99.5% availability in school hours over the window, recovery time 4 hours, recovery point 24 hours (daily backup) while the school keeps paper registers and receipt books for the first four weeks. Alerts from Vercel, Supabase and backend errors reach the owner's phone. Abort and contain on any cross-school or cross-tenant disclosure, any lost committed record, or sustained failed commits. One tabletop incident exercise and one restore rehearsal on staging before go-live; a four-week observation window |
| B. A plus a second responder | Cover outside the owner's hours; contractor cost |
| C. A plus point-in-time recovery | Recovery point of minutes; $100 per month |

## Recommendation

**Option A.** Paper dual-running makes a 24-hour recovery point acceptable for
a single controlled school, and the solo limits are stated to the school in
the agreement. Add C once paper records stop and real history accumulates.

## Until decided

No `RELEASE-READY` or `PRODUCTION-COMPLETE` claim (`OWNER-OPS-001`).

## How to answer

"Ops: Option A, window _n_ weeks" (or add B or C).
