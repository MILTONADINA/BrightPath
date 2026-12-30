# Backup retention schedule for children's data

Status: DRAFT. Not reviewed by counsel. It states what the backup scripts do
today. It does not set a legal retention period: counsel sets that
(`docs/product/owner-decisions/LB-08-LEGAL-PRIVACY.md`, "Retention, rights and
incidents"; `docs/architecture/specs/SECURITY_SPEC.md:480-482` calls earlier
retention numbers "unapproved examples").

Which data is in a backup. A backup is a full copy of the application database
(`pg_dump --format=custom`, all schemas) plus, with the file Storage backend,
every Storage object (`deploy/selfhost/backup/pg-dump-hourly.sh:158-166`). So it
holds every data class of the first release, including learner names, school
learner numbers, enrolments, grades and attendance
(`docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1.md:245-259`). Learner
data is children's data. There is no separate backup of "children's data": it
cannot be left out.

The production host is not chosen (`docs/product/owner-decisions/OWNER_DECISIONS_2026-11-07.md:72`).
The schedule below is for the self-host scripts that exist. If the owner picks
hosted Supabase, its backup retention replaces rows 1 to 3 and is TO BE
ESTABLISHED (`OWNER-OPS-001.md` says Pro keeps 7 daily backups, a June 2026
price snapshot, not a verified fact).

## 1. What the backup job keeps, and for how long

| # | Copy | Created by | Protection | Kept for | Deleted by | Cite |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | Local archive `brightpath-<UTC>.tar.enc` with `.sha256` and `.hmac` sidecars | `deploy/selfhost/backup/pg-dump-hourly.sh` (hourly form) or `nightly-backup.sh` (nightly form) | AES-256 with a key file, plus HMAC-SHA256 (encrypt-then-MAC) | Hourly form: `BP_LOCAL_KEEP_DAYS`, default 7 days. Nightly form: the newest `BP_NIGHTLY_KEEP` archives, default 7, and the age limit is raised to at least keep + 1 days | `find ... -mtime +N -exec rm` after the dump; `rm -f` of the oldest archives after a successful nightly run | `pg-dump-hourly.sh:2-3,29,203`; `nightly-backup.sh:3,20,36-42,53-60` |
| 2 | Off-site copy on each rclone remote in `BP_REMOTES` (at least two, one outside Cloudflare R2) | `pg-dump-hourly.sh` (`rclone copyto`) | The same encrypted archive. The provider sees ciphertext | `BP_REMOTE_KEEP_DAYS`, default 30 days | `rclone delete --min-age 30d` over `brightpath-*.tar.enc*` | `pg-dump-hourly.sh:11-12,30,196-199`; targets in `rclone.conf.example:5-22` |
| 3 | Storage objects inside the archive (file backend) | `pg-dump-hourly.sh` | Same archive | Same as rows 1 and 2 | Same | `pg-dump-hourly.sh:158-166` |
| 4 | Storage objects when the backend is `s3` | Not in the archive | Whatever the object store does | Not set by the repository: TO BE ESTABLISHED | Not established | `pg-dump-hourly.sh:18-19,166` |
| 5 | GitHub Actions artifact `db-backup-<date>` | `.github/workflows/backup-database.yml`, daily 02:00 UTC | age public-key encryption; the job fails if no recipient is set | 7 days | GitHub artifact expiry | `backup-database.yml:5-7,114,121-127` |
| 6 | Drill and evidence copies | Operators: `restore-drill.sh`, breach evidence copies | The drill container has no network and keeps only a digest in its receipt; evidence copies are whatever the operator keeps | Not set: TO BE ESTABLISHED | By hand | `deploy/selfhost/backup/restore-drill.sh:54-71,114`; `docs/ops/RUNBOOKS/PERSONAL_DATA_BREACH.md`, section 4 |
| 7 | WAL archive | Not built. `walg.env.example` is a template, "not wired" | n/a | The example says retain 14 full backups | n/a | `walg.env.example:1-6,29-30` |

