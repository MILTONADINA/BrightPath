# Runbook: security incident response (solo operator)

Status: DRAFT. Not rehearsed, not reviewed by counsel. Production concern #157. Written for one
person acting alone. Every capability named here was found in the code at the head of `dev`
(`36043c8b9b`) and is cited. A step with no tooling says `NOT YET POSSIBLE`. A legal step says
`OWNER + COUNSEL` and is left empty on purpose.

Companion documents. Personal data breach clock and decision table:
`docs/ops/RUNBOOKS/PERSONAL_DATA_BREACH.md` (read it for sections 1, 5, 6 and the tabletop).
Generic severity table and release-profile recovery: `docs/incident-response.md`. Single points of
failure: `docs/ops/SPOF_REGISTER.md`. Threat model: `docs/security/THREAT_MODEL.md`.

Rules while you work:

- Write T0 in UTC the moment you suspect an incident. Keep a log of every command with its time
  and exit code, in a private directory outside the repository, mode 700.
- Never put a token, a password, a key, a learner record or a mail address in the log. Use tenant
  ids, user ids, request ids and operation ids.
- Contain before you clean. Do not delete data, logs, archives or accounts. Restriction and
  revocation keep the evidence.
- Do not announce, change DNS or restore a backup before section 3 (evidence) is done.

## 1. How an incident is detected today

Nothing delivers an alert to a person. Every signal below is a log line, a database row or a
route that the operator has to read. The paging channel and the on-call owner are not decided
(`OWNER-OPS-001`, status OPEN; `SPOF-11`).

| Signal | What it shows | Where (file:line) | Alert delivered? |
|---|---|---|---|
| Audit chain break | Log line `audit.integrity.break`, `alert: PAGE`, metric `audit_integrity_break_total`: possible tampering with the audit trail | `backend/src/audit/audit-integrity-alert.service.ts:38-40`, run by `GET /api/v1/internal/cron/audit-integrity` (`backend/src/audit/audit-integrity-cron.controller.ts:49`) | NO. Also unverified that the route runs in production at all: it is not a probe route and only `/health` is (`backend/src/common/health.controller.ts:41,51`); see `CRON_FAILURE.md` section 2 |
| Authorization denial | Log line `authz_denied` with route template and reason, no identifiers | `backend/src/auth/authz-denial-log.helper.ts:40` | NO |
| Release denial | `release.operation.denied operation=<id> refusal=<reason>` | `backend/src/settings/country-profiles-release.helper.ts:236-240` | NO |
| Account lockout (failed-attempt counter) | A row in `security_audit_events` with `event_type: 'account_locked'`, severity high, after repeated failed sign-ins | `backend/src/security/security-lockout.service.ts:130`, table `backend/prisma/schema.prisma:8519`; read with `GET /security/events/:userId` (`backend/src/security/security-events.controller.ts:53`, roles `ADMIN`, `PRINCIPAL`, `OWNER`) | NO. The same table also takes any signed-in user's own `POST /security/events` (`security-events.controller.ts:68-84`): a row is a hint, not proof |
| Sign-in budget (portal path) | Log line `login budget denied: class=<class> ceiling=<ceiling>` and the generic 429. This is the portal's lockout. About five unauthenticated requests lock a known account for 900 s, so this signal is also the attacker's lever (SEC-047, external ledger) | `backend/src/common/session-custody/login-budget.guard.ts:94-96` | NO |
| Direct provider sign-in | Provider auth logs only. Wrong passwords sent straight to the provider are not throttled by the portal budget (SEC-058, external ledger, observed on staging) | Provider dashboard (Supabase Auth logs) | NO, and invisible in the backend |
| Tripwire or honeypot signals | NOT ON THIS BRANCH. A search of `backend/src` found no tripwire code (one comment in `backend/src/transport/transport-access.helper.ts:32` about a different runtime check). The security lab lists tripwires as queued work (item P02, external) | none | `NOT YET POSSIBLE` |
| Operational signal snapshot | Redacted aggregate counts, capability `ops.signals.read` | `GET /ops/signals` (`backend/src/audit/api-provider-observability.controller.ts:71`) | NO |
| Telemetry signal health | Which inventoried signals are missing | `GET /privacy/telemetry/signals/health` (`backend/src/privacy-rights/telemetry-signal-health.controller.ts:77`) | NO |
| Crash and job failure reports | Sentry events for crashes and permanently failed jobs | `backend/src/queues/job-failure-reporter.ts`, `backend/src/common/monitoring/sentry.service.ts:75-77` | Only when `SENTRY_DSN` is set and someone reads Sentry |
| Backup job failure | Hosted: a red workflow run. Self-host: line `nightly backup FAILED` | `.github/workflows/backup-database.yml`, `deploy/selfhost/backup/nightly-backup.sh:22` | NO |
| Prometheus rules (`SuspiciousLoginActivity`, `RateLimitExceeded`, `SQLSyntaxErrors`) | Rules exist in `monitoring/alert-rules.yaml`, but `prom-client` is not a dependency of the backend and no emitter was found | `monitoring/alert-rules.yaml` | NO. Treat as not firing |
| A school or user report | A person tells you | `docs/incident-response.md` | n/a |
| Host logs | Vercel runtime logs, Supabase Auth and database logs; retention not established | Provider dashboards | NO |

