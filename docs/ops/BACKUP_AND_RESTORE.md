# Backup, restore and recovery evidence

> **Census item:** LB-32 (with the time-critical LB-01). **Prepared:** 2026-10-07
> by LANE-OPS on `feature/ops-readiness`, from GitHub Actions run metadata and
> logs read with `gh` (read-only). No live Supabase or Vercel call was made, no
> backup artifact was downloaded, and no production data was read. Everything
> marked **[M]** is measured from a cited run, file or log; **[P]** is a
> proposal that needs an owner answer; **[D]** is a design that is not built.
>
> **Governing requirements:** `BP-GLOBAL-AC-010` (backup/restore rehearsed
> against the actual topology), `BP-OPS-READINESS-001` (RTO/RPO per profile),
> `OWNER-OPS-001` (packet on `origin/feature/release-profile`), ADR-005
> decision 3 (BFF refresh material is a secret-bearing data class that needs a
> documented backup treatment). Owner packets written for this item:
> [`OPS-BACKUP-001`](owner-decisions/OPS-BACKUP-001.md) and
> [`OPS-BACKUP-002`](owner-decisions/OPS-BACKUP-002.md).

## 0. Summary

1. **No usable nightly backup has been produced since 2026-09-11 [M].** The
   last green run is `34553983999` (artifact `db-backup-2026-09-11`,
   26,642,559 bytes). Every run since that *started* a job (20 of them, from
   `34667201704` on 2026-09-12 to `37561902168` on 2026-10-07) fails at
   `pg_dump` with the same line.
2. **The cause is on the Supabase side, not GitHub billing [M].** The pooler
   answers `FATAL: (ENOTFOUND) tenant/user postgres.<project-ref> not found`.
   That is a protocol-level refusal from a server that resolved, accepted the
   TCP connection and does not know the tenant. The `DATABASE_URL` secret was
   created on 2026-06-10 and never edited since, and the last success and first
   failure ran the identical commit (`0c3ec357e`). Something changed to the
   project or its pooler between 2026-09-11 02:17Z and 2026-09-12 02:16Z. Paying
   GitHub will not bring the backups back. One look at the Supabase dashboard
   (section 2.2) tells the owner which branch applies.
3. **The owner mandate's "failing because Actions billing is blocked" is only
   part of the picture [M].** GitHub refused to start the job on 66 of the 92
   failures (no runner, zero steps; 53 carry the "recent account payments have
   failed or your spending limit needs to be increased" annotation and 13 the
   "an Actions budget is preventing further use" annotation), in six separate
   episodes since April, including 2026-09-25 to 09-30. From 2026-10-01 the jobs
   started again, and then hit the Supabase error above. Fixing billing alone
   would leave backups failing.
4. **The "24 hour recovery point" proposed in `OWNER-OPS-001` (option A) is not
   supported by the evidence [M].** No usable dump is demonstrated before
   2026-06-10: the 54 runs that ended "success" from 2026-04-03 to 2026-06-10 ran
   a workflow that could not fail on an empty archive, before the `DATABASE_URL`
   secret existed, and archived an empty file by the audit's measurement
   (section 1.3). From the first real dump (manual run `27298448143`,
   2026-06-10T18:47Z) to 2026-10-07 a usable dump exists for 32 of 120 calendar
   days (27 percent), and for 32 of the 188 days since the workflow began (17
   percent). The longest gap between two usable dumps is 25.97 days (2026-08-06 to
   2026-09-01); the gap since the last one is 26.4 days and growing. No restore
   has ever been rehearsed (section 7.1). A 24-hour RPO may be claimed only after
   the controls in section 5 exist and the heartbeat in section 5.2 has been
   green.
5. **Time-critical, owner-only (LB-01):** preserve and encrypt
   `db-backup-2026-09-11` before **2026-10-10 21:17 CDT**
   (`expires_at` 2026-10-11T02:17:28Z). Commands are in section 3.
