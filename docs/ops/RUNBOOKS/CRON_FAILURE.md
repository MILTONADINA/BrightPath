# Runbook: scheduled job (cron) failure

Status: DRAFT. Not rehearsed. Production concern #157. Related single points: SPOF-02, SPOF-11
in `docs/ops/SPOF_REGISTER.md`.

## 1. The jobs

Ten scheduled jobs are declared for the hosted backend (`backend/vercel.json:11-52`). The same
ten are registered for the host-cron command line in `backend/src/cli/cron-jobs.ts`, and the spec
`backend/src/cli/cron-jobs.spec.ts` fails if that registry and `vercel.json` drift apart.

| Job (CLI name) | HTTP path under `/api/v1/internal/` | Schedule |
|---|---|---|
| `drain` | `jobs/drain` | every minute |
| `payment-cleanup` | `cron/payment-cleanup` | every 5 minutes |
| `subscription-lifecycle` | `cron/subscription-lifecycle` | hourly |
| `event-feed-retention` | `cron/event-feed-retention` | hourly, minute 15 |
| `comm-outbox` | `cron/comm-outbox` | every minute |
| `principal-exit-fence` | `cron/principal-exit-fence` | every 5 minutes |
| `cohort-export-generate` | `cron/cohort-export-generate` | every minute |
| `audit-integrity` | `cron/audit-integrity` | every 15 minutes |
| `comm-evidence-expiry` | `cron/comm-evidence-expiry` | hourly, minute 20 |
| `tertiary-notice-dispatch` | `cron/tertiary-notice-dispatch` | every 5 minutes |

Which of these the first release is allowed to run is a separate question (section 2).

## 2. What is admitted in a production runtime

Do not read a silent job as a broken job until you know whether it is allowed to run.

- `drain` is the only cron operation the restricted profile admits
  (`backend/src/common/guards/cron-operation-admission.guard.ts:37-39`,
  `RESTRICTED_PROFILE_CRON_OPERATIONS`). Routes that use that guard and name another operation
  answer 404 `RELEASE.OPERATION.DISABLED` by design (`payment-cleanup`, `subscription-lifecycle`,
  `event-feed-retention`, and the maintenance routes under `internal/jobs`).
- `audit-integrity`, `comm-outbox`, `principal-exit-fence` and the rest carry only the cron
  secret guard on their controller (for audit-integrity:
  `backend/src/audit/audit-integrity-cron.controller.ts:34`). The global release admission
  guard still applies to them in a restricted runtime, and only `/health` is marked as a probe
  (`backend/src/common/health.controller.ts:41,51`). Whether these routes are admitted in
  production is UNVERIFIED. If `audit-integrity` is not admitted, the tamper-detection page in
  `SECURITY_INCIDENT_RESPONSE.md` never fires and nobody is told.
- Candidate defect SEC-055 (external security lab ledger, status CANDIDATE at `36043c8b9b`):
  on staging, the scheduled-job routes refuse any bearer that is not a login token before the
  cron secret is checked, so the real secret would be refused and no job would run over HTTP.
  The cause was seen live and the effect was inferred without the real secret. Treat every
  scheduled job on the hosted path as unproven until a run with the real secret returns 200.
- The command-line runner refuses every job in a restricted runtime with exit 1
  (`backend/src/cli/run-cron.ts:41-52`), so on the self-host path the host cron does nothing
  until a release profile is approved. `NOT YET POSSIBLE` to run jobs from the command line in a
  production runtime today.
- Registry drift on self-host: `deploy/selfhost/crontab.example` names six jobs (`drain`,
  `payment-cleanup`, `subscription-lifecycle`, `file-purge`, `event-feed-retention`,
  `principal-exit-fence`). `file-purge` was removed from the registry
  (`backend/src/cli/cron-jobs.ts:73`), so that line exits 2 with the usage message
  (`run-cron.ts:35-39`). Five registered jobs, including `audit-integrity` and `comm-outbox`,
  are absent from the example. No spec checks the crontab against the registry.

## 3. Trigger and detection

Trigger: a job did not run, returned a non-2xx status, or its effect is missing (no new outbox
progress, no new audit checkpoint, a school reports a stale state).

What reports a failure today:

