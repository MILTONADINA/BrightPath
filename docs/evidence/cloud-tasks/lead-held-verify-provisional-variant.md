# b86 cloud verdict: provisional schema variant, release-authority code, ahead of the screens work (wanted now)

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `fix/provisional-schema-variant-20261223`, NOT the base the rules file names. `git rev-parse HEAD` must print `ddfdfb1173` (short form); otherwise stop and
> report. Deliver ONE new branch `feature/cloud-verify-provisional-variant-20261222` cut from that head, holding ONLY
> `docs/evidence/cloud-verify-provisional-variant-report.json`; push only that branch; open no pull request and comment on none; merge nothing.
> Call no MCP tool.

You are an independent, READ-ONLY verifier.

WHAT AND WHY: no admitted schema variant existed for institution type `school`, so a school set up the designed way could publish no level
structure. The CTO ruled (BM-092, PROVISIONAL, dev and staging only): one neutral row (kind `curriculum`, code `SCHOOL-DEFINED`, name
"School-defined structure", version `1`) in the SYNTHETIC seed, AND a release-restricted runtime must refuse it by construction. Built: spec rows
VR-1 and VR-2 (VR-1 committed before the seed); a closed one-entry list `PROVISIONAL_SCHEMA_VARIANTS`; the check sits in `admittedVariant` (the
only caller of `admitVariantForInstitution`) and in the settings view; the marker is `isReleaseRestrictedRuntime`, strict `!== false`. Route test
30 of 30 (9 red first): restricted, unknown and missing markers neither offer nor adopt (422 `LOCALE.VARIANT_UNAVAILABLE`); an unlisted variant is
unchanged. Seed: `seed.sh` sends the psql flag only when the backend answers `NODE_ENV` exactly `development` or `test`; `synthetic-seed.sql`
inserts only under `\if`; 38 of 38 seed tests; the SQL was NOT run against a database (BM-119).

JUDGE HARDEST, each with its own line in `criteria`, with file and line:
a. EVERY path that reads `institution_schema_variants` for a decision or an offer (level create and supersede, subject create and supersede, the
   settings view, any import or seed path): is a listed variant refused or hidden on each in a restricted runtime, a production build, and with the
   marker missing or unknown?
b. An UNLISTED admitted variant behaves byte for byte as before in all runtimes.
c. Nothing under `docs/product`, no profile, manifest, register or receipt file is touched.
d. The seed flag: can a production-mode stack ever get the row (absent, unknown, not running: no flag)? The other seed rows are unchanged. (That
   the whole synthetic seed has no production guard is BM-104, not this piece.)
Mutants, one command each, restore: the list membership check, the strict marker comparison, the settings-view filter.

Report `verdict` (ACCEPT or FIX), `head`, `criteria`, `findings` (only HIGH or CRITICAL, money being wrong, a tenant or school boundary,
or a sign-in or permission bypass), `follow_ups`, `not_done`. A HIGH finding: commit and push the report at once, then go on. Your final
message is one line starting with the verdict.
