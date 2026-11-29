# Fuzzing plan and unknown-unknown intake

Status: DRAFT plan. No fuzzing has run. No schedule is installed. Scorecard row
C7 asks for four things: a disclosure mailbox, scheduled fuzzing, a canary
rollout, and reclamation and quota alarms
(`docs/architecture/MASTERPIECE_WORKFLOW.md:393-395`). This document covers
three of them. The canary is out of scope: it is for the native app, and the
first release is web portal only (`docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1.md:16`).

## 1. Disclosure mailbox: state today

Source: `apps/portal/public/.well-known/security.txt`.

| Line | Field | Value | State |
| --- | --- | --- | --- |
| 1 | Contact | `mailto:security@brightpath.education` | The file names it. That the mailbox exists and is read is not established |
| 2 | Expires | `2026-12-31T23:59:59Z` | The file goes stale 32 days after 2026-11-29. Nothing renews it |
| 3 | Preferred-Languages | `en` | n/a |
| 4 | Canonical | `https://brightpath.education/.well-known/security.txt` | The domain decision is OPEN (`docs/product/owner-decisions/LB-29-DOMAIN-DNS.md:7`). Whether the domain is live: not established |
| 5 | Policy | `https://brightpath.education/security-policy` | No page source found (see below) |
| 6 | Acknowledgments | `https://brightpath.education/security-hall-of-fame` | No page source found |
| 9 | Encryption | `https://brightpath.education/pgp-key.txt` | No key file found in the repository |
| 12 | Hiring | `https://brightpath.education/careers` | A careers page exists in the portal source (`apps/portal/src/pages/careers`) |

How "no source found" was checked: a file-name search under `apps` for
`pgp-key*`, `*security-policy*` and `*hall-of-fame*` returned nothing, and a
text search of `apps/marketing/src`, `apps/portal/src` and `apps/portal/public`
for those three strings matched only `security.txt` itself.

Other facts:

- No test or script reads `security.txt`. A search of `scripts`, `.github` and
  `docs` for "security.txt" found only `docs/penetration-testing-checklist.md:37`
  ("Review security.txt").
- No intake procedure says who reads the mailbox, how fast they answer, or where
  a report is logged. The general incident process is `docs/incident-response.md`;
  the generic breach runbook is `docs/runbooks/security-breach.md`.
- A report that is a personal data breach goes to `docs/ops/RUNBOOKS/PERSONAL_DATA_BREACH.md`.

Intake steps to adopt (once the mailbox exists):

1. Acknowledge within a time the owner sets (TO BE ESTABLISHED).
2. Log the report in a private ledger outside the repository: date, reporter
   handle, affected component, severity, status.
3. Reproduce on the local staging stack with synthetic data. Never test on a
   host that holds real data.
4. Fix with a regression test. Record the test path against the report.
5. Credit the reporter if they agree.

## 2. Fuzzing plan

Goal: find crashes, hangs, wrong refusals and unsafe outputs in code that takes
untrusted input, before a user does.

### 2.1 Targets that exist

Parsers and encoders, in process. Paths verified present.

| # | Target | Entry point | Oracle (what must always hold) |
| --- | --- | --- | --- |
| P1 | Upload type detection | `detectContentType` and `classifyUpload`, `backend/src/common/security-content/detected-file-type.helper.ts:158,179` | Never throws on any bytes. An executable signature is never accepted whatever the label. Script-capable markup comes back only as non-rendering `application/octet-stream` (helper header, lines 1-12) |
| P2 | Rich-text sanitizer | `sanitizeRichText`, `backend/src/common/security-content/rich-text-sanitizer.helper.ts:147` | Output has no script element and no event-handler attribute. Running it twice gives the same output |
| P3 | Output encoders | `encodeHtmlText`, `encodeHtmlAttribute`, `validateNavigationUrl`, `validateCssValue`, `encodeCsvCell`, `validateHeaderValue`, `attachmentDisposition`, `validateDeepLink`, `backend/src/common/security-content/context-encoders.helper.ts:50-186` | No CR or LF passes a header value. No `javascript:` URL passes navigation. A CSV cell never starts as a formula |
| P4 | Redirect allowlist | `matchRedirectTarget`, `backend/src/common/security-content/redirect-allowlist.helper.ts:61` | Only an exact allowlisted origin matches |
| P5 | Body cap | `resolveBodyCap` and the middleware, `backend/src/common/security-content/body-cap.middleware.ts` | A body over the cap answers 413; an invalid override falls back to the default |
| P6 | Learner onboarding batch | `LearnerOnboardDto` (`backend/src/learner-onboard/dto/learner-onboard.dto.ts:35`) and `learner-onboard.helper.ts`, via `POST schools/:organizationId/learner-onboarding` (`learner-onboard.controller.ts:45-50`). The batch is at most 1,500 items (`FIRST_SCHOOL_PORTAL_V1.md:137`) | Mode `validate` writes nothing. Bad items give per-item errors, never a 5xx |
| P7 | Raw provider callback body | The `express.raw` route with a 64 kb limit at `/api/v1/integrations/callbacks` (`backend/src/app-setup.ts:167-170`) and its signature check (INV-SEC-007, `docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md:7626`) | A bad signature is refused. Nothing else changes state |
| P8 | Portal CSV import | `apps/portal/src/hooks/useImport.ts` (papaparse) | Never crashes the page. The profile sends no file to the server (`FIRST_SCHOOL_PORTAL_V1.md:136`), so impact is client-only |
| P9 | Edge webhooks | `supabase/functions/mpesa-webhook`, `mtn-webhook`, `airtel-webhook`, `stripe-webhook`, `whatsapp-webhook` | Unauthenticated or malformed input never credits a payment. These are disabled in the first release |

