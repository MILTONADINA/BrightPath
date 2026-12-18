# V: independent verification of one batch-80 branch (merge-gate input)

Your prompt names three values: BRANCH (the branch under review), BASE (the commit it started from) and NAME (a short label). DELIVER: `feature/b80-cloud3-verdict-<NAME>-20261217`, created from the tip of BRANCH; it must contain exactly ONE new file, `docs/evidence/verdicts/<NAME>.md`, and no other change.

You are an independent verifier. Another worker wrote the branch; never trust its commit messages, comments or evidence files. Form your own view from the diff `BASE..BRANCH` and the surrounding code. Make no change to product, test, gate or spec files: if you find a defect, describe it; do not fix it.

## Do

1. `git fetch origin <BRANCH>`; confirm BASE is an ancestor of it; `git log --oneline BASE..FETCH_HEAD`; `git diff --stat BASE..FETCH_HEAD`. Read every hunk.
2. For each claimed behaviour change: find the server/client code it touches, read the spec row or invariant clause it cites (`features/`, `docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md`), and decide whether the change does what it claims, whether it regresses anything against BASE, and whether it opens a security hole (tenant/school scoping on every backend query because the backend bypasses RLS; authorization by capability not role label; fail-closed refusals; no secrets or personal data in logs; bounded loops and input sizes; idempotency on effectful writes).
3. Run the branch's own new and changed tests, and every test that names a changed file (`grep -rl <changed file basename>` over `scripts/*.test.mjs`, `deploy/selfhost/tests`, backend specs, portal tests). Do your OWN mutation for each new check (break the property, the test must fail; restore byte-for-byte by copying a saved file back, never with checkout/restore). Compare every test-count floor the branch sets with the real count.
4. Hygiene on the whole range: no baseline/floor/ratchet lowered; no suppression added; no assertion deleted without being re-homed; `scripts/ci-local-gates.sh` floor lines each followed by their own status check; `bash -n scripts/ci-local-gates.sh`; `node scripts/check-spec-traceability.mjs` exit 0; backend typecheck if backend changed; OpenAPI freshness/backward-compatibility checks if a controller or DTO changed (commands are in `scripts/ci-local-gates.sh`); new clause ids do not collide with ids already on `origin/feature/first-school-integration-20261215` or on other `origin/feature/b80-*` branches (list collisions you find: `git ls-remote origin 'refs/heads/feature/b80-*'`, fetch and grep the spec for the id).
5. Write `docs/evidence/verdicts/<NAME>.md` (at most 80 lines): line 1 `VERDICT: ACCEPT` or `VERDICT: FIX` or `VERDICT: REJECT` plus one sentence; then numbered findings (file:line, severity blocker / should-fix / note, evidence command and its last line); the commands you ran with last lines; your mutation proofs; clause-id or gate-number collisions with other branches; what you could not run in this environment. Commit that one file on DELIVER and push it.

FIX means: sound direction, named defects must be repaired before it enters a batch. REJECT means: the approach is wrong or unsafe. ACCEPT only if you would stake the merge on it.

First line of your report = line 1 of the verdict file.
