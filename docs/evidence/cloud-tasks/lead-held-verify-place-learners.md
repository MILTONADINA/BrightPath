# b86 cloud verdict: place learners, the count path into a class (wanted now)

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `feature/place-learners-20261223`, NOT the base the rules file names. `git rev-parse HEAD` must print `b64d686ae3` (short form);
> otherwise stop and report. It is stacked on the J002 branch `4bab44a138` plus dev `d01e226abb`; the DELTA is the last commit only (J002
> below it had its own reading). Deliver ONE new branch `feature/cloud-verify-place-learners-20261222` cut from that head, holding ONLY
> `docs/evidence/cloud-verify-place-learners-report.json`; push only that branch; open no pull request; merge nothing. Call no MCP tool.

You are an independent, READ-ONLY verifier. WHAT: an onboarding batch item may omit `prerequisite_record_id`; the commit then writes ONE
`EXISTING_LEARNER_RECORD` inside the item transaction, consumed once, with the same audit row as the single-learner route, and places the learner in
the cohort by membership. Two rules the CTO confirmed, judge against them: such items also need `BP-ENROLMENT-CREATE-001` (besides the batch
requirement); a learner with an open membership in the cohort's year is refused `ENROLMENT_DUPLICATE_ACTIVE`. Builder: new route spec on the real
guard, 8 red before the code; enrolment specs 220 of 220; tsc and eslint 0; STORAGE IS A STAND-IN, no database run (a real-database test is ordered
for its next commit: one record and the membership in one transaction, consumed once, the duplicate refusal under two racing commits): say what
stays unproven until then, in `unproven`. Known reds: 10 tests fail on census pins because the base's two new read routes are not pinned yet.

Each with its own line in `criteria`, with file and line:
1. Tenant AND school on every read and write in the commit path.
2. The holder has `access_grants` rows only and BOTH requirements (rules file, the admitting case).
3. A learner of a sibling school or another tenant cannot be placed and gives no oracle.
4. An item cannot place into a cohort of another school.
5. Nothing reads the old enrolment table to decide (a withdrawn membership wins over an old row that still says enrolled).
6. Mutants, one command each, restore: the second-requirement check, the duplicate-membership refusal, the school term of the cohort lookup.

Report `verdict` (ACCEPT or FIX), `head`, `criteria`, `findings` (only HIGH or CRITICAL, money being wrong, a tenant or school boundary,
or a sign-in or permission bypass), `follow_ups`, `not_done`. A HIGH finding: commit and push the report at once, then go on. Your final
message is one line starting with the verdict.
