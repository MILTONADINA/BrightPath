# b86 cloud verification: J101 criteria repair (permission code, wanted now)

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `fix/j101-criteria-20261223`, NOT the base the rules file names. `git rev-parse HEAD` must print `417110da61` (short form); otherwise
> stop and report. Deliver ONE new branch `feature/cloud-verify-j101-criteria-20261222` cut from that head, holding ONLY
> `docs/evidence/cloud-verify-j101-criteria-report.json`; push only that branch; open no pull request; merge nothing. Call no MCP tool.

You are an independent, READ-ONLY verifier. Judge the diff against `origin/dev`: thesis results and examiner appointments are counted per
project within the tenant; the time zone fallback; the research guard and two controller lines copied from commit `05090f41c1`.

Each with its own line in `criteria`:
1. Tenant and school scope of EVERY read and EVERY write in the diff (file and line).
2. "Results count across schools of the tenant": can it show one school's staff another school's thesis data (names, marks, counts,
   dates, examiners)? Answer yes or no with the path.
3. A role name grants nothing; an unbound or failing source refuses.
4. The piece's spec tests pass (one file per command).

Report `verdict` (ACCEPT or FIX), `head`, `criteria`, `findings` (only HIGH or CRITICAL, or a tenant or school boundary, or a sign-in or
permission bypass, or money), `follow_ups`, `not_done`. Your final message starts with the verdict line.

PROTECTED PATHS (CTO 08:2x): commit nothing under `docs/product/release-profiles/` or `docs/product/receipts/` and nothing in `docs/product/PRODUCT_REQUIREMENT_REGISTER.csv`. The one exception is the generated `docs/product/receipts/PROFILE-R2-PER-ID-TRACEABILITY.md`, written only by `scripts/profile-r2-per-id-traceability.mjs --write`.
