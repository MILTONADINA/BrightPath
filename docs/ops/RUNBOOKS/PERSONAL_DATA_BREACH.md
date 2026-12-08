# Runbook: personal data breach (72-hour clock)

Status: DRAFT. Not reviewed by counsel. Not rehearsed. It uses only controls
that exist on this branch. Where no control exists it says GAP.

Use it when personal data may have been seen, changed, lost or taken by
someone who should not have it. A school is the data controller for its own
records, and BrightPath is expected to act as processor. That role split is
proposed, not settled (`docs/product/owner-decisions/LB-08-LEGAL-PRIVACY.md`,
"Retention, rights and incidents"). The profile treats incident handling as "a
manual, rehearsed runbook; no product operation"
(`docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1.md`, row `BP-INCIDENT-MANAGE-001`).

About the number 72. The specification calls a "72-hour deadline" an
"unapproved example" that is superseded (`docs/architecture/specs/SECURITY_SPEC.md:480-482`).
So in this runbook 72 hours is the internal working clock. It is not a legal
deadline. The legal deadline per country is TO BE ESTABLISHED (section 7).

Related: general incident process `docs/incident-response.md` (severity table
at lines 13-22; its contact table at lines 294-303 holds placeholders only).
The older generic technical breach runbook is `docs/runbooks/security-breach.md`
(containment, assessment and evidence steps for a hosted setup). Its
notification section leaves every deadline as a counsel-owned placeholder
(`docs/runbooks/security-breach.md:245-261`). This runbook adds the clock, the
decision table and the local tabletop, and uses only controls found on this branch.

## 1. The clock

- T0 is the moment anyone on the BrightPath side first becomes aware that
  personal data may be involved. Write T0 down in UTC when you start.
- T0 + 0 to 4 h: contain (section 3) and start the evidence log (section 4).
- T0 + 24 h: first assessment done (section 5). Decide: breach confirmed,
  not confirmed, or still unknown.
- T0 + 48 h: if confirmed or still unknown, the controller (the school) has
  been told what is known. Counsel has the draft notice.
- T0 + 72 h: the notification decision is recorded in the table in section 6,
  whether or not a regulator is notified.

The clock never pauses for a weekend. The legal clock origin may differ from
T0 (controller awareness versus processor awareness). That is an open fact.

## 2. Detection signals that exist today

Each row is a signal a person can read now. "Wired" means code emits it.

| Signal | What it shows | Where | Wired? |
| --- | --- | --- | --- |
| `authz_denied` log line | An authorization refusal: route template, reason, request id. No identifiers | `backend/src/auth/authz-denial-log.helper.ts:40` | Yes |
| `audit.integrity.break` log line, `alert: 'PAGE'`, metric `audit_integrity_break_total` | The audit chain is broken: possible tampering | `backend/src/audit/audit-integrity-alert.service.ts:38-40`; run by `GET internal/cron/audit-integrity` (`backend/src/audit/audit-integrity-cron.controller.ts:49`) | Yes |
| `release.operation.denied operation=<id> refusal=<reason>` log line | A call to an operation the release does not admit; counter `release_operation_denied_total` | `backend/src/settings/country-profiles-release.helper.ts:238`; `backend/src/subscriptions/release/release-operation-metrics.helper.ts:6` | Yes |
| Session custody metrics | Counters for session handling | `backend/src/common/session-custody/session-custody-metrics.helper.ts` (counter names not read for this draft) | Yes (names: TO BE ESTABLISHED) |
| `GET /ops/signals` | Redacted aggregate signal snapshot, capability `ops.signals.read` | `backend/src/audit/api-provider-observability.controller.ts:71` | Yes |
| `GET /privacy/telemetry/signals/health` | Missing-signal state per inventoried signal; SLO targets are empty | `backend/src/privacy-rights/telemetry-signal-health.controller.ts:77`; `telemetry-signal-health.service.ts:30` | Yes |
| `GET /audit/search` | Authorized audit search for the operator and the school administrator | `backend/src/audit/audit-search-snapshot.controller.ts:54-59` | Yes |
| Backend crash reports (Sentry) | Scrubbed exception class and frames | `backend/src/common/monitoring/sentry.service.ts:75-77` | Only when `SENTRY_DSN` is set; manifest is DRAFT |
| `GET /api/v1/health/detailed` | Database and release-authority state | `docs/ops/SELFHOST_RUNBOOK.md:216` (cites `backend/src/common/health.controller.ts:66-106`) | Yes |
| Prometheus rules `SuspiciousLoginActivity`, `RateLimitExceeded`, `SQLSyntaxErrors` | Failed-login rate, 429 rate, SQL errors | `monitoring/alert-rules.yaml:209,221,232` | GAP 3: the rules read `auth_login_attempts_total`, `http_requests_total` and `database_errors_total`. A search of `backend/src`, `backend/package.json` and `apps/portal/src` found no code that emits them (no `prom-client`). Treat these rules as not firing |
| Backup job failure | `nightly backup FAILED` line | `deploy/selfhost/backup/nightly-backup.sh:22`; log path `deploy/selfhost/backup/crontab.nightly.example:12` | Yes, but nobody is paged (GAP 1) |
| School or user report | A person tells you | `docs/incident-response.md:100-112` | n/a |