What you can read at the start of an incident, in order: Vercel runtime logs for `authz_denied`,
`release.operation.denied` and `login budget denied`; `GET /audit/search` for the tenant;
`GET /security/events/:userId`; the provider's Auth log; the last backup run.

## 2. First 15 minutes: contain

Do the least that stops the harm. Record each action with its UTC time before and after. Every
route below needs a signed-in principal with the stated authority, through the same-origin `/api`
with the CSRF header of ADR-005 (`backend/src/auth/bff-http-policy.helper.ts:49`).

| Need | Switch | Exact route or command | Caveat |
|---|---|---|---|
| Stop one whole school or tenant, keep its data | Tenant restriction | `POST /api/v1/platform/tenants/:tenantId/restrictions` with `kind` (`restrict` or `suspend`), `effective_at`, `reason`, `intent_id` (`backend/src/tenancy-lifecycle/tenant-restriction.controller.ts:55`, DTO `dto/tenant-restriction.dto.ts:4-30`). Authority: role `PLATFORM_ADMIN` (`:48`) plus the `tenant.restrict` capability (`:75`), with a step-up (the 403 `LIFECYCLE.STEP_UP.REQUIRED` is declared at `:40-42`). Lift: `POST .../:restrictionId/lift` (`:79`, capability `tenant.restrict.lift`, `:100`) | It bumps the tenant authority generation in the same transaction (`backend/src/tenancy-lifecycle/tenant-restriction.helper.ts:106`, tenant-wide reasons at `authority-generation.helper.ts:36`). Whether every protected route re-reads the generation is UNVERIFIED: an effect already authorized can still land (SEC-038, external ledger, settlement commits after a revocation) |
| Remove one person's authority | Principal authority generation | There is no endpoint named for it. The generation is bumped as a side effect of the revocation itself: delete or change a role context `DELETE /api/v1/auth/roles/contexts/:id` and `PATCH` the same path (`backend/src/auth/roles-contexts.controller.ts:96,119`, bumps at `backend/src/auth/role-context-delete.helper.ts:47` and `role-context-update.helper.ts:68`); role transfer, staff transfer, guardian change, erasure and entitlement suspension bump too (`backend/src/tenancy-lifecycle/authority-generation-bump.helper.ts:54,78,103`) | Role grant revocation `POST /api/v1/access/role-grants/:id/revocations` (`backend/src/auth/role-grants/role-grants.controller.ts:91`, needs a recent re-authentication) and capability grant revocation `POST /api/v1/access/grants/:id/revocations` (`backend/src/auth/principal-capabilities.controller.ts:91`) exist. I found no generation bump in their revoke helpers, so whether they invalidate in-flight authority at once is UNVERIFIED |
| End one person's sessions | Session revocation | `POST /api/v1/security/sessions/:userId/revoke-all` (`backend/src/security/principal-session-revoke.controller.ts:54`); operator form `POST /api/v1/security/sessions/:userId/sign-out-all` (`backend/src/security/security-write.controller.ts:99`); the person's own `POST /api/v1/security/sessions/me/terminate-all` (`backend/src/security/security.controller.ts:123`) | A token the provider already issued may keep working up to an hour after provider-side logout, and a rotated-out refresh token minted sessions 12 s and 65 s after rotation on staging (SEC-059, SEC-061, external ledger, open). So revoke the sessions and also the grants above, and do not assume the first call ended access |
| End every session of everyone | BFF session keys | Rotate the BFF session key set so old sessions cannot be read: `KEY_ROTATION.md` section 4, step 6 | Expected from the key list shape (`backend/src/auth/bff-config.helper.ts:107-126`), not proved by a test I ran. Deployment takes minutes |
| Stop all business operations | Emergency disable (global) | `POST /api/v1/release-control/emergency-disable`, body `{ intent_id, reason }` (`backend/src/release-control/release-control.controller.ts:98`, DTO `dto/release-control.dto.ts:69-78`), role `PLATFORM_ADMIN`. It takes effect on this instance at once and durably for other instances (`release-control.service.ts:127-150`; guard `backend/src/common/guards/release-operation.guard.ts:77-85`) | It is global, not per operation, and one-way: only a committed activation of a signed manifest clears it (`release-control-transition.helper.ts:129`, `release-control.helper.ts:238`), and the signing keys do not exist yet (`OWNER-RELEASE-001`). Use it only if stopping everything is the intent |
| Disable one operation | Release-profile disable of a single operation | `NOT YET POSSIBLE` at runtime. The enabled operation set is a code constant (for example `backend/src/backup/backup-profile.guard.ts:24`) and the admission is the signed profile; a single operation is removed by a code change and a deploy, or by the signed emergency path that has no signer yet (`docs/incident-response.md:242-277`; `release-admission.guard.ts:109`) | |
| Turn off one provider integration | Unset its key and redeploy | `ANTHROPIC_API_KEY` (`backend/src/ai/ai-client.ts:22-28`), `EMAIL_TRANSPORT`, `RESEND_API_KEY`, `SYSTEM_EMAIL_ENABLED` (`MAIL_PROVIDER_OUTAGE.md`), `SENTRY_DSN` | A hosted environment change needs a redeploy: minutes |
| Rotate a provider key | See `KEY_ROTATION.md` | Service role, mail, SMS, `CRON_SECRET`, BFF keys: `KEY_ROTATION.md` sections 3 and 4. `ENCRYPTION_KEY`: `NOT YET POSSIBLE` (no re-encryption tool) | Rotate only after evidence is kept (section 3) |
| Block an address or an abusive client | Firewall or WAF | `NOT YET POSSIBLE` from the repository. The threat model lists a WAF as roadmap. The host's own firewall is a dashboard action | |
| Stop one scheduled job | Remove it from the schedule | Edit `backend/vercel.json` and deploy, or `crontab -e` on self-host. No runtime switch | |
| Disable one account at once | Account status | A route for it was not located for this draft | `NOT YET POSSIBLE` until located: use role-context deletion plus session revocation above |