6. **Built in this lane:** a restore-rehearsal tool with receipts
   (`scripts/ops/restore-rehearsal.mjs`; 57 hermetic tests, 7 opt-in
   end-to-end tests against a real container (8 with the production-matching
   image), 80 recorded mutations, all killed, with the harness and its recorded
   output in `docs/ops/mutation-proof/`), a repaired nightly
   workflow prepared as a pending governance edit, and two owner packets. The
   tool and the workflow edit live under governance-protected paths
   (`scripts/`, `.github/workflows/`) and reach `main` only through the signed
   maintenance route (`docs/ops/BRANCHING_STRATEGY.md`, "Pull-request
   contract"); until then they are usable from this branch.

## 1. What the CI history shows

All figures come from `gh run list --workflow=backup-database.yml --limit 400`
(179 scheduled and manual runs, 2026-04-03 to 2026-10-07) and the logs and
annotations of the runs cited. Commands are reproduced in Appendix A.

### 1.1 Failure classes

| Class | Runs | Evidence | What it means |
| --- | ---: | --- | --- |
| **Supavisor tenant not found** | 20 | Logs of all 20 runs, read one by one on 2026-10-07 (step `Dump database` failed and the line below appears twice in each), e.g. `34667201704`, `35946587791`, `36805887146`, `37561902168`: `pg_dump: error: connection to server at "aws-0-us-west-2.pooler.supabase.com" (<ip>), port 5432 failed: FATAL: (ENOTFOUND) tenant/user postgres.<project-ref> not found` | The pooler does not recognise the project. Persistent, 2026-09-12 onward, not transient. The resolved IPs rotate (54.70.143.232, 44.238.118.41, 35.160.209.8), so DNS is fine |
| **Job never started (billing or budget)** | 66 | Check-run annotations, all 66 read: 53 say "The job was not started because recent account payments have failed or your spending limit needs to be increased." (for example job `109710949439` of run `36659516444`); 13 say "The job was not started because an Actions budget is preventing further use." (the episodes of 2026-04-21 to 04-30 and 06-14 to 06-16). No runner, zero steps, 2 to 11 seconds | GitHub refused a runner. Six episodes: 2026-04-21 to 04-30, 05-25 to 05-28, 06-14 to 06-16, 07-14 to 07-31, 08-07 to 08-31, 09-25 to 09-30 |
| **Artifact storage quota** | 3 | Logs of `29137438966`, `29177758229`, `29220966648` (2026-07-11 to 07-13): "Failed to CreateArtifact: Artifact storage quota has been hit" | 30 days x about 26 MB is about 0.8 GB, over the 500 MB that a GitHub Free account includes (verify the plan), before the other workflows' artifacts |
| Failed while running, logs expired | 3 | `27298077745` / `27298161456` / `27298238065` (2026-06-10, manual runs; step `Dump database` failed; the `pg_dump` version and missing-secret incident described in the workflow's own comments). GitHub returns HTTP 410 for these logs | Not diagnosable now |

The four classes sum to the 92 failed runs (20 + 66 + 3 + 3); the other 87 of the
179 runs ended "success", but 54 of those ran before the `DATABASE_URL` secret
existed and archived an empty file, so only 33 produced a usable dump (1.3). The
artifact-quota logs were still readable on 2026-10-07 but
are about 88 days old and GitHub drops logs at about 90 days (Appendix A), so copy
any line you need from them now.

### 1.2 Timeline by phase [M]

| Dates (UTC) | Runs | State |
| --- | ---: | --- |
| 2026-04-03 to 04-20 | 17 | "success", **empty archive** (no secret yet; 1.3) |
| 04-21 to 04-30 | 10 | job not started (budget annotation) |
| 05-01 to 05-24 | 24 | "success", **empty archive** |
| 05-25 to 05-28 | 4 | job not started (payments annotation) |
| 05-29 to 06-10 03:12Z | 13 | "success", **empty archive**; the last, run `27250555810`, is the one audit finding SG-4 measured at 20 bytes |
| 06-10 18:40Z to 19:42Z | 5 | manual runs of the 06-10 incident: 3 failed while running (logs expired), then **the first real dumps** (`27298448143` at 18:47Z, `27301515444` at 19:41Z) |
| 06-11 to 06-13 | 3 | success (usable) |
| 06-14 to 06-16 | 3 | job not started (budget annotation) |
| 06-17 to 07-10 | 11 | success; **no scheduled run exists for 06-27 to 07-09** (13 days), consistent with GitHub's best-effort scheduler |
| 07-11 to 07-13 | 3 | artifact storage quota |
| 07-14 to 07-31 | 18 | job not started (payments annotation) |
| 08-01 to 08-06 | 6 | success |
| 08-07 to 08-31 | 25 | job not started (payments annotation) |
| 09-01 to 09-11 | 11 | **success (last: run `34553983999`)** |
| **09-12 to 09-24** | **13** | **tenant not found** |
| 09-25 to 09-30 | 6 | job not started (payments annotation) |
| **10-01 to 10-07** | **7** | **tenant not found** |

The rows sum to 179 and were recomputed on 2026-10-07 from `gh run list` and the
per-job metadata (Appendix A); the three rows marked **empty archive** are the 54
runs before the secret existed (17 + 24 + 13). The two annotation texts name two
different mechanisms (a failed payment or spending limit, and an Actions
budget); the account's billing settings say which applies today. The episodes end on the first
of a month four times (05-01, 08-01, 09-01 and the job starts of 10-01), which
fits a monthly limit that resets; the mid-month resumptions (05-29, 06-17) suggest
ad-hoc payments. Settling the account is still the owner's action, but it fixes
only the never-started class; the tenant error remains.

### 1.3 Observed recovery point [M]

**Which "successful" runs hold a dump.** A run counts only if it archived a real
dump, and a "success" before 2026-06-10 proves nothing. For every one of the 54
runs the workflow at the run's own head commit (15 distinct commits, read with
`gh api "repos/MILTONADINA/BrightPath/contents/.github/workflows/backup-database.yml?ref=<sha>"`)
has no `pipefail` and no size floor: `pg_dump | gzip` could fail and the job still
ended "success", and its verify step was `[ ! -s "$FILE" ]`, which a 20-byte empty
gzip passes. [M] Whether the dump itself failed rests on the `DATABASE_URL`
secret: the current one was created on 2026-06-10T18:40:32Z and never edited
(`gh api repos/MILTONADINA/BrightPath/actions/secrets`, names and timestamps
only); audit finding SG-4 (`docs/audit/findings/observability-gaps.md`) recorded
that the repository had no such secret on the morning of 06-10, measured
`Backup size: 20 bytes` (artifact `db-backup-2026-06-10` = 196 bytes) for the six
scheduled runs of 2026-06-05 to 06-10, and states it for every successful run
since the workflow was created; the hardened workflow's own comment says the
secret "was never configured". The logs and artifacts of the 54 runs have
expired (HTTP 410; the oldest artifact still listed is of 2026-09-08), so for
2026-04-03 to 06-04 "the dump failed" rests on SG-4 and on the secret's creation
time (a secret that was deleted and re-created would also show only the later
date), while "the job could not have noticed" is measured. **No usable backup
before 2026-06-10 is demonstrated, and none is claimed.** From the manual runs of
2026-06-10 on, every head commit carries `pipefail`, the 100 KiB floor and the
header check (read the same way): the three manual runs at 18:40Z to 18:43Z failed
loudly under it, and the first one that succeeded, `27298448143` (commit
`45e419a97`), therefore certifies a valid gzip of at least 100 KiB with a pg_dump
header.

**Usable dumps.** The first is the manual run `27298448143` of 2026-06-10T18:47Z,
minutes after the secret was created. From then to 2026-10-07 there are 33
successful runs (31 scheduled, 2 manual) on **32 distinct calendar days**: 27
percent of the 120 days from 2026-06-10 to 2026-10-07 inclusive, and 17 percent
of the 188 days since 2026-04-03. (The earlier figure, "85 of 188 days, 45
percent", counted the 54 empty-archive runs and is withdrawn.)

**Recovery point since the first real dump.** The worst data-loss window an
unlucky incident would have faced is the longest gap between two usable dumps:
**25.97 days** (2026-08-06 to 2026-09-01). At 2026-10-07 12:00Z the gap since
the last good dump is **26.41 days**. Both ends of both figures are after the
first real dump, so the recount does not change them.

## 2. Cause and the owner or infrastructure fix

### 2.1 What the evidence supports and what it does not

| Statement | Basis |
| --- | --- |
| The failure is not the credential | Supavisor rejects before password authentication when it does not know the tenant; Supabase's troubleshooting page for this error names the host and the username, not the password. `DATABASE_URL` has `created_at` = `updated_at` = 2026-06-10T18:40:32Z (`gh api repos/MILTONADINA/BrightPath/actions/secrets`, names and timestamps only), and with that same secret the dump step succeeded in every scheduled job that started from 2026-06-11 to 2026-09-11 (31 green runs, and three more that dumped and verified but could not upload). The three manual runs of 2026-06-10, minutes after the secret was created, failed at the dump (the `pg_dump` version and missing-secret incident described in the workflow's own comments) |
| The failure is not a repository change | Last success `34553983999` and first failure `34667201704` both ran commit `0c3ec357ec60f109d2cd0e24dbbc86d66ac3c6f0` |
| The project or its pooler tenant changed on or about 2026-09-11/12 | Everything else is excluded; the exact event is **not knowable from CI logs** |
| It is probably a paused or removed project, or a moved pooler host | Supabase documents that the shared pooler host "can't be composed from your region" and must be copied from the Connect dialog (`aws-0` is not a safe default); an independent report (2026-09-15) observed this exact `(ENOTFOUND) tenant/user ... not found` text for a paused Free-plan project. Both are **hypotheses until the dashboard is read** |
| `supabase/.temp/pooler-url` in the repository names the same host and user | It is the Supabase CLI's link cache, evidence of what the CLI knew when linked, not of the project's current state |

What would change this reading: a secret edit between 09-11 and 09-12 (the
metadata says there was none) or a different commit (there was none).

### 2.2 The discriminating check (owner, about ten minutes, read-only until step 4)

1. **Dashboard, project list.** Find the production project (`goyccjlekcczyyjipcqx`, "BrightpathDB"). Record its
   status: *Active*, *Paused*, *Restoring/Unhealthy*, or *not listed*. If it is
   paused, read the banner for the **exact restore deadline**: Supabase's two
   pages disagree (a changelog and a troubleshooting page say 90 days after the
   pause; the current "Project Pausing" page says one year). Do not rely on
   either number; the banner is authoritative. Take a screenshot into the
   evidence record.
2. **If Active:** open *Connect* and choose *Session pooler* (port 5432). Copy
   the whole string and compare its **host** with the one in the failing logs
   (`aws-0-us-west-2.pooler.supabase.com`). A different cluster index (for
   example `aws-1-us-west-2`) is the stale-host branch.
3. **If Paused:** do not click *Restore* yet. Read
   [`OPS-BACKUP-001`](owner-decisions/OPS-BACKUP-001.md): a resumed project is
   reachable through the Data API until the provider quarantine of
   `docs/OWNER_ACTIONS.md` section 4 is applied (that section, measured against
   the production project on 2026-08-20, records that the April blanket grants
   stay live until the quarantine and the migration queue are applied). Resume
   and quarantine are therefore one action, not two.
4. **Repair the credential** (only after the project is Active and quarantined):
   build the session-pooler string from the Connect dialog, set it as the
   repository secret, and run the workflow once by hand
   (`gh workflow run backup-database.yml`). Expect a green run and a new
   artifact; if it still reports `ENOTFOUND` against a fresh Connect-dialog
   string for an Active project, open a Supabase support ticket quoting the
   project reference and the exact error line.
5. **Prove it:** run the restore rehearsal (section 6) on that first new
   artifact. A backup that has not been restored is not a backup.

A free-plan project can be paused again by inactivity (Supabase: "Projects
under a paid plan cannot be paused"). Upgrading (census LB-28) ends this
failure class permanently; keeping a free project alive by hand does not.

### 2.3 If the project is gone

If the project is not listed, `db-backup-2026-09-11` is the only copy of the
database that exists. Preserve it first (section 3), then follow the
fresh-bootstrap branch of `OPS-BACKUP-001`.

### 2.4 Probe deliberately not made

An unauthenticated `GET /api/v1/health/detailed` on the production backend would
show whether the Vercel side is alive and whether it also sees the database as
down. It was **not** made: it is a production request and the lane rules forbid
production actions. The owner may run it; it returns no tenant data.

## 3. LB-01: preserve the only off-platform copy (owner-only)

Deadline **2026-10-10 21:17 CDT**. Four `db-backup-*` artifacts exist (read
2026-10-07). The three older ones expire one day apart before the newest:
`db-backup-2026-09-08` at 2026-10-07 21:17 CDT, `db-backup-2026-09-09` at
2026-10-08 21:17 CDT and `db-backup-2026-09-10` at 2026-10-09 21:17 CDT. Only the
newest matters.

| Fact [M] | Value |
| --- | --- |
| Artifact | `db-backup-2026-09-11`, id `10181841453`, run `34553983999` |
| Size | 26,642,559 bytes (the zip) |
| GitHub digest | `sha256:5fb1e44323ddf266922ae77ef79d5142c31f14ea08a8d658c6e97088389cb166` (of the **zip**, not of the `.sql.gz` inside) |
| Expires | 2026-10-11T02:17:28Z |
| Contents | one file, `brightpath-backup-2026-09-11.sql.gz`: a gzip of a plain `pg_dump`, **unencrypted**. It was not opened by this lane. By construction it holds the `auth` schema (password hashes, refresh tokens, MFA secrets) and may hold personal data; the BFF tables did not exist in production then (ledger head `20260726140338`) |

Do this on the owner's own machine, on an encrypted disk (FileVault), not in a
shared folder or a synced cloud directory:

```bash
# 1. Download the zip exactly as GitHub stored it and check its digest.
gh api repos/MILTONADINA/BrightPath/actions/artifacts/10181841453/zip > db-backup-2026-09-11.zip
shasum -a 256 db-backup-2026-09-11.zip      # must equal 5fb1e44323dd...cb166

# 2. Unpack; check it is a complete gzip and a pg_dump (prints only the header).
unzip db-backup-2026-09-11.zip
gunzip -t brightpath-backup-2026-09-11.sql.gz && echo gzip-ok
gunzip -c brightpath-backup-2026-09-11.sql.gz | head -20

# 3. Encrypt (gpg is installed on this Mac; the passphrase goes to the password manager,
#    never next to the file).
gpg --symmetric --cipher-algo AES256 --compress-algo none \
    --output brightpath-backup-2026-09-11.sql.gz.gpg brightpath-backup-2026-09-11.sql.gz

# 4. Prove the round trip and record the digests.
gpg --decrypt brightpath-backup-2026-09-11.sql.gz.gpg | shasum -a 256
shasum -a 256 brightpath-backup-2026-09-11.sql.gz brightpath-backup-2026-09-11.sql.gz.gpg
# the first two digests must be identical

# 5. Keep two copies of the .gpg file in two places (an offline disk and one other
#    medium). Then delete the plaintext .sql.gz and the .zip and empty the trash.
```

Then convert "a file exists" into "a restore works": run the rehearsal in
section 6 against the `.gpg` file. That receipt is the first evidence in this
repository that any BrightPath backup has been restored.

A second route is the browser: *Actions*, run `34553983999`, *Artifacts*,
download. The verification steps are the same.

## 4. What a backup must cover, and what the dump does not

`pg_dump` of one database is not the whole system. Recovery needs the rest.

| Item | In the nightly dump | Where it really lives | Recovery source |
| --- | --- | --- | --- |
| Application tables (`public`) | yes | Postgres | the dump |
| `auth` schema (users, identities, password hashes, MFA factors, refresh tokens) | yes, if the dump role can read it (the 31 green scheduled dumps of 2026-06-11 to 2026-09-11 imply it could) | Postgres | the dump (**secret-bearing**) |
| `storage` schema rows | yes | Postgres | the dump |
| Storage **object bytes** | **no** | Supabase Storage | none today. The first-school profile enables no uploads (`FIRST_SCHOOL_PORTAL_V1` list B), so nothing is lost for V1; any later file operation needs its own backup |
| BFF session tables (`bff_*`) | yes, once the migration is applied | Postgres | the dump holds ciphertext only; the keys are not in the database. After any restore every session must be revoked (section 6.5) |
| BFF key set (`BFF_SESSION_KEYS`) | no | Vercel secret store | owner-held copy (`OPS-KEYS-001`) |
| Supabase Vault / pgsodium secrets | no, not restorable outside the platform | Supabase | re-create from the owner's secret inventory |
| Auth provider settings, SMTP, hooks, Data API and Realtime toggles, signup toggle | no | Supabase dashboard | `docs/OWNER_ACTIONS.md` receipts; re-apply the provider quarantine |
| Edge function source | no (not data) | git | `supabase/functions/`; deployed state is a separate receipt |
| Vercel environment variables | no | Vercel | the names are inventoried in the cutover runbook; the values are owner-held |
| Cron schedule | no | `backend/vercel.json` in git | redeploy, then compare (`RUNBOOKS/CRON_FAILURE.md`) |
| Migration ledger | yes (`supabase_migrations.schema_migrations`) | Postgres | the dump; the rehearsal reports the head |

## 5. The repaired backup, as designed

### 5.1 Failure mode to control

| Failure | Control in the prepared workflow ([D], prepared as a pending governance edit) |
| --- | --- |
| Supabase rejects the tenant | A connection preflight that prints a classified, actionable `::error::` annotation (names this document) instead of an opaque pg_dump line |
| Job never starts (billing) or the schedule is skipped | A **dead-man's switch**: an external heartbeat that the job pings on success and that alerts when no success arrives in 26 hours. This is the only control that also catches a job that never ran |
| Artifact quota exhausted | Retention as a parameter with the arithmetic in 5.3, and an off-GitHub copy in `OPS-BACKUP-002` |
| Runner image change (`ubuntu-latest` migrates to Ubuntu 26 from 2026-10-19, per the annotation on the 10-01 runs) | `runs-on: ubuntu-24.04` pinned |
| Plaintext dump in a repository-readable artifact | gpg public-key encryption before upload; CI holds no decryption capability |
| A dump cut short (a killed `pg_dump`, a full disk) that is still a valid gzip with a header and every table so far | The verify step requires pg_dump's own completion line (`-- PostgreSQL database dump complete`) in the last 10 lines; the rehearsal tool requires the same (`trailer-missing`), and a test pins the mirror |
| Nobody knows the dump time | A `-- brightpath-backup-started-at:` line written inside the (encrypted) stream, read by the rehearsal tool |
| No proof anything restores | Receipts from the rehearsal tool (section 6) |

### 5.2 The prepared edit

`docs/ops/pending-bound-edits/` carries the full proposed workflow and a patch
that `git apply --check` accepts against `e75af030d`. It changes the schedule and
secret names not at all; it adds the preflight, the timestamp marker, the
completion-line check, encryption, the heartbeat and the pinned runner. It needs the owner variables
`BACKUP_GPG_PUBLIC_KEY` (a public key, not a secret) and optionally the secret
`BACKUP_HEARTBEAT_URL`. It **cannot land through an ordinary pull request**
(`scripts/check-pr-spec-contract.mjs`, `governanceProtectedPath`); it rides in the
signed maintenance transaction with the tool and the gate wiring.

Create the key pair once, on the owner's machine (a hardware token is better;
see `LB-10` for the custody pattern already proposed for release signing):

```bash
gpg --quick-generate-key "BrightPath backup <backup@brightpath.invalid>" ed25519 cert never
FPR=$(gpg --list-keys --with-colons backup@brightpath.invalid | awk -F: '/^fpr:/ {print $10; exit}')
gpg --quick-add-key "$FPR" cv25519 encr never
gpg --armor --export "$FPR"            # -> the BACKUP_GPG_PUBLIC_KEY variable
gpg --armor --export-secret-keys "$FPR" # -> password manager AND an offline paper or disk copy
```

Losing the private key makes every future backup unreadable, so its custody is
decided in `OPS-BACKUP-002`, not left to this paragraph.

### 5.3 Retention arithmetic [M, size from artifact metadata]

At about 26.6 MB a day, N days of artifacts need about 26.6 x N MB: 7 days
about 186 MB, 14 days about 372 MB, 30 days about 800 MB. GitHub's included
artifact storage on a free account is 500 MB (verify the plan under *Settings,
Billing*; the token available to this lane cannot read it) and is shared with the
coverage artifacts of other workflows. The 07-11 quota failure is the observed
consequence of 30 days. Fourteen days with an off-GitHub weekly copy fits any plan.

### 5.4 Other recovery sources (owner verifies prices and limits)

Supabase Pro keeps seven daily backups; point-in-time recovery is a separate
paid add-on that also needs a Small compute add-on, and a project is
inaccessible while it restores (Supabase's backups page, read 2026-10-07;
`docs/LAUNCH_REQUIREMENTS_AND_BUDGET.md` section 4 gives the June 2026 price
snapshot). Their backups, like ours, exclude Storage objects.
`docs/deployment/DISASTER_RECOVERY.md` currently says Pro "includes 7-day
point-in-time recovery"; that is wrong in the way that matters (see Appendix C).
Managed backups complement the logical dump; they do not replace the rehearsal.

## 6. Restore rehearsal (local Docker and Postgres)

The tool: `scripts/ops/restore-rehearsal.mjs` (plain Node, no install, no
dependencies). It restores one dump into a throwaway container and writes a
receipt. It **cannot** reach any database but the container it starts: there is
no connection-string option and it never reads `DATABASE_URL`.

### 6.1 Guarantees

Each guarantee has a test in `scripts/ops/restore-rehearsal.test.mjs` and the
recorded single-edit mutations named after it (Appendix B: `M..`): breaking the
guarded behavior makes that test fail, and the unbroken source passes. A
guarantee for which no mutation is recorded is not on this list.

- **Target isolation.** The target is a container the tool creates with
  `--network none`, no published port, no bind mount and its data directory on
  RAM-backed tmpfs (M01, M20, M66, M67). It cannot reach, or be reached from,
  any other database, and the tool has no connection-string option and never
  reads `DATABASE_URL`.
- **Cleanup is confirmed and fail-loud.** The container's name is chosen
  **before** `docker run` is spawned and removed by that exact name in a
  `finally` block (M63), so a docker client killed after the daemon created the
  container still leaves a name to remove. Removal is *confirmed*: `docker rm
  -f`, then `docker ps -a` must list nothing for that name, retried because a
  removal can still be in progress (M08, M28, M62). A container that cannot be
  confirmed removed fails the run with `cleanup-failed`, exits 1, is named in the
  receipt and on stderr with the command that removes it (M29, M30), and
  `container_removed` is false. To find leftovers of any earlier run:
  `docker ps -a --filter label=bp.restore-rehearsal=1`. The tool never removes
  by label, because a `--keep` container carries the label too.
- **Interruption.** SIGINT and SIGTERM latch the run (M58, M59): every child
  alive is killed, no new child starts (not the next readiness probe, not the
  restore, not a verification query: M70), the container is removed even with
  `--keep` (M61, M60), a further signal during cleanup is absorbed instead of
  ending the process with the container still up (M64), and the tool exits 130
  with a FAIL receipt whose first failure is `interrupted` (M24, M69). A signal
  before the artifact was read exits 130 without a receipt.
- **Child process environment.** Docker, gpg, a `--decrypt-with` filter and git
  receive only the variables below and nothing else: not the caller's database,
  cloud or token variables, and not the passphrase variable itself (M02, M26,
  M27, M68). A test fails if this list and the code disagree.

  <!-- env-allowlist:start -->
  `PATH`, `HOME`, `USER`, `LOGNAME`, `LANG`, `LC_ALL`, `LC_CTYPE`, `TMPDIR`,
  `TERM`, `DOCKER_HOST`, `DOCKER_CONTEXT`, `DOCKER_CONFIG`, `XDG_RUNTIME_DIR`,
  `XDG_CONFIG_HOME`, `GNUPGHOME`, `GPG_TTY`
  <!-- env-allowlist:end -->

- **Where the plaintext dump goes.** `DOCKER_HOST` and `DOCKER_CONTEXT` are on
  that list, so the tool asks the client which endpoint it will talk to
  (`docker context inspect`) and classifies it: `local-socket`, `local-pipe` and
  `loopback-tcp` proceed; any other `tcp://`, `ssh://` or `https://` endpoint
  (`remote`), or one the client cannot name (`unknown`), is refused with exit 3
  before the artifact is read, unless `--allow-remote-docker` is passed. The
  receipt records the kind (`host.docker_endpoint`), never the address. The
  self-test obeys the same rule (M54, M55, M56, M57). **Limit:** a local socket
  can be forwarded to another machine (`ssh -L`); the client cannot see that, so
  this guards against the common mistake and is not a proof of locality.
- **Passphrases** travel over an inherited pipe (fd 3): gpg is started with
  `--passphrase-fd 3` and never with `--passphrase`, so the value is in neither
  argv nor a file (M25). The tool accepts the **name** of an environment
  variable, and refuses a value that does not look like a name without echoing
  it (M12).
- **Integrity is checked first and fails closed before any container starts:**
  decryption (M13), a complete gzip stream (M45), the pg_dump header in the first
  20 lines (M04), the pg_dump **completion line in the last 10 lines** (M41, M42,
  M43, M44), which is what tells a dump cut short at a statement boundary from a
  whole one, and the floors of the nightly workflow (100 KiB compressed, 100
  `CREATE TABLE`; exactly the floor passes, as in the job's `-lt` tests: M05,
  M06, M39, M40, M22). A failure here is exit 4 and no target is started (M07,
  M17).
- **Recovery point.** A dump instant later than the assumed loss time (a future
  marker, a wrong `--target-time` or `--dump-taken-at`) has no recovery point:
  `observed_*` are null, the run fails with `rpo-invalid` before any target
  starts, and two reversed flags are a usage error (M46, M47, M48).
- **psql diagnostics are reduced to redacted templates.** `DETAIL`, `HINT` and
  `CONTEXT` lines are dropped (M19, M71, M72) and every quoted span becomes
  `<q>` (M03, M53). **Fail closed:** psql prints one line per diagnostic, so a
  quoted value that spans lines leaves an unterminated quote; whenever a quote, a
  doubled quote or an unterminated `Key (...)=(` is left after the replacements,
  the message is cut at it and ends in `<q>`, and byte sequences (`0xc3 0x28`)
  become `<hex>` (M49, M50, M51, M52). A template can therefore be shorter than
  it might be, never carry the first line of a value.
- The artifact is read twice (integrity, then restore); a changed digest between
  the passes is refused (M15).
- **Verification is against content:** restored table count against the dump's
  own `CREATE TABLE` count (M16, M33), optional sentinel tables (M09, M32), exact
  row counts (M34), row level security (M31), and the migration ledger head
  (reported, not asserted). Every boundary is tested at the boundary.
- **Receipts** are created exclusively (`O_EXCL`) and never overwrite (M14, M36),
  are readable by their owner only (M35), and record the operator label exactly
  as supplied (at most 80 printable characters: M37, M38).

### 6.2 First use: prove your machine

```bash
git fetch origin feature/ops-readiness && git worktree add ../bp-ops origin/feature/ops-readiness
cd ../bp-ops
node scripts/ops/restore-rehearsal.mjs --selftest        # fabricated data, gpg-encrypted, production-matching image
```

The self-test builds a synthetic database in the production-matching image
(`public.ecr.aws/supabase/postgres:17.6.1.054`, the build recorded in
`supabase/production-postgres-version`, a tracked copy of the CLI link's recorded build; the link state itself is untracked), dumps it with the exact flags of the
nightly workflow, encrypts it with a random passphrase, restores it into a second
container and verifies it. It should print `PASS` in a few seconds. If the
image is missing, pull it yourself or pass `--pull`.

### 6.3 Rehearse the real artifact

```bash
read -rs BP_BACKUP_PASSPHRASE && export BP_BACKUP_PASSPHRASE   # paste from the password manager; keeps it out of shell history
node scripts/ops/restore-rehearsal.mjs \
  --dump ~/secure/brightpath-backup-2026-09-11.sql.gz.gpg \
  --passphrase-env BP_BACKUP_PASSPHRASE \
  --sentinel tenants:1 --sentinel profiles:1 \
  --require-rls \
  --operator owner \
  --target-time 2026-10-07T12:00:00Z    # optional: the instant of loss to report an RPO against
```

Use the default image for the real artifact so the receipt says
`matches-production-image`; any other image is recorded as
`non-production-image`. For an age-encrypted artifact:
`--decrypt-with -- age -d -i /path/to/identity.txt` (the filter receives the
file on stdin and must write gzip to stdout). **The age path is not exercised by
this lane's tests** (age is not installed here); the gpg paths (symmetric and
public-key) are.

The rehearsal is stricter than the nightly job in two ways, on purpose. It
requires pg_dump's completion line in the last 10 lines (`trailer-missing`, exit
4): the job's own checks (valid gzip, header, 100 KiB, 100 tables) cannot tell a
whole dump from one cut short at a statement boundary, and the prepared workflow
adds the same check. If `db-backup-2026-09-11` reports `trailer-missing`, that
artifact is incomplete and it is the only off-platform copy: keep it, do not rely
on it, and say so before anything else is deleted. And it refuses a Docker daemon
that is not local (6.1); Docker Desktop, Colima and OrbStack use a local socket
and pass.

