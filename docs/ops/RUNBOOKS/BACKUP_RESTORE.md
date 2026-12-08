# Runbook: restore the database from a backup

Status: DRAFT. Not rehearsed on a real archive. The only receipt in the repository is a
synthetic drill (`docs/ops/recovery-rehearsals/2026-11-28-local-synthetic-backup-restore.json`:
`realArtifact: false`, empty artifact digest, no production signal named). Production concern
#157. Single points involved: SPOF-01, SPOF-08, SPOF-10 in `docs/ops/SPOF_REGISTER.md`.

Three different backup mechanisms exist in the repository. They are not interchangeable and
the production host decides which one applies (`docs/product/owner-decisions/LB-28-HOSTING.md`,
status OPEN).

| Mechanism | Applies to | Made by | Restored by |
|---|---|---|---|
| A. Hosted dump workflow | Path (a): hosted Supabase project | `.github/workflows/backup-database.yml` | One command in a workflow comment (section 3). No script, no drill |
| B. Self-host scripts | Path (b): the self-hosted stack | `deploy/selfhost/backup/pg-dump-hourly.sh`, `nightly-backup.sh` | `deploy/selfhost/backup/restore.sh`, rehearsed by `restore-drill.sh` and `backup-drill.sh` |
| C. Tenant-facing `/backup/*` routes | Neither | `backend/src/backup/*` | Disabled: `ENABLED_BACKUP_OPERATIONS` is the empty set (`backend/src/backup/backup-profile.guard.ts:24`), so every `/backup/*` route answers 404 `RELEASE.OPERATION.DISABLED`. Do not plan around it |

Supabase's own daily backups (Pro plan) are a fourth source. They cannot be downloaded and
exclude stored files (`docs/ops/LAUNCH_PACKET.md` row 22). The restore is a dashboard action
and has no tooling in this repository: `NOT YET POSSIBLE` as a scripted or rehearsed step.

## 1. Trigger

Restore only for one of these. A restore overwrites the current database.

- The database is lost, corrupt or wrongly changed and cannot be repaired forward.
- A rehearsal (section 6).
- A breach recovery after the evidence is preserved (`SECURITY_INCIDENT_RESPONSE.md` section 4).

Stop and decide first. State in writing which recovery point you accept losing. The owner
packet proposes a 24-hour recovery point and a 4-hour recovery time for the first cohort
(`docs/ops/recovery-rehearsals/README.md`, "Evaluating a receipt": `OWNER-OPS-001-TARGETS`,
evidence-gated). The packet status is OPEN, so these are proposals, not commitments.

## 2. Before you touch anything

1. Write T0 in UTC and keep a log of every command and its exit code.
2. Preserve the damaged state if there is any chance it is evidence: copy the newest archive
   and its sidecars to a private directory first (`SECURITY_INCIDENT_RESPONSE.md` section 3).
3. Put the service into a state where nothing writes. On self-host the order is given in
   `deploy/selfhost/backup/restore.sh:7-9`: `docker compose stop backend caddy api-gw rest storage auth`.
   On the hosted path, the only switch that stops business writes without a deploy is the global
   emergency disable, `POST /release-control/emergency-disable`
   (`backend/src/release-control/release-control.controller.ts:98`, role `PLATFORM_ADMIN`).
   Read the warning in section 7 before using it: it has no tooled way back.
4. Locate the decryption key. Without it the archive is unreadable and nothing below can be done
   (SPOF-08). The key never goes in the log.

## 3. Path A: hosted dump (`.sql.gz.age`)

What the workflow does: daily at 02:00 UTC (`backup-database.yml:6`) on a GitHub-hosted runner
(`:17`), `pg_dump` in plain format with `--clean --if-exists --no-owner --no-privileges`, checks
that the file is a valid gzip, at least 102400 bytes (`:67`) and has at least 100 `CREATE TABLE`
statements, encrypts it to the age public key in the repository variable `BACKUP_AGE_RECIPIENT`,
and keeps the artifact for 7 days (`:127`).

Limits you must know before relying on it:

- It needs GitHub-hosted Actions minutes, which are exhausted today
  (`docs/ops/LOCAL_ACTIONS_RUNNER.md:5`). Whether it ran last night is unknown from the
  repository: check the Actions run list by hand. A run that did not happen sends no message.
- The artifact lives 7 days. Copy the one you want to restore to private storage first.
- It dumps what the connection string can read. Whether it includes every Supabase-managed
  schema, and whether a `--clean` restore into a project that already has managed objects works,
  is UNVERIFIED. Rehearse into a scratch project before trusting it.
- It does not contain stored files (uploads are disabled in the first profile, so there are
  none to lose on day one: `FIRST_SCHOOL_PORTAL_V1.md` list C).

Restore, as written in the workflow comment (`backup-database.yml:95`):

```
age -d -i <identity-file> <backup>.sql.gz.age | gunzip | psql "<target-connection-string>"
```

Run it against a new, empty target first. Exact flags beyond that comment, ordering around
the sign-in service schema, and re-creating roles are `NOT YET POSSIBLE` as a documented
procedure: no script and no rehearsal exist for this path.