Before you restrict a tenant, check what it stops. In the first profile that is the school's
staff using the portal (`FIRST_SCHOOL_PORTAL_V1.md`). The honest message to the school is
"Service paused for this school" (`docs/incident-response.md` section 8.1).

## 3. Evidence preservation

Do this before any restore, key rotation that changes behaviour, or redeploy that replaces
instances. Save to a private directory outside the repository, mode 700. After saving each file,
record its SHA-256 in the log (`shasum -a 256 <file>`, a standard command).

1. The incident log itself, with T0.
2. Hosted logs for the window: Vercel runtime logs for the backend project, and Supabase Auth and
   database logs. Export from the dashboard or the host's own command line (not a repository
   command). Retention at the chosen host is not established (`PERSONAL_DATA_BREACH.md`, open fact
   7), so export first. Self-host: `docker compose logs --no-log-prefix backend` from
   `deploy/selfhost/`.
3. The three log lines of section 1 (`authz_denied`, `release.operation.denied`,
   `audit.integrity.break`) and `login budget denied` for the window.
4. Audit trail for the affected tenant, through the product: `GET /api/v1/audit/search` and a
   snapshot `POST /api/v1/audit/search/snapshots`
   (`backend/src/audit/audit-search-snapshot.controller.ts:54,84`). Know the limit: a school
   administrator can read the whole tenant's audit log, and its rows carry no school
   (SEC-052, external ledger, open), so this export may include other schools' actors. Handle it
   as restricted.
5. The audit chain verdict: `POST /api/v1/audit-logs/verify` (`backend/src/audit/audit-verify.controller.ts:46,56`,
   an administrator role; its request body was not read for this draft). Record the answer before
   and after any restore.
6. Read-only extracts of these tables, taken with a database role that cannot write
   (`NOT YET POSSIBLE` as a repository command; the role is a provider setting): `audit_logs`
   (`schema.prisma:1129`), `security_audit_events` (`:8519`), `login_attempts` (`:8501`),
   `authority_generations` (`:14651`), `release_control_state` (`:22100`), `release_receipts`
   (`:19513`), `release_admission_receipts` (`:22072`), `job_queue` (`:8842`),
   `encryption_key_versions` (`:26813`). Use `pg_dump --data-only --table=<name>` against a read
   replica or a restored copy, never the live write path, and never `--clean`.
7. Backups before they are pruned: copy the newest archive and its sidecars. Hosted: the workflow
   artifact lives 7 days (`.github/workflows/backup-database.yml:127`). Self-host: the nightly job
   keeps 7 and deletes older ones (`deploy/selfhost/backup/nightly-backup.sh:20,57`).