**Expect the first real run to fail with unexpected diagnostic classes.** The
fabricated dumps restore with zero diagnostics on the production-matching image,
but the real dump comes from a hosted, non-superuser role and may emit
statements the image rejects. Read each redacted class in the receipt, decide
whether it is harmless for a rehearsal, and accept it with a justification:

```bash
--accept-error 'role <q> does not exist::the rehearsal image lacks the legacy reader role, harmless here'
```

Accepted classes and their justifications are written into the receipt, so a
reviewer sees exactly what was waived. Do not accept a class you cannot explain.

### 6.4 What PASS means, and does not

PASS means: this artifact decrypts, is a complete gzip, is a pg_dump that ends
with pg_dump's own completion line (a dump cut short is refused even when it is
a valid gzip with every table), has at least the floor of tables, restores into
the production-matching engine with no unaccepted diagnostic, and the restored database has at least as many tables as
the dump declared plus whatever sentinels and counts you demanded. It does
**not** prove: that the restored data is *correct* (supply `--expect-counts`
taken from the source at backup time for that), that the application runs on
it, or that a hosted Supabase project can be restored (extensions, roles and
provider settings differ). The staging restore of `LB-31` covers the hosted side.

### 6.5 After a real restore (not a rehearsal)

1. **Revoke every BFF session before reopening.** A restored `bff_sessions`
   table holds provider refresh tokens that were rotated or revoked after the
   backup; using them triggers the provider's reuse detection and can revoke
   newer, legitimate sessions. The receipt's
   `verification.bff_nonterminal_sessions` says how many rows are affected. The
   per-user function exists (`public.bff_revoke_all(p_user uuid)` in migration
   `20260906020000`); the operator statement for all principals is
   `SELECT public.bff_revoke_all(user_id) FROM public.bff_session_principals;`
   (run as the table owner in the SQL editor; no operator HTTP endpoint exists
   yet, which is a gap against `AUTH-WEB-AC-009`, tracked in `OPERATIONAL_READINESS.md`).
