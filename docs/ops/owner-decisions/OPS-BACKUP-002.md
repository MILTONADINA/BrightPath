# OPS-BACKUP-002 — Backup policy: encryption, key custody, retention, off-GitHub copy, heartbeat

| Field | Value |
| --- | --- |
| Decision IDs | Census LB-32; `BP-GLOBAL-AC-010`, `BP-GLOBAL-AC-007`; ADR-005 decision 3 (secret-bearing data class); sibling of `OWNER-OPS-001` |
| Accountable | Product, security and operations owner (the owner); retention needs counsel (census LB-08) |
| Status | OPEN |
| Unblocks | The prepared workflow edit (`docs/ops/pending-bound-edits/`), a defensible RPO claim, LB-08's backup-treatment line |
| Needed by | Before any real school or learner record enters a database that the backup covers |

## Question

How is the database backed up so that a loss is bounded, a stolen copy is
useless, and a silent stop is noticed within a day?

## Facts

- The nightly dump is plaintext in a GitHub artifact (`backup-database.yml`).
  It holds the Supabase `auth` schema (password hashes, refresh tokens) and
  personal data, and after D3-SESSION it holds BFF session ciphertext.
- 66 runs never started and 20 failed at the database, and nothing alerted anyone; the
  failures were found by reading the run list. Only an external dead-man's switch
  catches a job that does not run.
- 30 days of 26.6 MB artifacts exceeded the artifact quota on 2026-07-11;
  14 days is about 372 MB (`BACKUP_AND_RESTORE.md` 5.3).
- Supabase Pro keeps seven daily backups; point-in-time recovery is a paid add-on
  that also requires a Small compute add-on (Supabase backups page, read
  2026-10-07; June 2026 snapshot in `docs/LAUNCH_REQUIREMENTS_AND_BUDGET.md`;
  verify at purchase). Their backups exclude Storage objects.
- Proposed by `OWNER-OPS-001` option A: RPO 24 h, RTO 4 h, school keeps paper
  registers and receipt books for the first four weeks.
- CI must be able to encrypt without being able to decrypt: public-key
  encryption (gpg) puts only the public key in GitHub. Losing the private key
  loses every backup, so its custody is the real decision.

## Options

| Option | Consequence | Cost (owner verifies) |
| --- | --- | --- |
| **A. Encrypted nightly dump + heartbeat + off-GitHub weekly copy.** gpg public key in an Actions variable; artifacts kept 14 days; a heartbeat service alerts after 26 hours without a success ping; the newest artifact is pulled weekly to the owner's encrypted offline storage; private key in the password manager **and** one sealed offline copy (paper or disk) in a second location; restore rehearsal monthly | RPO 24 h claimable only while the heartbeat is green; the claim is withdrawn the moment it is not. Key loss is recoverable from the sealed copy | $0 plus a heartbeat service's free tier and storage the owner already has |
| B. A plus Supabase point-in-time recovery on production | Recovery point of minutes for the live database; the logical dump remains the portable copy. Supabase documents that PITR also needs a Small compute add-on, and that restoring a project makes it inaccessible during the restore | Add-on of about $100 per month for 7 days of retention (their page), plus the compute add-on |
| C. A with a second recipient key held by a named second person | Survives the owner being unavailable; real separation of duties for restore | The second person's trust and time |
| D. Keep plaintext artifacts | Not acceptable once any real record or session ciphertext exists | $0 |

## Recommendation

**Option A**, reviewed again when paper registers stop (then add B) and when a
second operator exists (then add C). Choose the heartbeat provider by what it
receives: a success ping carries no personal data, so it is not a data
subprocessor, but the URL is a secret capability and belongs in a secret.

## Until decided

The nightly job stays as it is: plaintext, unmonitored, failing. **No real school
or learner data may be loaded into any database it covers** until the
encrypted, monitored backup is live and one receipt from a real artifact exists.

## How to answer

"Backups: Option A; heartbeat provider _name_; private key custody _where_."