Which form runs is not decided. The runbook shows an hourly cron line
(`docs/ops/SELFHOST_RUNBOOK.md:141`). The nightly example shows 02:17 daily
(`deploy/selfhost/backup/crontab.nightly.example:23`). The data processing
addendum says "Backup: Daily, encrypted" (`docs/legal/DATA_PROCESSING_ADDENDUM.md:90`),
dated 2024 and unreviewed.

Longest time a copy of a deleted record can exist, with defaults and working
pruning: 30 days on a remote (row 2). That bound fails in these cases:

1. Pruning runs only after a good backup. A failed nightly run prunes nothing
   (`nightly-backup.sh:10-12`). A host that stops backing up keeps old archives.
2. Row 6 copies are never pruned by any script.
3. An operator who raises `BP_REMOTE_KEEP_DAYS` raises the bound.
4. The owner has not set the retention figure. 30 days is a script default.

The off-box backup key is the only way to read rows 1 to 3. Destroying a key
destroys every archive made with it. No rule says when keys are retired
(see GAP 2 in the breach runbook).

## 2. How an erasure request reaches backups today

What the design does. A rights case plans one work item per store, and the
stores include `BACKUP` and `TOMBSTONE`
(`backend/src/privacy-rights/rights-case-policy.helper.ts:33-43`). A store under
legal hold is EXCEPTED with its basis, every other store starts PENDING, and
TOMBSTONE always remains to do (`backend/src/privacy-rights/rights-fulfilment.helper.ts:254-268`).
A case closes only when every item is DONE or lawfully EXCEPTED, and a failed
provider or backup item keeps it open
(`backend/src/privacy-rights/rights-case-fulfilment.service.ts:28`). The access
export reports backup copy state as PARTIAL or UNAVAILABLE instead of hiding it
(`backend/src/privacy-rights/rights-case-export-helper.ts:134`).
Operators record an attempt with
`POST /privacy/rights-cases/:id/work-items/:store/attempts`
(`backend/src/privacy-rights/rights-case-fulfilment.controller.ts:40`).

What erasure does to live data. It anonymizes the profile and tombstones the
student row (`backend/src/gdpr/gdpr-erasure.service.ts:19-21`;
`gdpr-student-erasure.helper.ts:28`). Staff request it through
`POST /gdpr/data-erasure` and subjects through `POST /gdpr/me/data-erasure`
(`backend/src/gdpr/gdpr.controller.ts:105`; `gdpr-me.controller.ts:69`). Cases key
on the subject's profile id (`backend/src/privacy-rights/rights-subject-key.helper.ts:9-14`).

GAP A (no backup rule). The design has a `BACKUP` work item but nothing says
when that item is DONE, and no code or document connects it to the backup
scripts. A search of `deploy/selfhost` for "erasure|erase|rights-case|tombstone" found no line,
and in non-test `backend/src` the store name `'BACKUP'` appears only in the list at
`rights-case-policy.helper.ts:41`. Today an operator can mark
the item DONE with no check that archives aged out.

GAP B (restore resurrects erased data). A restore from an archive made before
an erasure brings the data back. The rights case itself lives in the database,
so the same restore also removes the record that the person was erased. The
restore scripts have no step that replays erasures: `restore.sh:33-57`
restores the dump and checks row counts only.

GAP C (tombstone is not purge). Erasure tombstones rows and keeps financial
and academic history (`backend/AGENTS.md`, "Data semantics"). What may stay in
a backup under that rule is a counsel decision, not established.

## 3. The smallest rule that closes the gaps

Rule R1 (backup horizon). A `BACKUP` work item is DONE when both hold:
(a) the erasure of live data is DONE, and (b) every archive made before that
moment has passed its pruning age on every target. With the defaults that is
30 days after the live erasure. Until then the item stays PENDING and the case
stays open.

