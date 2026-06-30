# Secret Rotation & Git-History Purge Runbook

Status as of 2026-06-04. This documents the credential-leak response and the
**verified, ready-to-run** history-purge recipe. The purge's force-push step is
intentionally left for a deliberate maintainer run (see "Why not already done").

## What leaked (gitleaks, full history — 189 findings)

Distinct real credentials (everything else was public keys, placeholders, test
fixtures, or `.next/` build artifacts):

| Credential | Where | Status |
|------------|-------|--------|
| Supabase `service_role` JWT (3 variants, 10-yr exp) | `scripts/fix_user_roles.ts`, `backend/fix_user_roles.mjs`, `scripts/*.mjs`, `seed-local-database.js`, etc. | **DISABLED** — verified HTTP 401 |
| Supabase `sb_secret_N7UN…` (new-system secret) | `docs/archive/ENV-LOCAL-UPDATE.md`, `scripts/update-env-local.ps1` | **DISABLED** — verified HTTP 401 |
| `sk_live_1234567890…` / `sk_live_xxxxx…` | `STYLEGUIDE.md`, `.env.vercel.example` | **Placeholders** (not real) |

Public-by-design (NOT secrets, left as-is): Supabase anon + `sb_publishable_`
keys; Stripe `pk_` publishable keys.

## Done ✅

1. **Legacy Supabase keys disabled** (dashboard) — old `service_role` JWT now
   returns 401 (independently verified by replaying the token from history).
2. **New `sb_secret_` key** wired into `backend/.env` and **Vercel Production**
   (`brightpath-backend` project); old value removed.
3. **Prod redeployed** with the new key — `brightpath-backend-delta.vercel.app`
   `/api/v1/health` → 200.
4. **gitleaks CI gate** added (`.gitleaks.toml` + `.github/workflows/gitleaks.yml`)
   — blocks new secrets in PR/push diffs.
5. **History scrub proven** on a throwaway clone: the 4 real credentials → 0
   occurrences after rewrite; full backup bundle at `/Users/milto/Projects/bp-prescrub-backup.bundle`.

## Why not already force-pushed

- Every leaked credential is **already revoked** → no active exposure.
- The audit work sits on an **unpushed** branch and pushes are parked
  ("come back when I pay" — CI quota). Force-pushing `origin/main` now would
  rewrite public history mid-flight and trip the parked CI.
- It is irreversible on the remote. Run it deliberately, once, when pushing.

## The purge recipe (verified — run when ready to push)

Run from a **fresh mirror clone**, not your working repo. Requires
`git-filter-repo` (already installed).

```bash
# 0. Backup already exists: /Users/milto/Projects/bp-prescrub-backup.bundle  (restore: git clone <bundle>)

# 1. Regenerate the scrub list (real secrets only) — or reuse .audit/.replacements.txt
gitleaks detect --source . --report-format json --report-path /tmp/gl.json --log-level error
#    keep ONLY service_role JWTs (decode role) + sb_secret_*  → /tmp/replacements.txt
#    as:  <secret-value>==>***REMOVED-SECRET***   (one per line)
#    (the verified list from 2026-06-04 is in .audit/.replacements.txt, gitignored)

# 2. Mirror-clone and scrub ALL refs (main + branches)
git clone --mirror git@github.com:<owner>/<repo>.git bp-mirror.git
cd bp-mirror.git
git filter-repo --replace-text /tmp/replacements.txt --force

# 3. Verify clean
gitleaks detect --no-banner --redact   # 0 service_role / sb_secret findings

# 4. Force-push the rewritten refs (IRREVERSIBLE on the remote)
git push --force --mirror
```

After force-push: every collaborator must re-clone (SHAs changed). Then delete
the backup bundle and `.audit/.replacements.txt` (both contain the dead-but-real
values).

## Residual hardening (optional)

- `apps/marketing/.next/` build output was committed in history (per-build
  signing keys — low sensitivity). Consider `git filter-repo --path
  apps/marketing/.next --invert-paths` in the same pass to drop the bloat.
- Dependabot already opened bumps for `gitleaks-action` and `trufflehog` — merge
  them to keep the scanner current.
