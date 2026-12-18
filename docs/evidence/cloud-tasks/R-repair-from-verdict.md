# R: repair a batch-80 branch from its independent verdict

Your prompt names BRANCH (the reviewed branch) and NAME. BASE: the current tip of BRANCH. DELIVER: `feature/b80-cloud7-repair-<NAME>-20261218`.

1. Read the verdict: `git fetch origin feature/b80-cloud3-verdict-<NAME>-20261217 && git show FETCH_HEAD:docs/evidence/verdicts/<NAME>.md`. It was written by an independent reviewer who made no changes. Every finding marked blocker or should-fix must be repaired; notes are repaired when the fix is small and safe, otherwise listed.
2. For each finding: reproduce it first with the reviewer's evidence command (or your own), then fix the CAUSE in the smallest correct way inside the existing design, add or extend a test that fails before your fix and passes after (mutation proof), and check for other instances of the same class on the branch. Never fix a finding by weakening the check that exposed it, deleting an assertion, lowering a floor or adding a suppression.
3. If a finding needs a product or governance decision (the verdict usually says so), do NOT guess: implement the safe default (deny by default, keep the stricter outcome, keep a claim NOT_PROVEN), and put the exact question on the first lines of your report.
4. If the verdict reports clause-id or gate-number collisions with other branches, renumber on THIS branch to an id that is free on `origin/feature/first-school-integration-20261215` and on every `origin/feature/b80-*` branch (fetch them and grep the spec), and update every citation; `node scripts/check-spec-traceability.mjs` must exit 0.
5. Re-run everything the verdict ran, plus the tests of every file you changed; `bash -n scripts/ci-local-gates.sh`; floors equal real counts, each floor line followed by its own status line.

First line of your report: `REPAIR <NAME>: <n> blockers fixed, <m> should-fix fixed, <k> left (why); decisions needed: <none|list>`.