GAP 1: no alert routes any of these signals to a person. Today the operator
must read them. The paging channel and owner are TO BE ESTABLISHED
(`OWNER-OPS-001` is OPEN).

## 3. Containment with controls that exist

Do the least that stops the harm. Record each action (section 4) before and
after.

| Need | Control | How |
| --- | --- | --- |
| End every session of one person | `BP-SESSION-REVOKE-001` | `POST /security/sessions/:userId/revoke-all`, administrator with a current grant (`backend/src/security/principal-session-revoke.controller.ts:50`) |
| End every session of one person (operator form) | Sign-out-all | `POST /security/sessions/:userId/sign-out-all` (`backend/src/security/security-write.controller.ts:99`) |
| End the caller's own sessions | Self-service | `POST /security/sessions/me/terminate-all` (`backend/src/security/security.controller.ts:123`); BFF logout `POST /auth/web-session/logout` (`backend/src/auth/bff-web-session.controller.ts:134`) |
| Remove a staff member's authority | Grant revoke (row 14) plus session revoke (row 9) | `FIRST_SCHOOL_PORTAL_V1.md` rows 9 and 14. Route path for grant revoke: not read for this draft |
| Cancel an unused invitation | `BP-INVITATION-REVOKE-001` | `POST /.../:id/revoke` (`backend/src/identity/identity-invitations.controller.ts:133`) |
| Restrict a whole tenant without deleting records | `BP-TENANT-RESTRICT-001` | `POST /platform/tenants/:tenantId/restrictions`, authority `tenant.restrict` (`backend/src/tenancy-lifecycle/tenant-restriction.controller.ts:46,69-78`). Lift: `POST .../:restrictionId/lift` (`:79`) |
| Stop an operation or the whole business surface | Release-authority deny | The `ReleaseAdmissionGuard` refuses every unadmitted operation in a restricted runtime (`backend/src/common/guards/release-admission.guard.ts:94`). The emergency disable removes operations only: `docs/incident-response.md:242-277`, row 2 of the failure table. That section says the signer and the emergency role are not named (`:244`); confirm the current state in ADR-007 before relying on it |
| Check why the release is denying | Read-only preflight | `node deploy/selfhost/production/release-authority-preflight.mjs` prints `RELEASE_AUTHORITY_DENIED:<finding>` lines and always exits 1 (`deploy/selfhost/production/release-authority-preflight.mjs:16-20`) |
| Turn off one provider | Unset its key and redeploy | `SENTRY_DSN` (`sentry.service.ts:75-77`), `ANTHROPIC_API_KEY` (`backend/src/ai/ai-client.ts:22-27`), `EMAIL_TRANSPORT` (`deploy/selfhost/docker-compose.yml:316-319`) |
| Rotate a secret | Hosted path | `docs/deployment/DEPLOYMENT_GUIDE.md:482-496`: service role key, JWT secret (forces re-login), `ENCRYPTION_KEY` (needs a data migration, do not just change it), SMTP and SMS keys |
| Rotate a secret | Self-host path | `deploy/selfhost/generate-secrets.sh:11-18` refuses to overwrite `.env`; the operator removes the file, regenerates, and restarts. Rotating the JWT secret needs the dependent keys regenerated too: TO BE ESTABLISHED (no procedure is written) |
| Rotate the M-Pesa callback allowlist | Runbook | `docs/ops/RUNBOOKS/MPESA_ALLOWLIST_ROTATION.md` |
| Rotate the backup key | None written | GAP 2: no procedure re-encrypts or retires old archives when `BP_BACKUP_KEY_FILE` leaks |
| Purge a leaked secret from git history | Runbook | `docs/security/SECRET_HISTORY_PURGE.md` |

Do not delete data, logs or archives while containing. Restriction and revoke
keep the evidence (`FIRST_SCHOOL_PORTAL_V1.md` row 2).

## 4. Evidence to preserve

Write all of it to a directory outside the repository, mode 700, and note the
SHA-256 of each file in the log.