Verification for this path: `NOT YET POSSIBLE` as a tool. The self-host manifest of row counts
does not exist in the hosted dump. Compare by hand: table count against the dump header,
`SELECT count(*)` on a short list of large tables against the source if the source is still
readable, then the application checks in section 5.

Rollback: restore into a new project, never over the damaged one, so the damaged state stays
available. Switching the application to the new project means changing its connection settings
and the sign-in service URL and keys: see `KEY_ROTATION.md` for what must change with them.

## 4. Path B: self-hosted archive (`brightpath-*.tar.enc`)

Commands, all from `deploy/selfhost/`:

1. Locate the archive. The nightly job keeps the newest 7 (`nightly-backup.sh:20`) and names
   them by UTC timestamp. Each has `.sha256` and `.hmac` sidecars (`nightly-backup.sh:57`).
2. Rehearse first on a throwaway container, never on the running stack:
   `BP_BACKUP_KEY_FILE=<key-file> ./backup/restore-drill.sh <archive>`
   (`restore-drill.sh:1-9`). It restores into a container with no network and removes it.
3. Stop writers (section 2, step 3).
4. Restore (`restore.sh:1-10`, DESTRUCTIVE, drops and recreates every object including the
   `auth` and `storage` schemas):
   `BP_BACKUP_KEY_FILE=<key-file> ./backup/restore.sh <archive> --force`
   It checks the archive authentication code and checksum before unpacking
   (`deploy/selfhost/lib-db.sh:154,218-226`), creates the roles the dump needs, restores with
   `pg_restore`, puts storage objects back (`restore.sh:44-50`), and compares row counts with
   the archive manifest (`restore.sh:53`, `lib-db.sh:231`). Exit 0 and the line `restore ok`
   mean the counts matched. Any other exit leaves a partial database: re-run after fixing the
   cause, do not start the application on it.
5. Start the services again and run section 5.

Rollback: there is none for `restore.sh` once it has dropped objects. The protection is the
copy of the damaged state taken in section 2 and a second restore from another archive.

## 5. Verify the restored service

1. `GET /api/v1/health/detailed` shows the database component healthy
   (`backend/src/common/health.controller.ts:50`). It also names the release-authority state;
   `RELEASE_AUTHORITY_NOT_ENFORCED` there is expected until the signed profile exists
   (round 1 saw it: `AS-07` in the security lab record, an external file).
2. Sign in as a synthetic or the owner account, and confirm the portal loads a list page.
3. The audit chain: the integrity job `GET /api/v1/internal/cron/audit-integrity`
   (`backend/src/audit/audit-integrity-cron.controller.ts:49`) logs `audit.integrity.break` with
   `alert: PAGE` when the chain is broken (`audit-integrity-alert.service.ts:38-40`). Whether the
   route is admitted in a restricted runtime is UNVERIFIED (`CRON_FAILURE.md` section 2); if it
   answers 404 or 503, `NOT YET POSSIBLE` to verify the chain through this route.
4. Effects: a restore can replay a provider effect. The backend reconciles effects after a
   restore: `reconciliation` in the `POST /backup/restore` response
   (`docs/ops/recovery-rehearsals/README.md`, fields `effectsReconciled`, `effectsReissued`).
   That route is disabled (Path C), so the reconciliation report is `NOT YET POSSIBLE` to
   produce on a production restore today. The first profile has no payment provider, which
   limits the harm, but outbound mail may be sent again after a restore. See
   `MAIL_PROVIDER_OUTAGE.md`.
5. Authority: restore does not undo a revocation, because authority generations only rise and a
   database trigger refuses a decrease (`backend/src/tenancy-lifecycle/authority-generation.helper.ts:1-10`).
   A restore from before a revocation can still lose the revocation row itself: re-apply any
   revocation made after the recovery point (`SECURITY_INCIDENT_RESPONSE.md` section 2).

## 6. Rehearsal and the receipt

Run the drill on every new archive format and at least monthly once real data exists
(`docs/ops/SELFHOST_RUNBOOK.md` section 3.3 names the monthly cadence; it is a draft).

- Self-host: `BP_BACKUP_KEY_FILE=<key> BP_DRILL_RECEIPT_OUT=<path> ./backup/restore-drill.sh`,
  then
  `node scripts/evaluate-recovery-rehearsal.mjs --receipt <path> --artifact-digest <sha256:...> --rto-target-seconds 14400 --rpo-target-seconds 86400 [--heartbeat-at <iso>]`
  (`docs/ops/recovery-rehearsals/README.md`). A claim needs verdict `MET`, a heartbeat at most 26
  hours old, and a receipt at most 35 days old.
- Synthetic drill with no real archive: `./backup-drill.sh` (`backup-drill.sh:1-17`).
- Hosted path: `NOT YET POSSIBLE`. No drill reads the hosted artifact format.

## 7. Warning about the emergency disable

`POST /release-control/emergency-disable` turns every non-exempt operation off
(`release-control.service.ts:127-150`). Only a committed activation of a signed manifest clears
it (`release-disable-state.service.ts:28`, `release-control-transition.helper.ts:129`), and the
signing keys do not exist yet (`OWNER-RELEASE-001`). There is no documented way back, so use it
only when stopping everything is the intent. Re-enabling by editing `release_control_state` in
SQL is not a reviewed or supported procedure: `NOT YET POSSIBLE`.