2. Re-apply the provider quarantine of `docs/OWNER_ACTIONS.md` section 4 (Data
   API, Realtime, signups, private buckets) before any traffic.
3. Re-point `DATABASE_URL`/`DIRECT_URL` and every other environment name from
   the cutover runbook; do not copy values from the old project.
4. Reconcile `job_queue` (rows left `processing` are reclaimed by the drain's
   reaper) and the cron configuration (`RUNBOOKS/CRON_FAILURE.md`).
5. Run the contained-state and activated-state smoke checks of the cutover
   runbook, then record the drill (section 7.3).

### 6.6 Cadence

Rehearse: the first time after the artifact is preserved (LB-01); once per
repaired backup mechanism; before the staging cutover rehearsal (LB-31); before
the production cutover; then at least monthly during the observation window and
after every migration batch. The quarterly schedule in
`docs/deployment/DISASTER_RECOVERY.md` has produced no evidence anywhere in the
repository or CI history (Appendix C).

## 7. RTO and RPO evidence

### 7.1 Claims against what is demonstrated

| Quantity | Claimed or proposed | Demonstrated today [M] |
| --- | --- | --- |
| RPO | 24 h `[P]` (OWNER-OPS-001 option A; the owner mandate did not state a figure) | **26.41 days** since the last good dump (at 2026-10-07 12:00Z); worst gap since the first real dump (2026-06-10) 25.97 days; **no usable backup at all before that date** |
| RTO | 4 h `[P]` | **No restore has ever been rehearsed.** The tool's `selftest` takes about 3 s on fabricated data; that is a floor for the machine, not an estimate for the real database |
| Backup freshness monitor | none | none; the failures of 2026-09-12 onward were noticed only by reading the run list |

