# Operations pack for the controlled first-school release

Prepared 2026-10-07 by LANE-OPS (`feature/ops-readiness`, base `e75af030d`) for
census items LB-30 (design), LB-32, LB-33 and LB-35, with the support work for
LB-01. Everything here is **documentation, a tested local tool and prepared
patches**: no Supabase, Vercel or GitHub setting was changed, nothing was
deployed, no production request was made and no backup artifact was downloaded.
Marks used throughout: **[M]** measured from a cited file or read-only API,
**[P]** proposal awaiting an owner answer, **[D]** depends on another lane.

## Read first (owner)

| When | Action | Where |
| --- | --- | --- |
| **By 2026-10-10 21:17 CDT** | Download, verify, encrypt and store `db-backup-2026-09-11` (the only off-platform copy); then rehearse it | `BACKUP_AND_RESTORE.md` sections 3 and 6 |
| This week, ten minutes | Read the production Supabase project's status in the dashboard (paused, gone, or active with a different pooler host) | `BACKUP_AND_RESTORE.md` 2.2, `owner-decisions/OPS-BACKUP-001.md` |
| Before staging planning | Answer the six packets below | `owner-decisions/` |
| Before the carrier merges to `main` | The pre-merge inventory, the `/contact` interim and the rollback-floor procedure | `FIRST_SCHOOL_CUTOVER.md` section 4 |
| When convenient | Carry the prepared governance edits into one signed maintenance transaction | `pending-bound-edits/README.md` |

Two findings from the CI logs bear on the owner mandate and the proposed targets.
The mandate's "failing because Actions billing is blocked" is only part of the
picture: billing or an Actions budget stopped 66 of 92 failed runs, **20 runs
failed at the database** with a Supabase pooler error since 2026-09-12, and
fixing billing does not repair them. And the "24 hour" recovery point proposed in
`OWNER-OPS-001` (option A) is not supported: **no usable backup is demonstrated
before 2026-06-10** (the 54 "successful" runs before the `DATABASE_URL` secret
existed ran a workflow that could not fail on an empty archive, and the audit
measured one), and since the first real dump a usable dump exists for 32 of 120
days, with a worst gap of **26 days**.

## Contents

| Document | Item | What it holds | State |
| --- | --- | --- | --- |
| [`BACKUP_AND_RESTORE.md`](BACKUP_AND_RESTORE.md) | LB-32, LB-01 | CI evidence, cause and the owner's discriminating check, preserve-the-artifact commands, backup scope gaps, repaired-backup design, restore-rehearsal procedure, RTO/RPO receipt contract and drill record, corrections to `DISASTER_RECOVERY.md` | Written; tool tested; workflow repair prepared |
| [`../../scripts/ops/restore-rehearsal.mjs`](../../scripts/ops/restore-rehearsal.mjs) | LB-32 | The rehearsal tool and its tests | 57 hermetic tests pass; 7 opt-in end-to-end tests pass (8 on the production-matching image); 80 mutations killed. Under protected `scripts/` |
| [`OPERATIONAL_READINESS.md`](OPERATIONAL_READINESS.md) | LB-33 | Journeys, SLIs and targets, signal inventory and redaction rules, 17 alert rules, solo on-call plan, canary and abort criteria, observation window, capacity, gaps G1 to G7, Gate 7 mapping | Proposed; needs `OWNER-OPS-001` and `OPS-ALERTING-001` |
| [`RUNBOOKS/`](RUNBOOKS/README.md) | LB-33 | Login outage, backend 5xx and rollback, database down, cron failure, release-envelope 503 | Written from the code and vendor documentation; **none proven yet** |
| [`INCIDENT_TABLETOP.md`](INCIDENT_TABLETOP.md) | LB-33 | One 90-minute exercise chaining the runbooks, with scoring and templates | Ready to run |
| [`FIRST_SCHOOL_CUTOVER.md`](FIRST_SCHOOL_CUTOVER.md) | LB-35 | Eight rules, go/no-go preconditions, the planned 503 window when the carrier lands, release receipt, migration order, same-tree deploys, abort and rollback including crons, the rehearsals, the cutover-day table, secrets by name, BFF key hand-off, the ETag check | Designed; several steps wait on the envelope tooling **[D]** |
| [`STAGING_ENVIRONMENT.md`](STAGING_ENVIRONMENT.md) | LB-30 | Staging topology, host-conditional `/api` rewrite, secrets and origin variables by name, the staging profile, smoke checks, order of work | Designed; prepared items disabled |
| [`staging/portal-rewrites.fragment.json`](staging/portal-rewrites.fragment.json) | LB-30 | The disabled rewrite fragment | Inert |
| [`owner-decisions/`](owner-decisions/) | all | `OPS-BACKUP-001`, `OPS-BACKUP-002`, `OPS-ALERTING-001`, `OPS-STAGING-001`, `OPS-KEYS-001`, `OPS-ROLLBACK-001` | Open |
| [`pending-bound-edits/`](pending-bound-edits/README.md) | LB-30, LB-32 | Patches for the protected paths: backup workflow, staging smoke workflow, clause `INV-VERIFY-065` with gate `[61]`; the script that re-captures the governance patch; the loopback proof of the smoke steps | Verified to apply; not applied |
| [`mutation-proof/`](mutation-proof/run.py) | LB-32 | The harness that breaks the restore tool (80 mutations) and the prepared staging smoke workflow's target guard and run-block rule (6) one guarded behavior at a time, and the recorded output of the full run (86 of 86 killed, 2026-10-07) | Run; repeatable with `python3 -B docs/ops/mutation-proof/run.py` |
| [`CLAUSE_CHECK.md`](CLAUSE_CHECK.md) | all | Which existing clause governs each new rule, and the one clause proposed | Written |

## Older documents in this directory and elsewhere

`DEPLOYMENT.md` is marked deprecated and still names a "staging.brightpath.app"
that does not exist; `MONITORING.md` and `RELEASE_PROCESS.md` are generic;
`docs/deployment/DISASTER_RECOVERY.md`, `docs/runbooks/*` and
`docs/incident-response.md` describe a team rotation and, in places, a Render-era
topology. For the first-school release, the documents above take precedence; the
specific corrections are listed in `BACKUP_AND_RESTORE.md` Appendix C and
`RUNBOOKS/README.md`. Those files were not edited here.

## Governance note

`scripts/ops/` and the two workflow files are governance-protected paths
(`scripts/check-pr-spec-contract.mjs`, `governanceProtectedPath`); they and the
spec clause reach `main` only through the signed maintenance route. Until then the
tool is usable from this branch (plain Node, no install). For the same reason this
branch cannot merge as one ordinary pull request: `docs/ops/` goes by an ordinary
pull request and the protected files by the transaction
(`pending-bound-edits/README.md`, "How this branch reaches `main`").
