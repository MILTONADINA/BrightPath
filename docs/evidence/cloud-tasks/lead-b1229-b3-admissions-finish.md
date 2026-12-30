# b1229 cloud build: admissions-finish

> CLOUD FORM (CTO, 2026-12-29). Rules: `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`; THIS BRIEF WINS.
> Base `origin/feature/build-admissions-20261229` (at `e2c4c7dc64`); merge the current `origin/dev` first. Deliver ONE new branch `feature/cloud-b1229-b3-admissions-finish`; push only that
> branch; open no pull request; merge nothing into dev; no rebase, no force. Call no MCP tool.

FINISH one piece: admissions build (J121 J124 J127 J128). A verifier answered FIX on `e2c4c7dc64`. Read
`git show origin/feature/cloud-verify-b1229-q-admissions-build-e2c4c7:docs/evidence/cloud-verify-b1229-q-admissions-build-e2c4c7-report.json`.
Ledger BM-294 (HIGH): an ended retention policy is treated as no policy on the evidence read path, so evidence already held never expires: the expiry of the ended policy must still apply. Also the lead intake test double lacks `admission_lead_policy_ends`: add it. The report's third MEDIUM (applicability cells set to APPLIES with no signed receipt): do not edit the register or a receipt; if the cells were changed by this branch, put them back to what dev says and write it under `questions`.
FIX ONLY that, in ONE commit after the dev merge (a delta verifier judges that commit alone). Never weaken, skip or delete an assertion or a guard.
Run only the specs concerned and the type check. NEVER regenerate the Dart client. Name the fix commit in your report as `fix_commit`.

The repository is public: no secret or personal data; never read .env or settings files. No requirement register, release profile, enabled-screens,
receipt, gate, baseline, workflow or protected file edit; no `as any`. Services 200 lines or fewer, controllers 150, portal files 300.
Report `docs/evidence/cloud-reports/b1229-admissions-finish-report.json`: `verdict` (DONE or PARTIAL), `head`, `fix_commit`, `missing`, `questions`.
Your final message is one line starting DONE or PARTIAL.