### 7.2 The receipt contract

Every rehearsal writes one JSON receipt. The fields are the contract; a unit test
fails if this table and the code disagree
(`docs/ops/BACKUP_AND_RESTORE.md lists exactly the contract fields`).

<!-- receipt-fields:start -->
| Field | Meaning |
| --- | --- |
| `artifact.ciphertext_bytes` | Size of the artifact as stored |
| `artifact.ciphertext_sha256` | SHA-256 of the artifact exactly as stored |
| `artifact.create_table_statements` | CREATE TABLE statements outside COPY data |
| `artifact.decrypt` | none, gpg or filter |
| `artifact.dump_at` | Instant the dump started, or null |
| `artifact.dump_at_source` | argument, marker, filename-date-assumed-00:00Z or unknown |
| `artifact.file_name` | Base name of the artifact (no directory) |
| `artifact.gz_bytes` | Size of the gzip stream after decryption |
| `artifact.header_present` | pg_dump header found in the first 20 lines |
| `artifact.sql_bytes` | Size of the decompressed SQL |
| `artifact.sql_sha256` | SHA-256 of the decompressed SQL |
| `artifact.trailer_present` | pg_dump completion line (-- PostgreSQL database dump complete) found in the last 10 lines |
| `cleanup.container_removed` | Removal of the target container was confirmed (false with --keep, or when it could not be confirmed: the run then fails with cleanup-failed) |
| `cleanup.kept_container` | Container name left running by --keep, else null |
| `failures[].code` | Stable failure code (see the failure table) |
| `failures[].message` | Short operator-facing reason; never contains data values |
| `floors.min_bytes` | Compressed-size floor applied |
| `floors.min_tables` | CREATE TABLE floor applied |
| `host.arch` | CPU architecture of the rehearsal host |
| `host.docker_endpoint` | Kind of Docker endpoint the dump was streamed to: local-socket, local-pipe, loopback-tcp, remote or unknown (never the address); remote and unknown need --allow-remote-docker |
| `host.docker_server` | Docker server version, or null when Docker was not reached |
| `host.node` | Node.js version running the tool |
| `host.platform` | Operating system of the rehearsal host |
| `measured.integrity_seconds` | Decrypt and integrity pass |
| `measured.provision_seconds` | Target start to ready |
| `measured.restore_seconds` | Restore pass |
| `measured.total_seconds` | Whole rehearsal; the rehearsal component of RTO, not the whole of it |
| `measured.verify_seconds` | Verification pass |
| `operator` | Operator label exactly as supplied, or null |
| `outcome` | PASS or FAIL |
| `restore.error_classes[].class` | Redacted message template (no data values) |
| `restore.error_classes[].count` | Occurrences |
| `restore.error_classes[].disposition` | accepted or unexpected |
| `restore.error_classes[].id` | Stable short id of the redacted class |
| `restore.error_classes[].justification` | Operator justification for an accepted class, else null |
| `restore.errors_total` | Number of ERROR/FATAL diagnostics |
| `restore.psql_exit_code` | Exit code of the restoring psql |
| `restore.unexpected_error_count` | Occurrences in classes that were not accepted |
| `rpo.dump_at` | Dump instant used |
| `rpo.observed_hours` | The same in hours, or null |
| `rpo.observed_seconds` | target_time minus dump_at in seconds, or null |
| `rpo.target_time` | Assumed instant of loss |
| `schema` | Receipt schema identifier and version |
| `target.image` | Image reference rehearsed against |
| `target.image_id` | Local image ID (content address) |
| `target.image_repo_digest` | Registry digest of the image, or null for a locally built image |
| `target.parity` | matches-production-image or non-production-image (the production image is the default) |
| `target.server_version` | PostgreSQL server version string of the target |
| `timeline.integrity_done_at` | Decrypt/gunzip/header/floor checks finished |
| `timeline.restore_done_at` | Restore finished |
| `timeline.started_at` | Run start |
| `timeline.target_ready_at` | Target accepted connections |
| `timeline.verify_done_at` | Verification finished |
| `tool.git_head` | Repository HEAD of the tool checkout, or null outside a checkout |
| `tool.name` | Tool name |
| `tool.version` | Tool version |
| `verification.bff_nonterminal_sessions` | ACTIVE/REFRESHING BFF sessions present in the restored data (must be revoked before reopening), or null when the table is absent |
| `verification.database_size_bytes` | Size of the restored database |
| `verification.expected_counts[].actual` | Rows found, or null when the table is missing |
| `verification.expected_counts[].expected` | Exact count supplied |
| `verification.expected_counts[].ok` | Exact match |
| `verification.expected_counts[].table` | schema.table checked |
| `verification.functions` | Functions in the requested schemas |
| `verification.ledger_head` | Highest supabase_migrations.schema_migrations version, or null |
| `verification.policies` | Policies in the requested schemas |
| `verification.rls_disabled_sample` | Up to 25 schema.table names without row level security |
| `verification.rls_disabled_tables` | Base tables without row level security in the requested schemas |
| `verification.rls_enabled_tables` | Base tables with row level security in the requested schemas |
| `verification.sentinels[].min_rows` | Required minimum rows |
| `verification.sentinels[].ok` | Sentinel satisfied |
| `verification.sentinels[].rows` | Rows found, or null when the table is missing |
| `verification.sentinels[].table` | schema.table checked |
| `verification.tables_by_schema` | Base table count per requested schema |
| `verification.tables_total` | Base tables in non-system schemas after restore |
<!-- receipt-fields:end -->