Public and unauthenticated HTTP endpoints. Paths verified present.

| # | Endpoint | Source |
| --- | --- | --- |
| E1 | `POST /api/v1/auth/web-session/login` | `backend/src/auth/bff-web-session.controller.ts:72` |
| E2 | Recovery ceremonies (three public routes) | `backend/src/auth/web-ceremonies/recovery-ceremony.controller.ts:71,89,104` |
| E3 | Provider ceremonies | `backend/src/auth/web-ceremonies/provider-ceremony.controller.ts:65,89` |
| E4 | Signup intents, verification, username, passkey, native revoke | `backend/src/auth/signup-intents.controller.ts:36,52`; `auth-verification.controller.ts:42,52,62`; `auth-username.controller.ts:122,136`; `passkey.controller.ts:80,92`; `native-session.controller.ts:116` |
| E5 | `POST /contact` (paused: always refused, stores nothing) | `backend/src/app.controller.ts:83-90` |
| E6 | Public organization reference reads | `backend/src/organization/organization-reference.controller.ts:19,59` |
| E7 | `GET /api/v1/health` and `/health/detailed` | `docs/ops/SELFHOST_RUNBOOK.md:214-216` |

Oracles for E1 to E7: no 5xx on any input; every response matches
`backend/openapi.json`; identity-sensitive refusals are identical in body and
close in latency (INV-SEC-020 at `PLATFORM_INVARIANTS_SPEC.md:8223`, INV-SEC-082
at `:8057`); the rate limit holds (`backend/src/common/security-content/fr-016-throttler-fail-closed.spec.ts`).

### 2.2 Harness

| Layer | Harness | State in repository |
| --- | --- | --- |
| P1 to P6 | fast-check property tests run by Jest, with `--maxWorkers=3` | fast-check 3.23.2 is in `pnpm-lock.yaml` only as a dependency of `effect@3.22.1` (lines 14392-14395). No workspace `package.json` declares it. GAP F2 |
| E1 to E7 | Schemathesis against `backend/openapi.json` (about 9.8 MB) on the local staging stack, with synthetic sessions from `deploy/selfhost/practice/signin-practice.mjs` | Not installed, no config. GAP F3 |
| P7, P9 | Deno tests with generated bodies through `bash scripts/test-edge-functions.sh` | The runner exists (`supabase/AGENTS.md`); no fuzz tests. GAP F4 |
| P8 | Vitest with fast-check | Same as F2 |

Rules for every run:

1. Local staging stack, synthetic data only. Never production.
2. Fixed time box per target (10 minutes by default). Print the seed. A failure
   must replay from the seed.
3. Save the failing input and the seed under `$BP_FUZZ_OUT`, outside the
   repository. An input may hold sensitive strings if the fuzzer learned them
   from a real run: never seed a corpus from real data.
4. A finding becomes a regression test with a literal minimized input. Then a
   fix. Then the finding is closed in the private ledger.
5. Cap parallelism: Jest `--maxWorkers=3`. This Mac runs many jobs.

### 2.3 Where the schedule runs

