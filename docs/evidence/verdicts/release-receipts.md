VERDICT: FIX — the K14 freshness gate, receipt rebind and classification are sound and reproduce, but the INV-VERIFY-175 exclusion is wider than the clause says and lets an unmarked stale example pass the gate.

Branch `feature/b80-release-receipts-20261217` at `d282045cd9`, base `c3de3d9e88` (ancestor: yes), 4 commits, 10 files, +421/-13.
Verifier: independent cloud worker, 2026-12-18. No product, test, gate or spec file was changed.

## Findings

1. **should-fix**: `docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md` (INV-VERIFY-175 "Applies to") and `docs/release/g1_5_stale_examples_check.py:14,22`.
   The clause excludes files "whose first 15 lines declare themselves superseded, historical, retired or archived".
   The checker skips a file when `(?i)supersed|historical|retired|archiv` matches anywhere in its first 15 lines, so a passing mention is enough to skip it.
   Fixture `docs/runbooks/data.md` ("# Data archiving runbook", then an unmarked `supabase.from("students")` at line 24):
   `python3 -I -B .../g1_5_stale_examples_check.py` printed `G1.5 unmarked stale examples: 0`, exit 0.
   The same file with the title and line 3 reworded printed `G1.5 unmarked stale examples: 1`, exit 1.
   This is the clause's own "Falsified by" case: an unmarked stale example in an editable document while the gates pass.
   Fix, either: (a) require a real declaration, such as a banner line (`> **HISTORICAL`, `SUPERSEDED`, `RETIRED`, `ARCHIVED` as a status word) plus a refusal fixture for a passing mention; or (b) restate the exclusion as the checker actually applies it.
   At this head, 86 of 620 editable docs are skipped by the banner rule. 7 of those contain pattern lines; the 4 I read (DEVELOPER_HANDOVER, FRONTEND_STATUS, SPRINT_2_READINESS, LOOP_FINDINGS) are real declarations, so there is no live leak today.
2. **note**: clause ids INV-VERIFY-174/175 also appear on `origin/feature/b80-cloud-preflight-a-20261217` (`4eed32fb8f`) and `-b-` (`eb5efa4b2b`).
   Both branches contain this tip (`git merge-base --is-ancestor d282045cd <b>` exit 0 for each), so these are inherited ids, not collisions.
   Preflight-a changes `g1-5-stale-examples.test.mjs` (floor 4 → 16), so this branch must land first or together with it.
   No other `feature/b80-*` branch and not `feature/first-school-integration-20261215` defines 174/175. The base defines neither: `git grep -c` exit 1.
3. **note**: gate [41]'s K14 test needs commit `1033ef052`.
   In this shallow clone the first run gave `# fail 2` of 7 (the real-tree assert names the missing commit). After unshallowing: `# pass 7`.
   `ci-local-gates-preflight.sh` now names the need. Correct, but a shallow CI checkout must fetch full history.
4. **note**: the receipt's 2026-12-17 rebind discloses that the "617 … 612" figures in section 3 and profile lines 62-64 are stale (the true figures are 618/613) and leaves them for a governed profile edit.
   The receipt stays not ready for signature (section 8 is open), so this does not block the merge. It is owner/CTO follow-up.
5. **note**: no backend, controller, DTO, migration or client change; no server contract change; no OpenAPI or typecheck obligation.

## Checks reproduced (at `d282045cd9`, worktree)

- Every `<set>` pin in the receipt table equals `sha256sum` of the file at the tip.
  Checked: profile 1308…, spec a25d…, register 2459…, R4 85fa…, recon JSON 57c0…, MD 29f6…, reconcile.py c040…, catalogue entries de72….
  `sign-owner-receipt.py` PROFILE-R2 pin `18b2cd6d…` = sha256 of the receipt.
- The 24 added catalogue ids listed in the receipt all exist under `backend/src/release-catalogue/` (miss=0).
- `learner-onboard-write.helper.ts:42-44` text matches the row-50 disclosure.
- Classification totals: 58 rows; column counts 34 PROVABLE-LOCALLY-NOW / 5 NEEDS-REAL-HOST / 19 OWNER-ONLY, matching the stated totals. The 12-08 JSON has 58 rows.
- Floors: K14 floor 3 = 3 tests, G1.5 floor 4 = 4 tests. Each `node_test_floor` is followed by its own `[ $? -ne 0 ] && fail=1`.
- No baseline, floor, ratchet or assertion was lowered or removed. No suppression was added (the diff only adds tests and a preflight need).

## Commands (last lines)

- `node --test scripts/k14-reconciliation-freshness.test.mjs scripts/g1-5-stale-examples.test.mjs` → `# fail 0` (`# pass 7`), exit 0
- `python3 -B docs/product/release-profiles/k14-tools/reconcile.py --check` → `CHECK OK`, exit 0; `git status --short` empty afterwards
- `python3 -B docs/release/g1_5_stale_examples_check.py` → `G1.5 unmarked stale examples: 0`, exit 0
- `bash -n scripts/ci-local-gates.sh` → exit 0
- `node scripts/check-spec-traceability.mjs` → `PASS`, exit 0 (after `pnpm install --frozen-lockfile`, `Done in 38.1s`)
- `node --test scripts/sign-owner-receipt.test.mjs` (names the changed pin) → `# fail 5` (`# pass 26`), exit 1.
  The same 5 tests (A2 #27-31) fail identically at BASE `c3de3d9e88` (`# pass 26`, `# fail 5`) with `REFUSING: custom SSH signing programs are outside this reviewed script`.
  The cause is this container's `/root/.gitconfig` `gpg.ssh.program /tmp/code-sign`, not the branch.
  With BASE's pin swapped into the branch's `sign-owner-receipt.py`: `# fail 8` (adds #19, #20, #22: pin and blocked-receipt checks), so the new pin is what makes them pass.

## Mutation proofs (each restored by copying a saved file back; `cmp` clean; final rerun `# pass 7`, `# fail 0`)

- M1: append `\n` to PRODUCT_SPEC.md (stale input in the real tree) → K14 suite `# fail 2`, exit 1.
- M2: `reconcile.py --check` forced to `ok = True` → K14 suite `# fail 2`, exit 1.
- M3: `--check` writes both outputs before comparing → tests 2 and 3 fail (`# fail 2`), exit 1.
- M4: G1.5 window `<= 15` → `<= 16` → test 3 "a marker covers only the 15 lines below it" fails, exit 1.
- M5: G1.5 checker `sys.exit(0)` always → `# fail 2`, exit 1.
- M6: unmarked `supabase.from(` appended to `docs/API_CONTRACTS.md` → suite still `# pass 4`.
  Expected under the banner rule: line 8 says "historical endpoint inventory". This led to finding 1.

## Could not run here

- Full `scripts/ci-local-gates.sh` and the canonical Docker backend battery: no Docker daemon. Not needed for a docs/scripts-only diff.
- The 5 A2 signing tests of `sign-owner-receipt.test.mjs`: blocked by this container's git signing config (identical at BASE).
