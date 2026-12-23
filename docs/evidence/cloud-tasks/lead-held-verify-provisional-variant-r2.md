# b86 cloud re-check: provisional schema variant, release-authority code (wanted now)

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base: `branch fix/provisional-schema-variant-20261223`, NOT the base the rules file names. `git rev-parse HEAD` must print `50d9c805b6` (short form); otherwise stop and report.
> Deliver ONE new branch `feature/cloud-verify-provisional-variant-r2-20261222` cut from that head, holding ONLY
> `docs/evidence/cloud-verify-provisional-variant-r2-report.json`; push only that branch; open no pull request and comment on none; merge nothing.
> Call no MCP tool.

You are an independent, READ-ONLY verifier.

Now STACKED on the locale reads `bf745b88f8` (judged by another session). The FIX was on `ddfdfb1173`
(`origin/feature/cloud-verify-provisional-variant-20261222:docs/evidence/cloud-verify-provisional-variant-report.json`): HIGH, the route offering
the variant admitted nobody and the spec faked the capability source. Claimed now: the admitting half runs the REAL chain (real release admission,
the real capability guard and reader, a holder with ONE `access_grants` row and nothing else, only `SupabaseGuard` stubbed). On test and development
builds the variant is offered and a level structure adopts it; production build, unknown marker, missing marker: not offered, 422
`LOCALE.VARIANT_UNAVAILABLE` (the test puts the manifest decision on the request so the variant rule itself is reached; with none the answer is
404); an unlisted variant unchanged in all; an impersonated session refused with ZERO grant reads; 10 cases red without the settings-view binding;
related backend run 70 suites, 1104 tests; tsc 0; seed tests 34 of 34. Subject adoption cannot pass the real chain (the subject requirement is not
activatable until the owner signs: 404), so its variant rule is proved on the service in its own file.
Each with its own line in `criteria`: the HIGH closed; does the manifest-on-request setup prove the variant rule, or only the admission guard;
is the service-level proof for subject adoption enough for now (say, in `subject_ruling`); the other claims.

Report `verdict` (ACCEPT or FIX), `head`, `criteria`, `subject_ruling`, `findings` (only HIGH or CRITICAL, money being wrong, a tenant or school
boundary, or a sign-in or permission bypass), `follow_ups`, `not_done`. A HIGH finding: commit and push the report at once, then go on. Your
final message is one line starting with the verdict.