1. The incident log: T0, who, what was seen, every action with a UTC time.
2. Backend logs for the window. Self-host: `docker compose logs --no-log-prefix backend` from `deploy/selfhost`. Hosted: the Vercel runtime logs (retention: TO BE ESTABLISHED).
3. The `authz_denied`, `audit.integrity.break` and `release.operation.denied` lines for the window.
4. An audit search export for the affected tenant (`GET /audit/search`, snapshot `POST /audit/search/snapshots`, `audit-search-snapshot.controller.ts:84`).
5. The output of the release-authority preflight (section 3).
6. A copy of the newest encrypted backup archive and its `.sha256` and `.hmac` sidecars, before the nightly job prunes it. Local retention is 7 archives (`nightly-backup.sh:8,20`).
7. The release SHA and the manifest digest in force (`RELEASE_ARTIFACT_MANIFEST_DIGEST`, `deploy/selfhost/docker-compose.yml:323`).
8. The decision record of section 6.

Never copy tokens, passwords or learner records into the incident log. Use
tenant and user ids only (INV-SEC-005, `docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md:7552`).

## 5. Assessment

Answer in writing, with the evidence for each answer:

1. What happened, and is it still happening?
2. Which tenants and schools are affected? Is more than one affected? A
   cross-tenant or cross-school disclosure aborts the release
   (`docs/product/owner-decisions/OWNER-OPS-001.md`, Option A).
3. Which data classes (`FIRST_SCHOOL_PORTAL_V1.md:245-259`)? Learner records
   are children's data.
4. How many people? Which countries are they in?
5. Was the data readable? Backups are encrypted with AES-256 and an HMAC
   (`deploy/selfhost/backup/pg-dump-hourly.sh:2-3`). A stolen backup without
   the key file is not readable.
6. Is any record lost or wrong? Check the audit chain (section 2).
7. Can harm to a person follow? Name it.

## 6. Notification decision table

Fill one row per affected country. Do not fill the grey cells from memory.

| Country of affected people | Regulator | Legal basis for the duty | Deadline from legal clock origin | Individuals to be told? | Who tells | Decision (UTC time, who) |
| --- | --- | --- | --- | --- | --- | --- |
| TO BE ESTABLISHED per tenant country (counsel) | TO BE ESTABLISHED per tenant country (counsel) | TO BE ESTABLISHED per tenant country (counsel) | TO BE ESTABLISHED per tenant country (counsel) | TO BE ESTABLISHED per tenant country (counsel) | The school as controller, unless counsel says otherwise | |

Internal rule that does not need counsel: tell the school within the
working clock of section 1, because the school cannot meet its own duty
without it. The contract term that fixes this is TO BE ESTABLISHED. Check
`docs/legal/DATA_PROCESSING_ADDENDUM.md` for the clause; this draft did not
establish one.

## 7. After

1. Restore normal service: lift restrictions (`.../lift`), re-admit operations
   only with an admitted successor manifest (`docs/incident-response.md:279`).
2. Post-incident review (`docs/incident-response.md:180-230`; section 7 ends before section 8 at line 231).
3. Add a regression test for the cause. Sev-2 and above need a ledger entry
   (scorecard C6).
4. File the evidence directory path in the launch packet.

## 8. Tabletop checklist (local stack, synthetic data only)

Run on the local self-host staging stack, never on production and never with
real people's data. Stack bring-up: `deploy/selfhost/README.md:146-154` and
the local staging overlay at `:293-298`. The synthetic seed is
`deploy/selfhost/seed.sh`.

Scenario: a staff laptop with a signed-in portal session is reported stolen.

- [ ] 1. Write T0 in UTC. Start the incident log in a scratch directory.
- [ ] 2. `cd deploy/selfhost && docker compose ps`. All services up. Record it.
- [ ] 3. Sign in as a seeded synthetic school administrator and as a seeded synthetic teacher.
- [ ] 4. As the administrator, revoke the teacher's sessions through the portal BFF (`POST /security/sessions/:userId/revoke-all`). Use the same-origin `/api` path and the CSRF contract of ADR-005.
- [ ] 5. As the teacher, reload. Expect a refusal. Record the status.
- [ ] 6. Revoke the teacher's grant. Record the route you used (this fills the open fact in section 3).
- [ ] 7. Run `node deploy/selfhost/production/release-authority-preflight.mjs`. Expect `RELEASE_AUTHORITY_DENIED` lines and exit 1. Keep the output.
- [ ] 8. Collect `docker compose logs --no-log-prefix backend` and find one `authz_denied` line from step 5. Note it carries no identifiers.
- [ ] 9. Run an audit search for the synthetic tenant. Save a snapshot.
- [ ] 10. Take the evidence list of section 4. Mark each item present or missing.
- [ ] 11. Fill section 5 as if the data were real. Time how long it took.
- [ ] 12. Fill one row of section 6 with the literal text "TO BE ESTABLISHED". Note who would have to supply it.
- [ ] 13. Write the elapsed time from T0 to the decision. Record every GAP found.
- [ ] 14. Optional: restrict the synthetic tenant (`POST /platform/tenants/:tenantId/restrictions`), confirm a business call is refused, then lift it.

