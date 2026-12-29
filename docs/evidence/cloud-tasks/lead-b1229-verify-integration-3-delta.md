# b1229 cloud delta look: integration 3 (a gate change plus permission code)

> CLOUD FORM (CTO, 2026-12-29). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base: `feature/q-integration-3-20261223` at `51204ad319` (contains dev `fe0c5f2ae0`); if the branch moved, cut your branch at `51204ad319` on a
> clean tree. Deliver ONE new branch `feature/cloud-verify-integration-3-delta-51204a-20261222` holding ONLY
> `docs/evidence/cloud-verify-integration-3-delta-51204a-report.json`; push only that branch; open no pull request; merge nothing. Call no MCP tool.

You are an independent, READ-ONLY verifier. The content was ACCEPTED at `7321f0d43e`: read ONLY what changed since.

JUDGE, each its own line in `criteria`, with file and line:
A. THE GATE CHANGE (ordered, ledger BM-201): `scripts/lib/wire-contract-inventory.mjs` (reviewed renames), `scripts/check-wire-contract-roundtrip.mjs`,
   new `scripts/wire-contract-renames.json` (one entry: `progression_policy_intents.answered_effective_to` published as `effective_to`), its test file
   (7 new cases), one sentence in clause INV-VERIFY-078. Does a rename entry count ONLY when the same evidence the check demands for a plain column
   holds for the published property (a reached controller handler's response DTO declares it AND that handler's service class reaches the model)?
   Try to make the check pass, on a scratch copy, with: a property no DTO declares; a model the service does not reach; a column that does not
   exist; two entries for one column; an entry without reason, ledger or review file; a column also mapped by its own name. Can `--update` or
   `--write` grow the unmapped list or lower a floor? Is anything about gate `[93]` weaker than on dev?
B. `ProgressionPolicyVersionsService.recordedIntent`: the intents read moved from a helper into the service class and is passed to `policyEffect`
   as `recorded`. Is the predicate the same (tenant, school, intent key)? Can it now read another tenant's or school's intent, or replay an answer
   for a different actor?
C. THE MERGE RESOLUTIONS: both sides kept in `scope-class.helper.ts`, `separation-of-duty.census.spec.ts`, `release-catalogue-fr-007.spec.ts`,
   `release-catalogue.entries.ts`, the G3.3 census specs and G5.5; the migration row-security allowlist is a union of 128 entries with a new sha: is
   it exactly the union, with no entry neither parent had?
D. FOUR EXTRAS: six migrations renamed 215400, 215500, 215600, 224200, 224300, 224400 to 230200 through 230700 with no SQL change (check by content
   hash against the parents; the first differs from other branches' copies in 4 comment lines only: note it, it is known);
   `catalogue-shell-own.http.spec.ts` now asserts the grant port is NOT asked on an impersonated read: is that dev's own rule (BM-100) or a weakened
   assertion; two lint fixes; the release-artifact-http-census typed pin 173 to 181: is it the measured value?

The report has top-level `verdict` (ACCEPT or FIX) and `head`, then `criteria`, `findings`, `follow_ups`, `not_done`. A HIGH finding: commit and push
the report at once, then go on. Your final message is one line starting with the verdict.