The local-only CI rule: GitHub-hosted minutes are exhausted and CI runs on
ephemeral runners on the owner's Mac (`docs/ops/LOCAL_ACTIONS_RUNNER.md:3-8`).
The security scan workflows carry no schedule trigger by owner decision
(`.github/workflows/nuclei-scan.yml:4-5`, `.github/workflows/zap-scan.yml:4-5`).
So the fuzz schedule is host cron on the owner's Mac, as
`deploy/selfhost/crontab.example` does for backend jobs. The schedule file is
`docs/security/fuzz-schedule.crontab.example`. It calls
`scripts/fuzz/run-scheduled.sh`, which does not exist yet (GAP F1).

Cadence proposed: parsers nightly, API and callbacks weekly. The owner may change it.

## 3. Quota and reclamation alarms

All of this depends on the host. The host is not chosen
(`docs/product/owner-decisions/OWNER_DECISIONS_2026-11-07.md:72`). For the ADR-009 candidate
(Oracle Always Free VM), these are the alarms and their state.

| Alarm | Where it is described | Exists as configuration? |
| --- | --- | --- |
| Idle reclamation: CPU, network and memory all below 25% at p95 over 7 days | `docs/ops/SELFHOST_RUNBOOK.md:200-202`, marked `[U]` (unverified) | No. The runbook gives console steps only. GAP F6 |
| High memory, CPU and disk | `monitoring/alert-rules.yaml` (rules `HighMemoryUsage`, `HighCPUUsage`, `HighDiskUsage`). The monitoring compose starts `prom/node-exporter` (`monitoring/docker-compose.yaml:83`) | Partly. These fire on high use, not low use, so they do not warn of reclamation. Whether Prometheus loads the rule file is not established: the compose mounts it into Grafana provisioning (`monitoring/docker-compose.yaml:28`) |
| Egress against 10 TB, block volume against 200 GB, Pages builds against 500 a month | `SELFHOST_RUNBOOK.md:204`, marked `[U]` | No. GAP F7 |
| Daily email cap (Resend free tier 3,000 a month, 100 a day) | `docs/product/owner-decisions/OWNER-PROVIDER-001.md`, Facts | No alarm. GAP F7 |
| Backup job last success older than 2 hours (hourly) or 26 hours (daily) | `SELFHOST_RUNBOOK.md:212`, marked `[U]` | No. The job logs `nightly backup FAILED` (`deploy/selfhost/backup/nightly-backup.sh:22`) but nothing watches the log. GAP F8 |
| Container restarts, database down | `SELFHOST_RUNBOOK.md:206-211`, marked `[U]` | No cAdvisor in the compose; `DatabaseDown` reads `pg_up`, which needs a Postgres exporter that the compose does not start (`monitoring/alert-rules.yaml:47`) |

No alarm reaches a person (GAP 1 in `docs/ops/RUNBOOKS/PERSONAL_DATA_BREACH.md`).

## 4. Gaps summary

- GAP F1: `scripts/fuzz/run-scheduled.sh` does not exist, so the schedule has nothing to call.
- GAP F2: no fuzz or property tests exist for P1 to P6 and P8, and fast-check is not a declared dependency.
- GAP F3: no Schemathesis configuration or synthetic-session wiring exists for E1 to E7.
- GAP F4: no Deno fuzz tests exist for P7 and P9.
- GAP F5: nothing tests `security.txt` expiry or that its URLs have pages, and the policy, hall-of-fame and PGP key pages are missing.
- GAP F6: no idle-reclamation alarm rule exists.
- GAP F7: no quota alarm rules exist for egress, block volume, Pages builds or the email daily cap.
- GAP F8: no backup-freshness alarm exists.

## Open facts

TO BE ESTABLISHED items. Each goes to the launch packet.

1. TO BE ESTABLISHED: whether `security@brightpath.education` exists, who reads it, and the acknowledgement time. Who: the owner.
2. TO BE ESTABLISHED: whether the domain `brightpath.education` is owned and live (LB-29 is OPEN). Who: the owner.
3. TO BE ESTABLISHED: the security policy text, the acknowledgements page and the PGP key. Who: the owner and counsel.
4. TO BE ESTABLISHED: the production host, which fixes which quota and reclamation alarms apply. Who: the owner.
5. TO BE ESTABLISHED: whether Prometheus loads `monitoring/alert-rules.yaml` in the shipped monitoring compose. Who: an engineer, by running the stack locally.
6. TO BE ESTABLISHED: the path of the repository on the Mac that runs the schedule (the example file uses a placeholder). Who: the owner.
7. TO BE ESTABLISHED: the paging channel for alarms. Who: the owner.