`measured.total_seconds` is the rehearsal component of RTO (decrypt, restore,
verify on this machine). The full recovery time also includes creating or
resuming the hosted project, re-pointing configuration and passing smoke
checks; record those in the drill record below.

Failure codes (`failures[].code`) and the exit status they imply:

| Code | Exit | Meaning |
| --- | ---: | --- |
| `decrypt-failed` | 4 | wrong passphrase or key, tampered or corrupt file, or the decryptor could not start |
| `gzip-invalid` | 4 | not a complete gzip stream (an encrypted file passed with `--decrypt none` lands here) |
| `integrity-failed` | 4 | the artifact could not be read |
| `header-missing` | 4 | no `PostgreSQL database dump` header in the first 20 lines |
| `trailer-missing` | 4 | no `-- PostgreSQL database dump complete` line in the last 10 lines: the dump is cut short (a killed `pg_dump`, a full disk) although it can be a valid gzip with a header and every table so far |
| `bytes-below-floor`, `tables-below-floor` | 4 | below the nightly workflow's floors |
| `artifact-changed` | 4 | the artifact differs between the two passes |
| `target-start-failed` | 3 | the container did not start or accept connections |
| `restore-process-failed` | 1 | psql failed or its input was interrupted |
| `restore-errors-unexpected` | 1 | diagnostics in classes that were not accepted |
| `tables-missing-after-restore`, `sentinel-failed`, `counts-mismatch`, `rls-disabled` | 1 | content verification failed |
| `verify-query-failed` | 1 | a verification query failed |
| `rpo-invalid` | 1 | the dump instant is later than the assumed loss time (a future marker, a wrong `--target-time` or `--dump-taken-at`, a clock far off): no recovery point is reported and nothing is restored |
| `cleanup-failed` | 1 | the target container could not be confirmed removed and may still hold the restored data in memory; the message and stderr name it and give `docker rm -f <name>` |
| `timeout` | 1 | the `--timeout-sec` budget was exceeded |
| `interrupted` | 130 | SIGINT or SIGTERM: the container was removed first (even with `--keep`) and the exit status is 130 whatever else failed |

Exit 2 is a usage error and exit 3 an environment problem (Docker, image or
gpg unavailable, or a Docker endpoint that is not local and was not allowed with
`--allow-remote-docker`); neither writes a receipt. A signal before the artifact
was read also writes none and exits 130.

### 7.3 The recovery drill record (the part no tool can measure)

Copy this into the evidence directory for every drill or real recovery. The
rehearsal receipt covers the machine-measured rows; the operator fills the rest.

| Field | Value |
| --- | --- |
| Drill or incident id, date, operator | |
| Scenario (paused project, deleted project, corrupted data, region outage) | |
| Backup used: file name, ciphertext sha256, dump instant, source | from the receipt |
| Decision to restore at (time) | |
| Hosted target created or resumed at (time) | |
| Quarantine applied at (time) | |
| Dump restored into the target at (time) | |
| BFF sessions revoked at (time) | |
| Environment re-pointed and redeployed at (time) | |
| Smoke checks passed at (time) | |
| School notified at (time) | |
| Measured RTO (decision to smoke pass) | |
| Measured RPO (last committed write lost to dump instant) | |
| Records the school reconciled from paper | |
| Deviations from this document, and the correction | |
| Rehearsal receipt reference (file name and sha256) | |

### 7.4 What counts as evidence

For `BP-GLOBAL-AC-010` and `OWNER-OPS-001`: at least one `PASS` receipt on the
production-matching image from a **real** artifact of the declared topology,
one hosted staging restore recorded in the drill table, and the heartbeat
history showing the nightly job green over the observation window. A receipt
from `--selftest` proves the tool and the machine, never a backup.

## Appendix A. Reproducing the CI audit (read-only)

```bash
gh run list --workflow=backup-database.yml --limit 400 \
  --json databaseId,conclusion,createdAt,event,headSha,startedAt,updatedAt
gh run view <run-id> --log-failed            # steps ran: shows the pg_dump line
gh api repos/MILTONADINA/BrightPath/check-runs/<job-id>/annotations   # never started: the billing or budget message
gh api repos/MILTONADINA/BrightPath/actions/secrets \
  --jq '.secrets[] | "\(.name) \(.created_at) \(.updated_at)"'          # names and timestamps only
gh api 'repos/MILTONADINA/BrightPath/actions/artifacts?name=db-backup-2026-09-11'
gh api repos/MILTONADINA/BrightPath/actions/variables --jq '.variables[].name'
```

A run that "started" has steps; one that did not has an empty `steps` list, no
runner and a duration of 2 to 11 seconds (all 66 measured). Logs older than about
90 days return HTTP 410; check-run annotations outlive them, which is how the
April and June episodes were classified.

## Appendix B. Mutation record for the tool

Each row: the guarded behavior was broken in the source by one textual edit, the
named test failed, the source was restored byte-identical and the same tests
passed (`INV-VERIFY-001`). `M01` to `M80` break the restore tool;
`S01` to `S06` break the target guard and the run-block rule of the prepared
workflows (`scripts/ops/staging-smoke-guard.test.mjs`). The harness is
`docs/ops/mutation-proof/run.py`; it refuses to start when the file it mutates has
uncommitted changes, restores each file before it reports, and with `--check`
verifies that every target text still occurs exactly once. It was run from a
scratch worktree so that nothing else could be committed while a mutation was
applied. The recorded output is
`docs/ops/mutation-proof/results-2026-10-07.jsonl`: **86 of 86 killed**, every
restored run green. `M01` to `M80` were recorded at commit `7c440cc00`; `S01` to
`S06` at commit `4f0fb0319`. Since the M run the only change to the tool or its
test is the wording of one failure message (commit `496a31003`: the interrupted
message no longer claims a removal it cannot know); `git diff 7c440cc00 HEAD --
scripts/ops/restore-rehearsal*.mjs` shows exactly that line. To repeat it:

