# Runbook: backend 5xx, failed deployment, rollback

| | |
| --- | --- |
| Severity | SEV1 when a critical journey fails for everyone; SEV2 for one route or some requests |
| Journeys | any of J1 to J5 |
| Alerts | A01, A02, A06, A07, A08, A16 |
| Governing text | ADR-002 (Vercel hosting, `HOST-AC-005`: rollback evidence includes crons, migrations, clients), LB-10 D10-6 (rollback floor), `INV-CONTRACT-008` |
| Last proven | not yet; tabletop in `../INCIDENT_TABLETOP.md` |

## Confirm and classify

1. The three checks of `README.md`. Record the backend `version` (commit SHA).
2. Vercel **Logs**, environment `production`, filter by status `5xx` (or level
   Error) and by deployment. Note the first failing time and whether it
   follows a deployment (the deployment list shows the time of each).
3. Sentry: issues first seen in `production`, grouped by release or commit.
4. Match the **error text** (logs, Sentry) to a row; the first match wins.

| Text or pattern | Meaning | Go to |
| --- | --- | --- |
| Starts within about 10 minutes after a production deployment, on routes that worked before | regression | **Roll back** below, diagnose afterwards |
| `PrismaClientInitializationError`, `P1001`, `P1002`, `P2024`, "too many connections", `(ENOTFOUND) tenant/user ... not found` | database or pooler | `DATABASE_DOWN.md` |
| The function does not start and the log shows a configuration validation error naming `DATABASE_URL`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_JWT_SECRET`, `ENCRYPTION_KEY` or `FRONTEND_URL` as required (a Joi schema in `app.module.ts`) | one of the six boot-required names is missing or empty in the production environment | set it and **redeploy** (an old deployment keeps its values); never print the value |
| `Invalid BFF web session configuration: <NAME>` on every request after a deploy | an enabled BFF runtime refused to start because of the named variable | fix that variable or unset `BFF_WEB_SESSION_ENABLED`; redeploy (`LOGIN_OUTAGE.md`) |
| 503 with `"code":"RELEASE_AUTHORITY_UNAVAILABLE"` | release envelope | `RELEASE_ENVELOPE_503.md` |
| A **named** 503 that mentions a pending migration (`requireAppliedSchema`, `INV-CONTRACT-008`) | the deployed code needs a schema object that is not applied | this is a cutover-order failure: stop, do not add a fallback. Apply the owner migration path or roll the code back (`FIRST_SCHOOL_CUTOVER.md` section 5) |
| `FUNCTION_INVOCATION_TIMEOUT` or durations near 300 s | `maxDuration` reached (`backend/vercel.json`); a report, import or lock wait | find the route in the log; check database locks and the drain cron |
| Out-of-memory, `FUNCTION_INVOCATION_FAILED` with memory near 1024 MB | memory limit | route in the log; roll back if new |
| Many 5xx on routes that call the email or other provider, database fine | provider outage | provider status page; queue absorbs email (A10) |
| 401, 402, 403, 404, 409, 422 | business or authorization responses, not faults | support, not this runbook |

## Roll back

Rollback is the fastest mitigation for a regression and the most dangerous
shortcut, because of five properties **[M, Vercel Instant Rollback and Cron
Jobs documentation, `last_updated` 2026-07 and 2026-08; ADR-002; LB-10 D10-6]**:

1. **Only a deployment at or above the rollback floor is a valid target.**
   `ReleaseAdmissionGuard` is absent from `origin/main` and `origin/dev` today, so
   every production backend built so far serves the **whole unreviewed API**.
   The floor is the first production deployment built from a commit that
   contains the guard; its id and commit are recorded in the release receipt
   (`FIRST_SCHOOL_CUTOVER.md` section 4). Pro teams can roll back to any
   deployment ever aliased to production, so the earlier ones must have been
   deleted or blocked. If the receipt has no floor, **do not roll back**: suspend or
   fix forward.
2. **Environment variables are not rolled back.** A rolled-back deployment keeps
   the values it was built with. After any change to `DATABASE_URL`, `DIRECT_URL`,
   `CRON_SECRET`, `SUPABASE_*`, `BFF_SESSION_KEYS`, `BFF_SESSION_ACTIVE_KEY_ID`
   or `BFF_PORTAL_ORIGIN`, a target built before the change runs on the old
   values. Key rotation is the sharp case: a target built before a rotation cannot
   read sessions written with the new key (it fails closed, users sign in again).
   Rule: **do not retire an old BFF key until no rollback-eligible deployment
   depends on it.**
3. **Cron definitions revert with the deployment** (Vercel's documentation); ADR-002
   records the opposite. Both agree on the action: after any rollback, list the
   cron jobs and compare with `CRON_FAILURE.md`.
4. **Auto-assignment of production domains stops.** After a rollback new merges to
   `main` no longer go live until the rollback is undone by promoting a
   deployment (dashboard "Undo Rollback" or `vercel promote <deployment>`). A
   forgotten undo means the fix you merge is not live.
5. **A rollback may only shut down.** Under ADR-007 a manifest is bound to an
   exact commit and catalogue digest (LB-10 D10-3). Rolling back to an earlier
   commit serves traffic only if that commit still has an enabled manifest; if
   not, the guard answers 503 and the rollback has contained the system rather
   than restored it. Decide before acting which of the two you want (containment
   or recovery). The portal and backend are separate projects: roll back the
   **pair** recorded in the receipt, or neither.

Procedure: dashboard, the backend project, **Instant Rollback**, choose the
recorded target, confirm the domain list, confirm. Then:

```text
[ ] note the time, the old and the new deployment id in the incident note
[ ] cron list compared with CRON_FAILURE.md (and corrected by redeploy if not)
[ ] /api/v1/health/detailed version == the target's commit
[ ] canary green three times (A05); two staff sign in
[ ] "Undo Rollback" scheduled for when the fix is ready (so merges can ship again)
```

## Other mitigations

- **Database trouble**: `DATABASE_DOWN.md`.
- **A single route misbehaves**: suspend that operation's profile entry (when the
  operator tooling exists) rather than the whole system; tell the school which
  journey is on paper.
- **Queue backlog from a provider outage**: let it drain; the external-delivery
  jobs refuse automatic retry after an uncertain outcome and need manual
  reconciliation (`CRON_FAILURE.md`).
- **Provider outage (Supabase Auth, email)**: wait; set the next-update time.

## Verify recovery

The release smoke of `FIRST_SCHOOL_CUTOVER.md` section 7: liveness, readiness
(`version` equals the receipt), the canary, one read per journey with a staff
account, no new 5xx for 30 minutes in Sentry and the Vercel log, the cron list.

## Evidence to keep

Deployment ids and times before and after; the first failing request id and its
Sentry issue; the log share links (they expire in a day); the rollback target and
the floor it was checked against; which environment variables changed since the
target was built (answer from the Vercel audit log).

## After

Review within 48 hours. If the regression passed staging, add the missing check
to the release smoke; if the rollback target was not valid, fix the receipt
process, not just the incident.
