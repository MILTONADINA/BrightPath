# Runbook: cron and queue failure

| | |
| --- | --- |
| Severity | SEV2 normally (mail and reports late); SEV1 only if staff cannot receive an invitation or recovery message they need to sign in and have no other route |
| Alerts | A09 (cron freshness, needs gap G3), A10 (queue backlog) |
| Governing text | ADR-002 (cron limits, `HOST-AC-005`), `backend/vercel.json`, `CronSecretGuard`, `JobDrainService`, Vercel "Managing Cron Jobs" |
| Last proven | not yet; tabletop in `../INCIDENT_TABLETOP.md` |

## What runs

Vercel calls each path with `GET` and `Authorization: Bearer <CRON_SECRET>` on the
**production deployment only** (UTC). Without `CRON_SECRET` set, every one of
them answers 401 and does nothing (fail closed). **Vercel does not retry a
failed invocation; delivery is best effort and an invocation can occasionally be
missed or duplicated**, so each task must catch up on the next run
(`backend/src/queues/job-queue.controller.ts`, `FOR UPDATE SKIP LOCKED`).

| Path under `/api/v1/internal` | Schedule | Does | If it stops |
| --- | --- | --- | --- |
| `jobs/drain` | every minute | drains `job_queue` (email, sms, report, import), provisioning reconciliation and cleanup, bulk imports; budget 50 s, batch 50 | invitations, recovery mails and reports are not sent; the queue grows; orphaned work is not reclaimed |
| `cron/payment-cleanup` | every 5 minutes | expires stale payment attempts | none for V1 (no provider payments) |
| `cron/subscription-lifecycle` | hourly | subscription and dunning lifecycle | late renewals and past-due handling; the first school is on a written agreement |
| `cron/event-feed-retention` | hourly at :15 | deletes expired event-feed rows | table growth only |
| `cron/file-purge` | daily 03:30 | destroys bytes of soft-deleted files after retention | storage growth only |
| `cron/file-scan` (branch `origin/feature/d3-file-lifecycle`) | every 15 minutes | inspects quarantined uploads | uploads stay quarantined (none in V1 if files are off) |

Under the release envelope each cron is an operation of its own. **In a
contained release every one of them answers 503 and does nothing**; after
activation only admitted operations run, and the drain route admits its queue
children only when the profile allows them (LANE-RELEASE plan section 5, "effect
graph"). The first-school profile cannot send an invitation or recovery mail until
that is settled (census LB-17 and LB-09), so treat a silent drain in a contained
or newly activated release as **expected until proven otherwise**.

## Confirm

1. Vercel dashboard, the backend project, *Settings*, *Cron Jobs*: is the list
   what the table says, and not disabled? *View Logs* shows each invocation's
   status. CLI (beta): `vercel crons ls --format json`.
2. A status table:

   | Status | Meaning |
   | --- | --- |
   | 401 | `CRON_SECRET` unset or different from the project's value |
   | 503 with `RELEASE_AUTHORITY_UNAVAILABLE` | the envelope does not admit this operation (`RELEASE_ENVELOPE_503.md`) |
   | 404 | the path does not exist in the running deployment (a rollback to older code, a typo, a renamed route) |
   | 500 or timeout near 300 s | the task ran and failed or ran too long; read the log line and Sentry |
   | no invocation at all | cron disabled, a plan without per-minute crons, a skipped delivery, or no production deployment |

3. Queue state, read-only, in the SQL editor (the admin `GET /api/v1/queues/status`
   shows only `pending`, `processing` and `failed`, and **not** `dispatching`):

   ```sql
   SELECT queue, status, count(*), min(updated_at) AS oldest_update
   FROM public.job_queue GROUP BY 1, 2 ORDER BY 1, 2;

   SELECT now() - min(run_after) AS oldest_due_pending_age
   FROM public.job_queue WHERE status = 'pending' AND run_after <= now();
   ```

   Read `failed` rows' `last_error` with care: the status endpoint redacts them,
   raw rows may not be safe to paste anywhere.

## Fix

| Cause | Fix |
| --- | --- |
| `CRON_SECRET` missing or changed | Set it in the Vercel **production** environment and **redeploy**: a running or rolled-back deployment keeps the value it was built with |
| Cron disabled | Re-enable in *Settings*, *Cron Jobs* |
| Wrong list after a rollback | Vercel says cron jobs revert to the rolled-back deployment's definitions; ADR-002 says they are not updated. Compare the list with the table above either way and fix by redeploying forward |
| Contained or unadmitted | Not a fault; see the envelope runbook and the LB-17 dependency |
| Timeouts | Lower `JOB_DRAIN_BATCH` or `JOB_DRAIN_BUDGET_MS`; find the slow job in the log; the reaper reclaims jobs left `processing` for more than 15 minutes |
| Database trouble | `DATABASE_DOWN.md`; crons resume by themselves |

**Run one now** (a cron body is just a route; the secret comes from the password
manager and never from shell history):

```bash
read -rs CRON_SECRET && export CRON_SECRET
curl -sS -H "Authorization: Bearer $CRON_SECRET" "https://<backend origin>/api/v1/internal/jobs/drain"
# or, from a checkout linked to the project (beta; runs the deployed production cron):
vercel crons run /api/v1/internal/jobs/drain
```

The drain answers `{processed, failed, remaining, bulkImports}`. **Pause the
whole schedule** with *Disable Cron Jobs* during a restore or a migration; write
the re-enable on the incident note.

## Email and SMS are at most once

Before sending, the drain marks an email or SMS job `dispatching`. If the worker
dies after that, the row stays `dispatching` (the reaper does not touch it) and
is never resent automatically; an uncertain outcome becomes `failed` with
"External delivery outcome is uncertain; reconcile manually", and Sentry gets a
permanent-failure report. To reconcile: ask the provider's dashboard whether the
message went out (by the provider message id or the recipient and time); if it
did, mark the row done; if not, set `status = 'pending'` for that one row. Never
requeue in bulk: a repeated invitation or recovery mail is a support problem and
a repeated paid SMS costs money.

## Verify

The drain answers 200 with `remaining` falling; the cron list is correct; the
heartbeat (gap G3) is pinged; `pending` has no row older than 5 minutes; a test
invitation to the operator's own address arrives once.

## Evidence to keep

The cron list before and after, the status of the last ten invocations, the
queue counts, the reconciled rows (ids only), the `CRON_SECRET` change time (the
Vercel audit log, no value).