```bash
python3 -B docs/ops/mutation-proof/run.py --check      # every target text still occurs once
python3 -B docs/ops/mutation-proof/run.py              # all 86, about an hour and a half
python3 -B docs/ops/mutation-proof/run.py M24-sigint-handler-removed S01-portal-origin-not-compared
```

An earlier version of this record (24 mutations) was published with section 6.1
saying "each has a test and a recorded mutation"; an independent review then
applied 20 mutations of its own and seven survived, five of them against
guarantees listed there. `M25` to `M38` are those survivors and their siblings,
and `M70` replaced an equivalent mutation (a redundant stop check made the
guard it disabled unobservable) by removing the redundancy.

| # | Mutation | Guarded behavior | First failing test in the mutated run | Result |
| --- | --- | --- | --- | --- |
| M01 | Target container started with a bridge network | isolation: no network | a clean restore passes, delivers every byte, isolates the target and cleans up | killed; restored run green |
| M02 | Child processes receive the caller's whole environment | environment allowlist | the caller environment never reaches docker | killed; restored run green |
| M03 | Double-quoted spans are left in diagnostics | redaction of data values | no data value survives redaction | killed; restored run green |
| M04 | pg_dump header is not required | artifact is a pg_dump | a missing header or a missing completion trailer each fail on their own | killed; restored run green |
| M05 | Compressed-size floor is not applied | nightly byte floor | exactly the floor passes, one under fails, as in the nightly job | killed; restored run green |
| M06 | CREATE TABLE floor is not applied | nightly table floor | exactly the floor passes, one under fails, as in the nightly job | killed; restored run green |
| M07 | A target starts even when integrity failed | fail closed before any target | artifact integrity failures stop before any target exists | killed; restored run green |
| M08 | Container is left behind on exit | cleanup | a clean restore passes, delivers every byte, isolates the target and cleans up | killed; restored run green |
| M09 | Sentinel comparison always true | content verification | each failure class is detected from content | killed; restored run green |
| M10 | COPY data rows are scanned as DDL | accurate table count | counts DDL outside COPY data, finds header and marker, hashes the bytes | killed; restored run green |
| M11 | Every diagnostic class is auto-accepted | unaccepted errors fail | long messages are bounded and classification honours accepted patterns | killed; restored run green |
| M12 | --passphrase-env accepts any string | no secret on argv | refuses malformed input without echoing values | killed; restored run green |
| M13 | Decryptor exit status ignored | tamper and wrong-key detection | artifact integrity failures stop before any target exists | killed; restored run green |
| M14 | Existing receipt path not refused | receipts never overwritten | receipts are never overwritten and usage errors exit 2 | killed; restored run green |
| M15 | Digest comparison between passes removed | artifact stable across passes | an artifact that changes between the integrity pass and the restore pass is refused | killed; restored run green |
| M16 | Restored-table count not compared with the dump | content verification | each failure class is detected from content | killed; restored run green |
| M17 | Integrity failures exit 1 instead of 4 | exit-code contract | artifact integrity failures stop before any target exists | killed; restored run green |
| M18 | Time budget overrun not reported | timeout | a stuck restore is killed at the time budget and the container is removed | killed; restored run green |
| M19 | psql error verbosity left at default | DETAIL lines suppressed at source | a clean restore passes, delivers every byte, isolates the target and cleans up | killed; restored run green |
| M20 | Data directory not on tmpfs | no data on the host disk | a clean restore passes, delivers every byte, isolates the target and cleans up | killed; restored run green |
| M21 | psql receives no stdin | every byte is restored | a clean restore passes, delivers every byte, isolates the target and cleans up | killed; restored run green |
| M22 | Default byte floor lowered to 1024 | parity with the nightly workflow | defaults carry the production floors of the nightly workflow | killed; restored run green |
| M23 | Default image tag changed | parity with supabase/production-postgres-version | the default image is the production Postgres build recorded in that file | killed; restored run green |
| M24 | SIGINT and SIGTERM handlers removed | a signal removes the container and exits 130 | SIGINT stops the rehearsal, removes the container and exits 130 | killed; restored run green |
| M25 | gpg started with `--passphrase <value>` instead of `--passphrase-fd 3` | no passphrase in argv | gpg gets the passphrase on fd 3 only, and gpg and a decrypt filter get an allowlisted environment | killed; restored run green |
| M26 | gpg receives the caller's whole environment | environment allowlist (gpg) | gpg gets the passphrase on fd 3 only, and gpg and a decrypt filter get an allowlisted environment | killed; restored run green |
| M27 | a `--decrypt-with` filter receives the caller's whole environment | environment allowlist (filter) | gpg gets the passphrase on fd 3 only, and gpg and a decrypt filter get an allowlisted environment | killed; restored run green |
| M28 | `remove()` reports success without trusting `docker ps` | removal is confirmed | a container that cannot be confirmed removed fails the run and is named on stderr and in the receipt | killed; restored run green |
| M29 | a container that could not be removed is not a failure | `cleanup-failed` | a container that cannot be confirmed removed fails the run and is named on stderr and in the receipt | killed; restored run green |
| M30 | no stderr warning naming the leftover container | fail-loud cleanup | a container that cannot be confirmed removed fails the run and is named on stderr and in the receipt | killed; restored run green |
| M31 | RLS check `> 0` becomes `> 1` | one table without RLS fails `--require-rls` | every boundary is decided exactly: one table without RLS, a sentinel at its minimum, a count at the declared number | killed; restored run green |
| M32 | sentinel `>=` becomes `>` | a sentinel at exactly its minimum passes | every boundary is decided exactly: one table without RLS, a sentinel at its minimum, a count at the declared number | killed; restored run green |
| M33 | declared-table check `<` becomes `<=` | as many restored tables as declared is complete | every boundary is decided exactly: one table without RLS, a sentinel at its minimum, a count at the declared number | killed; restored run green |
| M34 | exact counts always compare equal | `--expect-counts` is compared | each failure class is detected from content | killed; restored run green |
| M35 | receipt file mode 0600 becomes 0666 | receipt readable by its owner only | a receipt is created exclusively, readable by its owner only, and never overwritten | killed; restored run green |
| M36 | receipt opened without `O_EXCL` | receipts never overwrite | a receipt is created exclusively, readable by its owner only, and never overwritten | killed; restored run green |
| M37 | control characters allowed in `--operator` | operator label is printable | refuses malformed input without echoing values | killed; restored run green |
| M38 | `--operator` length limit 80 becomes 81 | operator label at most 80 characters | refuses malformed input without echoing values | killed; restored run green |
| M39 | byte floor `<` becomes `<=` | exactly the floor passes, as in the nightly job | exactly the floor passes, one under fails, as in the nightly job | killed; restored run green |
| M40 | table floor `<` becomes `<=` | exactly the floor passes, as in the nightly job | exactly the floor passes, one under fails, as in the nightly job | killed; restored run green |
| M41 | the completion line is never recognised | dump completeness (trailer) | counts DDL outside COPY data, finds header and marker, hashes the bytes | killed; restored run green |
| M42 | the trailer window widened from 10 to 1000 lines | the completion line must be near the end | the completion trailer must be one of the last 10 lines and outside COPY data | killed; restored run green |
| M43 | a missing completion line does not fail the artifact | `trailer-missing` | a missing header or a missing completion trailer each fail on their own | killed; restored run green |
| M44 | `trailer-missing` is not an integrity code | trailer failure exits 4 | artifact integrity failures stop before any target exists | killed; restored run green |
| M45 | gunzip tolerates a truncated stream | a truncated gzip is detected | gzip errors are classified, valid streams report sizes | killed; restored run green |
| M46 | a negative recovery point is reported as zero | RPO is never reported for a later dump | a dump later than the assumed loss time has no recovery point, not a recovery point of zero | killed; restored run green |
| M47 | `rpo-invalid` is not recorded | an invalid RPO fails the run | a dump later than the assumed loss time fails with rpo-invalid before any target starts | killed; restored run green |
| M48 | `--target-time` before `--dump-taken-at` accepted | reversed instants are a usage error | refuses malformed input without echoing values | killed; restored run green |
| M49 | the fail-closed cut of redaction removed | no first line of a multi-line value | a value that spans lines, hides in a byte sequence or confuses the quote matcher is cut, not leaked | killed; restored run green |
| M50 | byte sequences (`0xc3 0x28`) not masked | no data bytes in a template | a value that spans lines, hides in a byte sequence or confuses the quote matcher is cut, not leaked | killed; restored run green |
| M51 | a doubled quote does not trigger the cut | quote matcher confusion is cut | a value that spans lines, hides in a byte sequence or confuses the quote matcher is cut, not leaked | killed; restored run green |
| M52 | an unterminated `Key (...)=(` does not trigger the cut | no multi-line key value | a value that spans lines, hides in a byte sequence or confuses the quote matcher is cut, not leaked | killed; restored run green |
| M53 | single-quoted spans not redacted | redaction of literals | no data value survives redaction | killed; restored run green |
| M54 | a remote Docker endpoint is accepted | dump goes only to a local daemon | a Docker endpoint that is not local is refused before the dump is read, unless the operator allows it | killed; restored run green |
| M55 | `--allow-remote-docker` ignored | explicit consent for a remote daemon | a Docker endpoint that is not local is refused before the dump is read, unless the operator allows it | killed; restored run green |
| M56 | any `tcp://` host counts as loopback | endpoint classification | only a local socket, a named pipe or a loopback address counts as local | killed; restored run green |
| M57 | the self-test skips the endpoint check | self-test obeys the same rule | a Docker endpoint that is not local is refused before the dump is read, unless the operator allows it | killed; restored run green |
| M58 | the signal latch is never set | a signal stops the run | SIGINT while the target is still starting stops at once, never restores, and removes it even with --keep | killed; restored run green |
| M59 | the stop guard never refuses | no new child after a signal | SIGINT while the target is still starting stops at once, never restores, and removes it even with --keep | killed; restored run green |
| M60 | cleanup commands are subject to the stop guard | the container is still removed after a signal | SIGINT while the target is still starting stops at once, never restores, and removes it even with --keep | killed; restored run green |
| M61 | `--keep` honoured on interrupt | an interrupted run removes its container | SIGINT while the target is still starting stops at once, never restores, and removes it even with --keep | killed; restored run green |
| M62 | removal attempted once | removal is retried | a container that cannot be confirmed removed fails the run and is named on stderr and in the receipt | killed; restored run green |
| M63 | cleanup only when the target became ready | removal by the name chosen before `docker run` | a docker run that fails is an environment error (exit 3) and the chosen name is still removed | killed; restored run green |
| M64 | signal handlers fire once (`process.once`) | a second signal during cleanup is absorbed | a second signal during cleanup does not end the process before the container is removed | killed; restored run green |
| M65 | `target-start-failed` is not an environment error | exit 3 for a target that did not start | a docker run that fails is an environment error (exit 3) and the chosen name is still removed | killed; restored run green |
| M66 | a published port added to `docker run` | no published port | a clean restore passes, delivers every byte, isolates the target and cleans up | killed; restored run green |
| M67 | a host bind mount added to `docker run` | no host mount | a clean restore passes, delivers every byte, isolates the target and cleans up | killed; restored run green |
| M68 | `DATABASE_URL` added to the environment allowlist | no database variable reaches a child | docs/ops/BACKUP_AND_RESTORE.md names exactly the variables the code lets through | killed; restored run green |
| M69 | an interrupted run keeps its ordinary exit code | exit 130 | SIGINT stops the rehearsal, removes the container and exits 130 | killed; restored run green |
| M70 | `runCommand` spawns after a signal | no verification query after a signal | SIGINT stops the rehearsal, removes the container and exits 130 | killed; restored run green |
| M71 | psql stdout not discarded (`-o`) | no restored data in the tool's output | a clean restore passes, delivers every byte, isolates the target and cleans up | killed; restored run green |
| M72 | psql `SHOW_CONTEXT=always` | CONTEXT lines suppressed at source | a clean restore passes, delivers every byte, isolates the target and cleans up | killed; restored run green |
| M73 | `--expect-counts` file not validated | a bad counts file is a usage error | an --expect-counts file that is not a JSON object of non-negative integers is a usage error | killed; restored run green |
| M74 | any image reported as the production image | `non-production-image` parity | options reach the run: image parity, tmpfs size, operator label, --json and exact counts from a file | killed; restored run green |
| M75 | operator label not recorded | receipt carries the operator | options reach the run: image parity, tmpfs size, operator label, --json and exact counts from a file | killed; restored run green |
| M76 | `--json` prints no receipt | `--json` output | options reach the run: image parity, tmpfs size, operator label, --json and exact counts from a file | killed; restored run green |
| M77 | `--tmpfs-size` ignored | the data directory size reaches docker | options reach the run: image parity, tmpfs size, operator label, --json and exact counts from a file | killed; restored run green |
| M78 | `--timeout-sec` lower bound dropped | bounds on the time budget | refuses malformed input without echoing values | killed; restored run green |
| M79 | a repeated value flag accepted | a flag given twice is refused | refuses malformed input without echoing values | killed; restored run green |
| M80 | psql connection failure ignored when psql exits 0 | `restore-process-failed` | a psql that reports a connection failure fails the run even when it exits 0 | killed; restored run green |
| S01 | portal origin not compared with the owner's variable (staging smoke guard) | secrets go only to the owner's portal origin | a valid vercel.app origin of someone else is refused for the portal, before anything is exported | killed; restored run green |
| S02 | backend origin not compared with the owner's variable | secrets go only to the owner's backend origin | a valid vercel.app origin of someone else is refused for the backend | killed; restored run green |
| S03 | an unset variable defaults to the dispatcher's input | an unset variable fails closed | an unset or empty owner variable fails closed, naming the variable | killed; restored run green |
| S04 | the backend variable is not normalized | the owner's variable must be an exact origin | the same origins pass whatever their spelling: case, trailing slash | killed; restored run green |
| S05 | a secret exposed to every step (job-level env) | each secret only in the step that sends it | no secret is exposed to the guard step or to the whole job, and nothing is sent before the guard | killed; restored run green |
| S06 | a repository script path named in a run block | the prepared workflows pass the traceability gate together | the prepared workflows name no repository script in a run block except the one they execute | killed; restored run green |

