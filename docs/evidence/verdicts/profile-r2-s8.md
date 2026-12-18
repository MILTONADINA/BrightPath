VERDICT: ACCEPT — no owner-only cell, Status line, section 8 item or signature changed, every re-pinned hash equals the file it names, and the two new checks (INV-VERIFY-211/212) catch the drift they target.

Branch `feature/b80-cloud5-profile-r2-section8-20261218` (tip 60d005a0b), base d282045cd9 (ancestor: yes), 5 commits, 15 files (+1072/-13).
Verifier: independent cloud V run, 2026-12-18. I did not change any product, test, gate or spec file.

## Owner-only and signature checks
- Receipt `Status: DRAFT — NOT SIGNED` (line 3): unchanged. No diff hunk touches a Status, signature or section 8 line. The receipt diff has 3 hunks: the section 3 count restatement, a dated "Rebound again 2026-12-18 by an agent" note, and pin values.
- `docs/product/PRODUCT_REQUIREMENT_REGISTER.csv`, `docs/product/owner-decisions/**` and `backend/src/release-catalogue/**`: no change in the range. No register cell moved. The new traceability file reports all 16 covered cells as `PENDING`.
- Profile `FIRST_SCHOOL_PORTAL_V1.md`: exactly two numbers changed (617 -> 618, 612 -> 613). I independently confirmed that the register count matches the new numbers (test below).
- `python3 scripts/sign-owner-receipt.py PROFILE-R2 show` (read-only) -> EXIT 0, `Signable now: NO: section 8 still lists 8 open items (1, 2, 3, 4, 5, 6, 7, 8) before signature`, last line `SHOW COMPLETE: nothing changed; no key/config inspection, no signature, no network`.

## Re-pinned hashes (sha256 of the file at the branch tip)
- Receipt pin in `scripts/sign-owner-receipt.py:196` `7feeea98…3ba6` = sha256 of `docs/product/receipts/PROFILE-R2-FIRST_SCHOOL_PORTAL_V1.md` at the tip: MATCH.
- Receipt pin table: profile `7f52ded3…d65e`, reconciliation JSON `1ce0d830…3126` and MD `dabab999…b0d125`: each MATCHES the tip file. The same values sit in the JSON/MD R1 lines.
- Every other row in that table (PRODUCT_SPEC, register, BLUEPRINT_RECONCILIATION.json, reconcile.py, release-catalogue entries, the 15 `origin/dev` rows and the answer sheet) MATCHES the tip file.

## Findings
1. `scripts/ci-local-gates.sh:424` `node_test_floor ... sign-owner-receipt.test.mjs 4`, but the file runs 31 tests. Severity: note (pre-existing; the same at BASE, and this branch does not lower it). RULES says "a floor equals the real test count". The coordinator may want 31.
2. `docs/evidence/cloud-tasks/B2-profile-r2-section8-result-20261218.md`. Severity: note. The worker report sits in the briefs directory `cloud-tasks/`, not `docs/evidence/cloud-reports/` (RULES 2026-12-18 addendum).
3. Environment, not branch: `sign-owner-receipt.test.mjs` failed 24/31 with `spawnSync /usr/bin/ssh-keygen ENOENT` until I installed openssh-client. `show` refused (`Not a valid commit name ad4df21bda…`) until I unshallowed the clone. The branch's new preflight lines in `scripts/ci-local-gates-preflight.sh` name exactly these two needs, which is correct.
4. The hermetic-HOME change in `sign-owner-receipt.test.mjs` sets only env (HOME, XDG_CONFIG_HOME, GIT_CONFIG_NOSYSTEM). It deletes no assertion: 31 tests before and after.
5. Merge order: `feature/b80-cloud3-register-cells-20261217` shares only `PLATFORM_INVARIANTS_SPEC.md` with this branch since their merge-base. It touches no register, profile, receipt or signer pin, so the pins here survive either order.

## Commands (run in a worktree at the branch tip)
- `node --test scripts/sign-owner-receipt.test.mjs` -> EXIT 0, `# pass 31 # fail 0` (after installing ssh-keygen)
- `node --test scripts/profile-register-counts.test.mjs` -> EXIT 0, `# pass 4`. Its floor is 4: equal.
- `node --test scripts/profile-r2-per-id-traceability.test.mjs` -> EXIT 0, `# pass 3`. Its floor is 3: equal.
- `node --test scripts/k14-reconciliation-freshness.test.mjs` -> `# pass 3`. `node --test scripts/g1-5-stale-examples.test.mjs` -> `# pass 4`. Both EXIT 0.
- `python3 docs/product/release-profiles/k14-tools/reconcile.py --check` -> EXIT 0, `CHECK OK`. `node scripts/profile-r2-per-id-traceability.mjs --check` -> EXIT 0, `CHECK OK`.
- `npx jest src/learner-onboard/learner-onboard-no-membership.independent.spec.ts`, twice -> EXIT 0, `Tests: 3 passed, 3 total`
- `node scripts/check-spec-traceability.mjs` -> EXIT 0, `PASS`. `bash -n scripts/ci-local-gates.sh` -> EXIT 0. Both new floor calls are each followed by their own `[ $? -ne 0 ] && fail=1`. The count of floor calls without a status check on the next line is 92 at BASE and 92 at the tip; those are all pre-existing multi-line calls.
- Backend `tsc --noEmit -p tsconfig.json` (12288 MB; the brief's 6656 MB OOMs on this host) -> EXIT 0 (no output)
- `git status --short` after every run: empty, so `--check` and the tests wrote nothing.

## Mutation proofs (I restored each file by copying the saved copy back; the final runs were green)
- M1: profile "the other 613" -> "612" -> profile-register-counts EXIT 1, `# fail 2`.
- M2: I hand-edited the first `PENDING` in PROFILE-R2-PER-ID-TRACEABILITY.md to `APPLIES` -> `--check` EXIT 1 `CHECK DRIFT`, and the traceability test EXIT 1, `# fail 2`.
- M3: `learner-onboard-write.helper.ts` gets a `learner_memberships.create` before the intent record -> independent spec EXIT 1, `1 failed, 2 passed`.

## Collisions
INV-VERIFY-211 and INV-VERIFY-212 are within the B2 reservation (211-213). They appear on no other `origin/feature/b80-*` branch and not on `origin/feature/first-school-integration-20261215`. The new steps sit inside existing gate [41]; no new gate number.

## Not run here
The Docker canonical backend battery and the full `scripts/ci-local-gates.sh`.

## Process note
The V brief says DELIVER holds exactly one new file, so this verdict is also the report.