The tabletop passes when every step has a recorded result and every GAP is
filed. A pass is a rehearsal receipt for `BP-INCIDENT-MANAGE-001`. It is not
legal approval.

## Open facts

TO BE ESTABLISHED items. Each goes to the launch packet.

1. TO BE ESTABLISHED: the school's country and every country its data subjects live in. Who: the owner, at onboarding.
2. TO BE ESTABLISHED: per country, the regulator, the legal basis for the notification duty, the deadline, the clock origin and the content of the notice. Who: counsel.
3. TO BE ESTABLISHED: the contractual deadline for BrightPath to tell the school. Who: counsel, in the data processing addendum.
4. TO BE ESTABLISHED: the paging channel, the on-call owner and the emergency contacts (`docs/incident-response.md:294-303` holds placeholders). Who: the owner (`OWNER-OPS-001`).
5. TO BE ESTABLISHED: whether the emergency-disable authority and signer exist (ADR-007 status). Who: the owner.
6. TO BE ESTABLISHED: the grant-revoke route and the session-custody metric names. Who: an engineer, by reading the controllers.
7. TO BE ESTABLISHED: log retention at the chosen host. Who: the owner, once the host is chosen.
8. TO BE ESTABLISHED: the self-host secret rotation steps for the JWT secret and its dependent keys. Who: an engineer.
9. GAP 1 (no alert reaches a person), GAP 2 (no backup-key rotation procedure) and GAP 3 (Prometheus rules have no emitters) are listed in `docs/evidence/tierb-docs-pack-20261129.md`.

## 9. Exceptional-access signal: local delivery is not owner receipt

### P05-N19-ALERT-001 — local delivery/receipt acceptance contract

Authority: feature 82 FR-011 and O-05-2; `INV-SEC-059`; ADR-003
RT-AC-001/005/007/008/009. This clause governs the bounded local seam, not
permission to enable support access or an operational paging SLO.

- Release 1 MUST keep exceptional access disabled and the impersonation
  controller unregistered. An operator/support role or cached admin claim MUST
  NOT admit the inventoried school-content handlers or disclose their targets.
- `support_elevation.started` MUST NOT mean delivered merely because a log was
  written. An unbound seam returns `pending`; this is not durable enqueueing.
- A bound seam MUST persist the closed event before receiver dispatch. Its
  payload is only the fixed event name, alert marker, opaque audit-session
  reference and expiry. No learner/target/contact data, reason text, credential,
  provider response or exception message belongs in that event or its receipt.
- A stable event identity MUST survive retry. The store MUST atomically claim
  one due attempt, fence stale acknowledgements and deduplicate enqueueing;
  the receiver MUST deduplicate acceptance by the same identity. Changed
  content for an existing identity MUST fail closed, not replace the event.
- The local adapter contract permits at most three attempts, with 2/4/8-second
  claim backoff and a 1-second abortable receiver deadline. Each invocation
  handles at most one event. Outage, invalid/mismatched receipt, timeout,
  persistence failure and exhausted attempts MUST remain `pending`, never
  silently dropped or described as delivered. Store I/O must itself be bounded
  by the eventual adapter. Exhausted pending work requires reviewed recovery;
  an unbounded process-local retry loop is not a recovery mechanism.
- `delivered` requires a matching receiver receipt persisted by the current
  claim and read back from the store. Receiver acceptance is NOT human
  acknowledgement, owner approval or authority to access school data.

Enforcement: `backend/src/auth/support-elevation-alert.delivery.spec.ts`,
`backend/src/auth/platform-admin-school-content-denial.spec.ts` and
`backend/src/auth-ceremonies/fr-016-impersonation-absent.spec.ts`. Falsifiers
include a log-only path returning delivered, a receiver outage clearing pending
work, or a widened role/registered support controller passing those tests.

The synthetic file journal proves local byte persistence across adapter and
dispatcher reconstruction. Its claims are atomic only within one JavaScript
process; it is NOT the production database adapter, cross-instance concurrency,
crash/fsync durability, an authenticated channel or an owner-delivery rehearsal.
The dormant service still has no delivery binding. GAP 1 remains open.

Separately sized follow-up: commit the authoritative start and minimal event in
one PostgreSQL transaction through ADR-003; implement a bounded shared-store
claim/receipt adapter and governed worker, test rollback/restart/cross-instance
deduplication, and monitor pending age/exhaustion without protected labels.
Owner prerequisites: authorize any future exceptional access, approve the exact
recipient/channel (reconcile O-05-2's target-school second administrator with the
on-call owner), and rehearse transport receipt plus independent human
acknowledgement. Preserve the disabled profile until those decisions and the
scoped reason, TTL, step-up, approval, revocation and audit proofs are accepted.
See `docs/evidence/defense-p05-support-access-proof.md` for the bounded receipt
and the access paths that still need separate review.
