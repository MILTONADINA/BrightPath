# OPS-BACKUP-001 — The production Supabase project and the nightly backup repair

| Field | Value |
| --- | --- |
| Decision IDs | Census LB-01 (time-critical), LB-32; `BP-GLOBAL-AC-010`; sibling of `OWNER-OPS-001` (on `origin/feature/release-profile`) |
| Accountable | Product and operations owner (the owner) |
| Status | OPEN. Step 0 is not a decision: do it first |
| Unblocks | LB-31 (Supabase cutover plan), LB-32 evidence, the first real restore receipt |
| Needed by | Step 0 by **2026-10-10 21:17 CDT**; the answer before staging planning (about 2026-11-14) |

## Step 0 (not a decision, owner-only)

Preserve `db-backup-2026-09-11` and read the project status in the dashboard:
`docs/ops/BACKUP_AND_RESTORE.md` sections 2.2 and 3. Both are read-only or local.

## Question

What do we do with the production project `goyccjlekcczyyjipcqx`, whose pooler has
refused every nightly backup connection since 2026-09-12?

## Facts

- Last good dump: 2026-09-11 (run `34553983999`). 20 runs since have failed at
  `pg_dump` with `(ENOTFOUND) tenant/user ... not found`; the credential was never
  edited (`DATABASE_URL` created and last updated 2026-06-10). Paying GitHub
  does not fix this. A further 66 runs over six episodes never started because of
  GitHub billing or an Actions budget.
- The cause is a paused or removed project or a moved pooler host. It is not
  knowable from CI. The dashboard shows which, in minutes.
- A paused Free-plan project can be restored for a limited window. Supabase's
  pages disagree on its length (90 days, or one year); **the dashboard banner is
  authoritative**. If the project paused around 2026-09-12 and 90 days applies,
  the window ends about 2026-12-11, a day before the 2026-12-12 cutover target.
  Paid-plan projects cannot be paused.
- Resuming the project exposes it: per `docs/OWNER_ACTIONS.md` section 4 (measured
  2026-08-20) the April blanket PostgREST grants are live until the provider
  quarantine and the migration queue are applied. Resume and quarantine are one
  action.
- The dump does not contain Storage objects, Auth settings, Vault secrets or
  Edge secrets (`BACKUP_AND_RESTORE.md` section 4). The first-school profile
  enables no uploads.
- Owner policy of 2026-09-29: no live Supabase until development and testing are
  complete; mandate D3.3: staging about 2026-11-28, production about 2026-12-12.

## Options

| Option | Consequence | Cost |
| --- | --- | --- |
| **A. Repair the existing project now.** Resume if paused, apply the quarantine in the same session, put the Session pooler string into the secret, run the workflow, rehearse the new artifact | Nightly backups resume; keeps the project reference, Storage objects and settings. The project is live again (exposure minutes if quarantine follows immediately). A Free project pauses again after about a week idle unless upgraded | About an hour of owner time; plan upgrade is LB-28 |
| **B. Leave it paused.** Keep only the encrypted LB-01 copy; record the dashboard deadline; use the project for LB-31 only if the deadline is safely after the cutover, else fresh bootstrap | No cost, no exposure, no live Supabase (matches the owner policy). No new backups, which loses nothing while the platform serves nobody. Risk: the restore window closes | $0 |
| C. Treat it as abandoned. Create the production project at LB-28 time and bootstrap from the artifact plus the migration queue | New reference: environment, OAuth redirect URIs (`docs/OWNER_OAUTH_SETUP.md`) and the CLI link change. Clean quarantined start. Anything written after 2026-09-11 is lost | Project cost from LB-28 |

## Recommendation

**Option B**, with a written calendar entry for the dashboard deadline, and
**switch to A** if that deadline falls within 30 days of 2026-12-12 or the
dashboard shows data worth keeping. If the project is not listed, Option C by
necessity. B respects the standing cost policy, adds no exposure and loses no
evidence, because step 0 already holds the only copy that matters.

## Until decided

No nightly backup exists. The encrypted LB-01 artifact is the only copy, and
`BP-GLOBAL-AC-010` stays open. No production claim.

## How to answer

"Backup repair: Option B (restore deadline in the banner: _date_)" or A or C.
Attach the dashboard screenshot.
