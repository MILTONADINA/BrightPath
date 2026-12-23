# b86 cloud verdict: derived terms, subjects and levels, the count path (wanted now)

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `feature/academic-derived-legacy-rows-20261223`, NOT the base the rules file names. `git rev-parse HEAD` must print `2bb8b0c620` (short form); otherwise stop and
> report. Deliver ONE new branch `feature/cloud-verify-derived-legacy-rows-20261222` cut from that head, holding ONLY
> `docs/evidence/cloud-verify-derived-legacy-rows-report.json`; push only that branch; open no pull request and comment on none; merge nothing.
> Call no MCP tool.

You are an independent, READ-ONLY verifier.

On dev `c2d77b06ce`; migration `20261223223900`; no route added; it carries `c90e27a271` (the level publish fix, also in pull request 1009).
THE CTO'S RULING (BM-085, BM-087): at publish, terms are derived from the calendar version (marked `source_calendar_organization_id`), subjects from
the subject version (`source_subject_key`), grade levels from the level structure (`source_record`; `education_level` relaxed to NULLABLE and NULL on
derived rows; the portal shows "Not stated"); a collision is refused 409; a name over 100 characters 422; a future-dated publish 422; label routes
may not edit, move, archive or delete a derived row. Proofs on the replayed migration chain: calendar publish through its real route with a
grant-only person (publish, the same intent twice, supersede, both 409s, the 422, label writers refused); level publish through
`POST /academic/level-structures` with the real guards, plus supersede, typed code, future 422 and edit, move, archive, delete refused; subject
create, supersede, archive, both 409s, future 422 through the SERVICE (no route yet). 1782 unit specs; portal 26; tsc clean; push-checks four PASS
(`[72]` 554, recorded debt).

Each with its own line in `criteria`, with file and line. READ: (1) 8 locale specs that publish 2027 to 2029 dates now pin only `Date`
(`pinToday`) because a later start is refused: is anything asserted before no longer asserted? (2) the subject-code collision is case-insensitive
and literal (`exactInsensitive`). JUDGE HARDEST: (3) tenant AND school on every derive and collision check; (4) the migration (nullable column,
source columns, indexes) against gate `[72]` and the row-security rules; no stored row rewritten; (5) supersede reuses rows and never duplicates;
(6) what does a legacy reader see for a school that has BOTH hand-made legacy rows and derived ones? (answer in `mixed_rows_note`).
Mutants, one command each, restore: the school term of a collision check; the derived-row write guard; the future-date refusal.

Report `verdict` (ACCEPT or FIX), `head`, `criteria`, `mixed_rows_note`, `findings` (only HIGH or CRITICAL, money being wrong, a tenant or school
boundary, or a sign-in or permission bypass), `follow_ups`, `not_done`. A HIGH finding: commit and push the report at once, then go on. Your
final message is one line starting with the verdict.
