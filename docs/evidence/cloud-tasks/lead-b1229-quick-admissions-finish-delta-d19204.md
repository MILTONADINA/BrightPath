# b1229 QUICK verifier: admissions-finish-delta

> CLOUD FORM (CTO, 2026-12-29, order O101). Rules: `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`;
> THIS BRIEF WINS. Base branch `feature/cloud-b1229-b3-admissions-finish`; `git rev-parse --short=10 HEAD` must print `d19204157a`, else stop and report. Deliver ONE new branch `feature/cloud-verify-b1229-q-admissions-finish-delta-d19204`
> cut from that head, holding ONLY `docs/evidence/cloud-verify-b1229-q-admissions-finish-delta-d19204-report.json`; push only that branch; open no pull request. Call no MCP tool.

READ-ONLY and QUICK: about 20 minutes. THIS IS A DELTA check. An earlier verifier answered FIX at `e2c4c7dc64` (report on `origin/feature/cloud-verify-b1229-q-admissions-build-e2c4c7`). Read only that report, the fix commit `git show 12761ae194`, and `git show 0d45e50524`, plus how the merge `ab25b67991` resolved conflicts in product files. For each earlier HIGH and MEDIUM finding say fixed or not, with file:line. Run the branch's touched test files only. Answer four questions, each with file:line:
1. Can anyone act or read without a stored grant, or outside their tenant or school?
2. Can money be lost, doubled, changed unseen, or handled as a number?
3. Does ending, approving or revoking skip the second person or the state check its feature asks for?
4. Is a secret, a stand-in or a weakened check in it?
`verdict` is exactly ACCEPT or FIX. MEDIUM or HIGH means FIX; anything smaller is listed with the ACCEPT. A large diff: cover the routes, guards,
services and migrations first and list in `not_done` what you did not read; an unread area that writes money or admits people means FIX is possible
only on a finding, never on doubt: say what was not read. The repository is public: name weaknesses by id and file, never with exploit steps.
Report fields: `verdict`, `head` (`d19204157a`), `answers` (1-4), `findings` (severity, title, file:line), `not_done`. Your final message is one line
starting with the verdict.

ALWAYS (CTO 12-30): run the whole `backend/src/release-catalogue` folder and `backend/src/release-authority/production-mode-admission-census.spec.ts`,
and check that every new operation id has at least three segments. A two-part id stops the production backend from starting. (This run is in addition to the branch's own test files.)