| Failure | Signal | Reaches a person? |
|---|---|---|
| A job permanently fails after its retries | An ERROR log line and a Sentry event with queue, name and payload id (`backend/src/queues/job-failure-reporter.ts:1-40`); Sentry only when `SENTRY_DSN` is set (`backend/src/common/monitoring/sentry.service.ts:75-77`) | No, unless the operator watches Sentry |
| A job exhausted its retry budget | The dead-letter state `dead_lettered_at` with a closed reason (`backend/src/queues/job-dead-letter.helper.ts`), listed by `GET /queues/status` for `ADMIN`, `OWNER` and `PLATFORM_ADMIN` (`backend/src/queues/queue-status.controller.ts:27-49`) | No |
| The audit chain is broken | Log `audit.integrity.break` with `alert: PAGE` (`backend/src/audit/audit-integrity-alert.service.ts:38-40`), only when that job runs | No |
| The command-line job fails | Exit 1 and a line `cron job <name> failed: <message>` on standard error (`run-cron.ts:59-62`) | No: host cron mails the local user or logs to `/var/log/brightpath` per `crontab.example` |
| A job never fires | Nothing. There is no heartbeat or missed-run alert | `NOT YET POSSIBLE` to detect |

## 4. Diagnose

1. Vercel: Settings, Cron Jobs, and the function logs of the route, by the path in section 1.
   Compare against the deployed `vercel.json`: a Vercel rollback does not update crons
   (`docs/product/owner-decisions/OWNER-OPS-001.md` "Facts", ADR-002), so an older deployment can
   carry an older schedule.
2. Confirm the secret is set: the guard refuses with 401 and logs `CRON_SECRET is not configured`
   when it is missing (`backend/src/common/guards/cron-secret.guard.ts:42-43`) and
   `Rejected unauthorized cron request` for a wrong or missing bearer (`:51`).
3. A 404 `RELEASE.OPERATION.DISABLED` is not a failure (section 2).
4. A 503 `RELEASE.AUTHORITY.UNAVAILABLE` means the release admission refused it
   (`backend/src/common/guards/release-admission.guard.ts:127`).
5. Self-host: read `/var/log/brightpath/<job>.log` (`crontab.example` redirects each job there),
   then run `node dist/cli/run-cron.js` with no argument: it prints the known job names and exits 2.

## 5. Recover

Run the job once by hand, then let the schedule resume.

- Hosted: send the request the platform sends, with the secret in the environment by name only
  (never paste it into a shared log):
  `curl -sS -o /dev/null -w '%{http_code}\n' -H "Authorization: Bearer $CRON_SECRET" "https://<backend-host>/api/v1/internal/jobs/drain"`.
  The bearer scheme is the guard's contract (`cron-secret.guard.ts:46-49`). Vercel sending that
  header is platform behaviour, not repository code.
- Self-host (after a profile is approved): `node dist/cli/run-cron.js <job>` as the service user
  with its environment file (`deploy/selfhost/crontab.example:1-27`).
- `drain` is safe to run concurrently: claims use `FOR UPDATE SKIP LOCKED`
  (`backend/src/queues/job-queue.controller.ts:44`), and a run clears the backlog in a time budget
  (`JOB_DRAIN_BUDGET_MS`, default 50 s, `:45`).
- Dead letters are not retried by any tool I found. `NOT YET POSSIBLE`: a supported way to
  requeue a dead-lettered job. Do not edit `job_queue` rows by hand.
- A job that sends mail or calls a provider must not be re-run blindly: see
  `COMMUNICATION_OUTBOX.md` (an indeterminate effect is never resent).

## 6. Verification

- The HTTP status of the manual run is 200 and the response body reports work done
  (the drain returns its counts, `job-queue.controller.ts:58`).
- `GET /queues/status` shows no new dead letters and the oldest queued job is recent.
- For `audit-integrity`: the next run logs the non-break line in `audit-integrity-alert.service.ts`
  (the `else` branch after the break log). If the route is not admitted, `NOT YET POSSIBLE`.
- For the self-host crontab: `crontab -l` against `cron-jobs.ts` by eye. No automated comparison.

## 7. Rollback

Jobs are forward-only. A manual run has no undo. If a run made a wrong change, stop the schedule
(Vercel: remove the entry and redeploy; self-host: `crontab -e`), open
`SECURITY_INCIDENT_RESPONSE.md` if data was affected, and use `BACKUP_RESTORE.md` for data.

## 8. Fix list for the maintainers

1. Align `deploy/selfhost/crontab.example` with `CRON_JOBS` and add a spec that compares them.
2. Add a heartbeat so a job that never fires is detected.
3. Confirm with the real secret that each scheduled route answers 200 on the target host
   (SEC-055).
4. Decide whether `audit-integrity` must be admitted in the first release, because it is the only
   tamper signal.