8. What was deployed: the release SHA, the deployment id, and on self-host the manifest digest
   `RELEASE_ARTIFACT_MANIFEST_DIGEST` (`deploy/selfhost/docker-compose.yml:323`).
9. Provider-side account activity: Supabase organisation audit log, Vercel team audit log, GitHub
   audit log, registrar log. Dashboard only.
10. A copy of the affected user's role and grant rows by id, not their personal data.

Do not run `docker compose down -v`, drop a table, truncate, run a migration, or delete a
deployment while evidence is incomplete.

## 4. Eradication and recovery

1. Close the way in. Revoke sessions and grants (section 2), rotate the exposed secrets
   (`KEY_ROTATION.md`), remove a leaked secret from git history (`docs/security/SECRET_HISTORY_PURGE.md`).
2. Fix the cause on a branch from `main`, and return it by pull request. Production fixes follow
   the hotfix route in `CLAUDE.md` (`hotfix/*` from `main`, then reconcile to `dev`). Add a test that
   performs the attack before the fix, as the security lab ledger requires.
3. If data was lost or altered, restore: `docs/ops/RUNBOOKS/BACKUP_RESTORE.md`. Read its section 5
   about revocations made after the recovery point.
4. Lift restrictions with `POST .../:restrictionId/lift` only when the cause is closed and the
   evidence is saved.
5. Re-admitting operations after an emergency disable needs a signed successor manifest with a
   higher sequence that enables nothing new (`docs/incident-response.md:279`): `NOT YET POSSIBLE`
   until the signing keys and the ceremony exist (SPOF-07).
6. Re-verify: `BACKUP_RESTORE.md` section 5, the audit chain verdict, one sign-in, and the
   round-1 attack that matches the cause (the security lab's retest one-liner, external).

## 5. Communication

To the school (the data controller), which is an internal rule that needs no counsel
(`PERSONAL_DATA_BREACH.md` section 6, last paragraph): tell the school within the working clock
of `PERSONAL_DATA_BREACH.md` section 1, because it cannot meet its own duties without it. Say, in
plain words: what happened and when it started; whether it is still happening; which kinds of data
and how many people; what you did; what the school should do now (for example reset passwords of
named staff). Do not guess; say "not yet known" for what is not known. Send from the owner's
role mailbox once it exists (`LAUNCH_PACKET.md` row 9). A status page is mentioned in
`docs/incident-response.md` (lines 126 and 137), but no status page tooling was found in the
repository: `NOT YET POSSIBLE` to publish one from here.

Contacts: `docs/incident-response.md:294-303` holds placeholders only. Fill them before you need
them.

Legal duties. Everything below is `OWNER + COUNSEL` and is deliberately blank.

- Which regulator, in which country, is notified: OWNER + COUNSEL.
- The legal deadline and when its clock starts: OWNER + COUNSEL. (72 hours is the internal working
  clock, not a legal deadline: `PERSONAL_DATA_BREACH.md`, introduction.)
- The content of a regulator notice and of a notice to the people affected: OWNER + COUNSEL.
- Whether the school or BrightPath notifies, and the contract term that fixes the time BrightPath
  has to tell the school: OWNER + COUNSEL (`docs/legal/DATA_PROCESSING_ADDENDUM.md`, clause not
  established by this draft).
- Fill the decision table in `PERSONAL_DATA_BREACH.md` section 6 whether or not anyone is notified.

## 6. Post-incident checklist

- [ ] T0, detection time, containment time and recovery time written in UTC.
- [ ] Evidence directory complete and hashed; its path filed in the launch packet.
- [ ] Root cause stated, with the clause it violates in
      `docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md` (or marked NEW-CLAUSE).
- [ ] A regression test that performs the attack, merged with the fix.
- [ ] Every secret that may have been exposed was rotated, and the old ones refused (verified at
      the provider).
- [ ] Restrictions lifted, sessions and grants re-issued only to people who need them.
- [ ] School told; legal decision table filled (OWNER + COUNSEL).
- [ ] Each `NOT YET POSSIBLE` met during the incident filed as a work item with an owner.
- [ ] The signals that should have caught it were checked: did anything reach a person? If not,
      add it to `SPOF-11`.
- [ ] Post-incident review held within a week (`docs/incident-response.md` section 7, line 180).

## 7. Open facts and what was not verified

1. Route to disable one account directly: not located.
2. Whether grant revocation routes bump the principal generation: not found in their helpers.
3. Whether the audit-integrity job and the scheduled routes are admitted in production
   (`CRON_FAILURE.md` section 2).
4. The request body of the audit verification route.
5. Behaviour of the BFF key removal as a mass logout: expected, not proved.
6. Log retention at the production host.
