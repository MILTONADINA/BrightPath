# Tier B and C documents pack: evidence record (2026-11-29)

Scope: scorecard rows B10 (three documents), B4, C4, C7
(`/Users/milto/Projects/BrightPath-runtime/work/w-masterpiece-scorecard-status-1129/docs/evidence/masterpiece-scorecard-status-20261129.md`).
All six are drafts written from the repository. No product code changed. No
document is legal advice or an approval. Every GAP below is one sentence a
worker can build. A fact the repository does not establish is written in the
document as "TO BE ESTABLISHED" and listed in that document's "Open facts".

| # | Row | Document | GAPs | Open facts |
| --- | --- | --- | --- | --- |
| 1 | B10 | `docs/legal/SUBPROCESSORS.md` | 0 | 12 |
| 2 | B10 | `docs/ops/RUNBOOKS/PERSONAL_DATA_BREACH.md` | 3 | 9 |
| 3 | B10 | `docs/legal/BACKUP_RETENTION_SCHEDULE.md` | 4 | 9 |
| 4 | B4 | `docs/security/ASVS_L2_MAPPING.md` (skeleton) | 4 | 6 |
| 5 | C4 | `docs/ops/SLO.md` | 5 | 8 |
| 6 | C7 | `docs/security/FUZZING_AND_INTAKE.md` and `docs/security/fuzz-schedule.crontab.example` | 8 | 7 |
| | | Total | 24 | 51 |

B4 is a skeleton because the ASVS 5.0 requirement list is not in the
repository. Command: `grep -rln -i "asvs" docs scripts` finds only passing
mentions. The CTO must fetch the official list from the OWASP ASVS GitHub
release for 5.0.0.

## GAPs by document

### 2. PERSONAL_DATA_BREACH.md (3)

1. GAP 1: add an alert route (a paging channel and an owner) so that `authz_denied`, `audit.integrity.break` and `nightly backup FAILED` lines reach a person.
2. GAP 2: write a procedure that rotates `BP_BACKUP_KEY_FILE` and re-encrypts or retires archives made with a leaked key.
3. GAP 3: make the backend emit the metrics that `monitoring/alert-rules.yaml` reads (or rewrite the rules to read the structured log lines that exist).

### 3. BACKUP_RETENTION_SCHEDULE.md (4)

1. GAP A: add a rule and a check so a `BACKUP` erasure work item becomes DONE only after every archive older than the erasure has aged out on every target (30 days with defaults).
2. GAP B: add an append-only erasure register kept off the database host, and a step in `restore.sh` that replays it before service restarts.
3. GAP C: record counsel's decision on what a tombstone may leave in a backup, as a rule the erasure code and the restore check both read.
4. GAP D: give drill copies, evidence copies and the `s3` Storage backend a retention rule and a pruning script.

### 4. ASVS_L2_MAPPING.md (4)

1. GAP AG1: write the generator script that turns the pinned official ASVS 5.0.0 list into the row table of section 5 (needs the file first).
2. GAP AG2: write an algorithm and key-custody inventory for V11.
3. GAP AG3: capture target-path header and TLS receipts through the real host once a host exists.
4. GAP AG4: write a re-map table from the ASVS 4.0 ids cited in `docs/audit/findings/*.md` to 5.0 ids.

### 5. SLO.md (5)

1. GAP 1: add a typed good-or-bad outcome signal for sign-in, attendance commit, grade publish, invoice issue and manual payment record, copying `lms-quiz-journey-signals.helper.ts`.
2. GAP 2: fill `TELEMETRY_SLO_TARGETS` from the owner's approved figures so `GET /privacy/telemetry/signals/health` computes an SLO.
3. GAP 3: repair `monitoring/alert-rules.yaml` and `monitoring/uptimerobot-monitors.json` so they read emitted metrics and the `/api/v1/health` path.
4. GAP 4: add a release step in `docs/ops/RELEASE_PROCESS.md` and a check script that reads the 28-day budget and exits non-zero when it is spent.
5. GAP 5: add a maintenance-window register file once the owner confirms the windows.

### 6. FUZZING_AND_INTAKE.md (8)

1. GAP F1: write `scripts/fuzz/run-scheduled.sh` with the `parsers`, `api` and `callbacks` modes that the schedule file calls.
2. GAP F2: add fast-check as a backend dev dependency and write property tests for the P1 to P6 and P8 targets.
3. GAP F3: add a Schemathesis configuration for `backend/openapi.json` with synthetic sessions from `signin-practice.mjs`.
4. GAP F4: write Deno fuzz tests for the five Edge webhook handlers through `scripts/test-edge-functions.sh`.
5. GAP F5: add a test that fails when `security.txt` expires within 30 days or a URL it lists has no page, and add the missing policy, acknowledgements and PGP key pages.
6. GAP F6: write an idle-reclamation alarm rule (CPU, network and memory below 25% at p95 over 7 days).
7. GAP F7: write quota alarm rules for egress, block volume, Pages builds and the email daily cap.
8. GAP F8: write a backup-freshness alarm (last success older than 26 hours).

## Findings worth the CTO's attention

- `docs/product/owner-decisions/LB-08-LEGAL-PRIVACY.md` says the GitHub backup artifact is unencrypted and kept 30 days. The workflow now encrypts with age and keeps 7 days (`.github/workflows/backup-database.yml:114,127`). The owner record says that job failed at `pg_dump` since 2026-09-12 (`OWNER-OPS-001.md`, Facts).
- `LB-26-TELEMETRY.md` describes portal Sentry and PostHog. On this branch the portal has neither, and a test enforces it (`apps/portal/src/tests/security/telemetry-off.test.ts`).
- `monitoring/alert-rules.yaml` reads metrics the backend does not emit; the backend has no `/metrics` route (`backend/src/common/session-custody/session-custody-metrics.helper.ts:8-9`).
- `monitoring/uptimerobot-monitors.json:28` probes `/api/health`; the routed path is `/api/v1/health`.
- `apps/portal/public/.well-known/security.txt` expires 2026-12-31, and three of its URLs have no page source in the repository.

## How to re-derive the sub-processor list

Run from the repository root.

1. `grep -rn -E "https?://[a-zA-Z0-9.-]+\.[a-z]{2,}" backend/src supabase/functions apps/portal/src apps/marketing/src deploy/selfhost/Caddyfile` and drop test files.
2. `grep -n -E '"(@sentry|resend|stripe|africastalking|firebase-admin|nodemailer|@anthropic-ai/sdk)[^"]*"' backend/package.json`.
3. Read the `connect-src` lines of the root Vercel config and of `deploy/selfhost/Caddyfile`.
4. Compare with the provider table in `docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1.md` section 8.
