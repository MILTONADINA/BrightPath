# Runbook: database down

> Replaces the earlier two-page version. The database in this system is one
> Supabase Postgres project, reached by the backend as `service_role` through the
> Supabase pooler (the mode and host are whatever `DATABASE_URL` and
> `DIRECT_URL` hold in the Vercel production environment; check them rather than
> assuming) and used by the BFF session store and Supabase Auth. The nightly
> backup uses the Session pooler. There is no second copy that takes over.

| | |
| --- | --- |
| Severity | SEV1 in school hours: every journey depends on it |
| Alerts | A03 (`checks.database` is `down`), A01 if the function itself is failing, A11 for the backup side |
| Governing text | `../BACKUP_AND_RESTORE.md`, `OPS-BACKUP-001`, `docs/OWNER_ACTIONS.md` section 4 (provider quarantine), ADR-006 |
| Last proven | not yet; tabletop in `../INCIDENT_TABLETOP.md` |

**What is known [M, 2026-10-07].** Since 2026-09-12 the pooler has answered
`(ENOTFOUND) tenant/user postgres.<project-ref> not found` to every connection of
the nightly backup job, which uses its own `DATABASE_URL` secret (created
2026-06-10, never edited). **What is not known [P].** Whether production's
backend is in the same state: its runtime may hold a different connection
string, and the production health endpoint was deliberately not probed. Settle
it with the two read-only checks in `../FIRST_SCHOOL_CUTOVER.md` 4.2
(`GET /api/v1/health/detailed`, and the Vercel runtime log for the error text
below); until then treat this runbook as possibly live.

## Confirm

```bash
P=https://<portal origin>
curl -sS "$P/api/v1/health/detailed"       # checks.database: "up" or "down"; status; version
curl -sS -o /dev/null -w '%{http_code}\n' "$P/api/v1/health"   # 200 even when the database is down
```

`/health` never touches the database, so a healthy liveness with a `down`
database is the signature of this runbook. Then read the **error text** in the
Vercel runtime log or Sentry (copy request ids into the incident note at once;
the log lasts a day):

| Error text | Meaning | Action |
| --- | --- | --- |
| `(ENOTFOUND) tenant/user ... not found` | the pooler does not know the project: **paused or removed**, or the pooler host in the connection string is stale | **Read the project status in the Supabase dashboard** (section "Paused or missing") |
| `password authentication failed` | the database password was reset or the secret was edited | Put the current strings from the Connect dialog (same pooler modes as before) into `DATABASE_URL` and `DIRECT_URL` in Vercel and the Session-pooler string into the backup secret; redeploy. A rollback target keeps its old values (`BACKEND_5XX.md`) |
| `P1001` (cannot reach), `P1002` (timeout), connection resets | Supabase incident, region problem, or network | Supabase status page; if red, wait and communicate; if green, check compute usage and whether a maintenance restore is running |
| `P2024` or "too many connections" | pool exhausted by load or leaked connections | Redeploy to recycle instances; reduce concurrency (stop heavy imports, disable the drain cron briefly); consider the next compute size (owner purchase) |
| `read-only transaction`, failover, "the database system is starting up" | restore or failover in progress | wait; do not retry-storm |
| Data wrong, rows missing, destructive migration suspected | data incident, not availability | stop writes (suspend profile), preserve, restore decision below |

## Paused or missing

1. Dashboard, project list: status *Active*, *Paused*, *Restoring/Unhealthy* or
   not listed. For *Paused* read the banner for the **restore deadline**; do not
   assume it (Supabase's pages give 90 days and one year).
2. **Paused:** resume only together with the provider quarantine of
   `docs/OWNER_ACTIONS.md` section 4 (Data API off, Realtime off, signups and
   anonymous sign-in off, buckets private): per that document the April blanket
   PostgREST grants are live until the migration queue is applied, so a resumed
   project is reachable by a public key until the quarantine is in place. Then
   follow `OPS-BACKUP-001`. A free project pauses again after about a week without
   activity; a paid project cannot be paused.
3. **Not listed:** the project is gone. The encrypted dump is the only copy
   (`BACKUP_AND_RESTORE.md` sections 2.3 and 3). Go to "Restore".

## Restore decision (at 60 minutes unresolved, or at once for data loss)

| Situation | Choice |
| --- | --- |
| Project exists, data intact, only connectivity is broken | no restore: fix connectivity |
| Project exists, data damaged since a known time | a Supabase backup or point-in-time restore of the project (needs the plan; the project is **inaccessible while it restores**, downtime scales with size), or restore the newest verified dump into a **new** project |
| Project gone | restore the newest verified dump into a new project created under quarantine, then the migration queue (`FIRST_SCHOOL_CUTOVER.md` section 6) |

Rules: never restore over a live project; restore into a fresh target first and
look at it; run `scripts/ops/restore-rehearsal.mjs` on the artifact beforehand
if you have time (a receipt tells you how long it takes and what errors to
expect). Expected recovery point is the dump instant (24 hours at best while the
heartbeat was green), and everything the school committed after it is rebuilt
from the paper fallback.

After a restore: `BACKUP_AND_RESTORE.md` section 6.5 (revoke all BFF sessions,
re-apply the quarantine, re-point and redeploy, reconcile the queue and the
crons, smoke).

## Tell the school

SEV1 message within 30 minutes: sign-in and records are unavailable, use the
paper registers and receipt books, expected next update in 30 minutes. Do not
state a cause until it is known. Record on paper what was done during the outage
so it can be entered afterwards.

## Verify recovery

`checks.database` is `up` twice in a row; the canary is green three times; two
staff accounts read a list; the queue drains; for a restore, the verification
rows of the rehearsal receipt are matched against the live database.

## Evidence to keep

The first error line (redacted), the dashboard status screenshot including the
banner, the times of every step, the restore receipt, the drill-record table of
`BACKUP_AND_RESTORE.md` 7.3, the school's list of paper-entered records.

## After

Within 48 hours: why the signal was or was not early, whether the heartbeat for
the backup was green, whether the restore decision was made on time. If the
cause was a paused project: upgrade or keep-alive is a decision for
`OPS-BACKUP-001`, not a runbook step.