Rule R2 (erasure register outside the database). Each completed live erasure
appends one line to an append-only file kept off the database host with
restricted access: `tenant_id`, subject key (profile id UUID), case id, UTC time
of completion, and the operator. Counsel decides whether a profile id is
personal data; the line holds no name or other field. The register is itself
backed up separately and kept at least as long as the longest backup retention
plus the audit retention counsel sets (TO BE ESTABLISHED).

Rule R3 (restore gate). A restored database is not put back into service until
every register line newer than the archive has been re-applied (section 4) and
a check shows no register subject has live personal data.

## 4. Restore, then re-erase (procedure)

Use for a real restore and for a drill. It needs R2 to exist: today it does not
(GAP B), so this is a procedure to adopt.

1. Stop writers: `docker compose stop backend caddy api-gw rest storage auth`
   (`deploy/selfhost/backup/restore.sh:7-8`).
2. Pick the archive. Record its name and the UTC time in its file name.
3. Restore. Rehearse first in a throwaway container with
   `BP_BACKUP_KEY_FILE=<key> ./backup/restore-drill.sh <archive>`
   (`restore-drill.sh:6-9`). For the live database:
   `BP_BACKUP_KEY_FILE=<key> ./backup/restore.sh <archive> --force`
   (`restore.sh:4-9`). The restore drops and recreates objects.
4. Keep the stack's public path closed. Start only `db` and `backend` on the
   private network.
5. Read the register. List every line whose completion time is later than the
   archive's time.
6. For each such subject, open a rights case for the restored database or
   find the restored one. Run the erasure again through the same route that
   did it (`POST /gdpr/data-erasure`, `gdpr.controller.ts:105`). Record the
   attempt on the `DATABASE` and `STORAGE` work items.
7. Check: for each register subject (all lines, not only the newer ones), the
   profile is anonymized and the student row is tombstoned. Query by the
   subject key. Write the result next to the register line.
8. Re-apply legal holds that were in force at the time. They live in the
   database, so a restore to an older archive may have lost them: compare with
   the counsel's hold list (TO BE ESTABLISHED who keeps it).
9. Only then start `caddy` and the rest.
10. Write a restore receipt: archive, time, register lines re-applied,
    checks, who. File it with the incident or the drill
    (`docs/ops/recovery-rehearsals/receipt.template.json`).

The only restore receipt in the repository is a synthetic one: `realArtifact
false`, "migrations and smoke E2E not covered"
(`docs/ops/recovery-rehearsals/2026-11-28-local-synthetic-backup-restore.json`).
This procedure has not been run.

## 5. Gaps summary

- GAP A: no rule says when a `BACKUP` erasure item is DONE.
- GAP B: no erasure register, and the restore scripts do not replay erasures.
- GAP C: no counsel decision on what a tombstone may leave in a backup.
- GAP D: copies outside the pruned set (drill and evidence copies, `s3` object
  store) have no retention.

## Open facts

TO BE ESTABLISHED items. Each goes to the launch packet.

1. TO BE ESTABLISHED: the legal retention period for children's data in backups. Who: counsel, per tenant country.
2. TO BE ESTABLISHED: whether the hourly or the nightly backup form runs in production. Who: the owner.
3. TO BE ESTABLISHED: the production host and so whose backup retention applies. Who: the owner.
4. TO BE ESTABLISHED: the second off-site target and the key custody (`docs/ops/SELFHOST_RUNBOOK.md:134,136`). Who: the owner.
5. TO BE ESTABLISHED: the retention of the `s3` Storage backend objects. Who: the owner, once a store is chosen.
6. TO BE ESTABLISHED: whether a profile id in the erasure register is personal data, and the register's retention. Who: counsel.
7. TO BE ESTABLISHED: what a tombstone may leave in a backup. Who: counsel.
8. TO BE ESTABLISHED: who holds the legal-hold list used in restore step 8. Who: counsel and the owner.
9. TO BE ESTABLISHED: the maximum age at which erased data may still sit in a backup, as promised in the agreement. Who: counsel and the owner.
