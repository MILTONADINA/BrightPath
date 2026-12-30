# b1229 cloud join: wave j migration renames

> CLOUD FORM (CTO, 2026-12-29). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> CONTINUE the existing branch `feature/cloud-wave-j-fix2-20261222` (accepted head `d11e9ef245`; `git rev-parse --short=10 HEAD` must print it,
> otherwise stop and report). Push only that branch; no amend, rebase or force; open no pull request. Call no MCP tool.

A short rename and join session. Nothing else by hand.

1. Rename the piece's four migrations, in their existing order, to these numbers (issued by the CTO), keeping each descriptive suffix and the
   file bytes unchanged (`git mv`):
   - `20261222104000_admission_policy_publication.sql` -> `20261229203100_...`
   - `20261222181000_admission_publication_provenance.sql` -> `20261229203200_...`
   - `20261223060300_admission_publication_authorship.sql` -> `20261229203300_...`
   - `20261223060301_admission_publication_authorship_purpose_set.sql` -> `20261229203400_...`
2. Every citation of the old names or numbers follows: review declarations by their generator, filename constants, allowlist rows (renamed, never
   added), replay baselines, docs outside `docs/evidence`.
3. `git fetch origin dev` and merge the CURRENT `origin/dev` (plain merge). Generated files only by their generators. A conflict in a
   hand-written file means STOP and report it.
4. Run and paste the last lines: the migration order check, every command of the step "Detector self-tests" in
   `.github/workflows/gate-integrity.yml`, and sections `[36]` `[43]` `[44]`.
5. Prove the renames: `git diff -M100% --summary d11e9ef245 HEAD -- supabase/migrations` for the four files, or equal `git hash-object` values.
6. Append to `docs/evidence/cloud-reports/b1229-fix-wave-j-fix2-report.json` (or add a report beside it), commit and push.

Your final message is one line starting with DONE or PARTIAL, with the full pushed head.