## Appendix C. Corrections to `docs/deployment/DISASTER_RECOVERY.md`

That file is not edited here (it is outside this lane's write set); these are the
claims a reader should not rely on until it is.

| Claim in that document | Correction |
| --- | --- |
| "Use the direct connection string (not the pooler) for pg_dump. The pooler (PgBouncer) does not support the extended query protocol." | The workflow produced backups from 2026-06-10 to 2026-09-11 through the **session-mode** pooler on port 5432. Supabase's connection guide says direct connections are IPv6 unless the project has the IPv4 add-on and recommends the shared pooler for IPv4-only networks such as GitHub Actions runners. Use the *Session pooler* string from the Connect dialog; never the transaction pooler (6543) for `pg_dump` |
| "Pro plan includes 7-day point-in-time recovery" (retention section) | Pro includes seven **daily backups**; point-in-time recovery is a paid add-on |
| "Perform this test every quarter" | No receipt of any restore test exists in the repository or CI history. Section 6 replaces it |
| `psql "$DATABASE_URL" < file.sql` as the restore example | With `--clean --if-exists` this **drops and recreates objects in whatever database `DATABASE_URL` names**. Never use it against a live project; restore into a throwaway target first. A plain dump from PostgreSQL 17.6 or later contains `\restrict` meta-commands, so the restoring `psql` must be 17.6 or later |
| GitHub Actions artifacts, 30 days | The 07-11 quota failure shows 30 days does not fit a free account (5.3) |
