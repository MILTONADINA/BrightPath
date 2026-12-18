VERDICT: FIX — the branch changes no owner-only cell and the patch changes exactly the three cells, but the apply script trusts a hand-editable Status line, checks no signature and binds no patch bytes, so an agent can produce a green "owner-accepted" apply on its own.

Branch: `feature/b80-cloud9-owner-cells-packet-20261218` @ 4bbfc831c1. BASE c3de3d9e88 (merge-base with origin/feature/first-school-integration-20261215; it is an ancestor). The range holds 6 commits. 4ba3b7ab0 (INV-AUTHZ-190) and 7bc26a733 (INV-AUTHZ-191) come from the base branches and are not judged here. This verdict covers E1's commits: 24baf86be, c826e9b1f, 1ff733e4f and 4bbfc831c.

## Findings
1. docs/evidence/owner-cells-packet-20261218/apply-after-owner-decision.sh:31-35. **blocker.** The only owner gate is `grep '^Status: '` plus a text prefix. The script never runs `git verify-commit` and never checks an allowed-signers file or the owner key. Attack (worktree atk2): `sed` the receipt Status line to `ACCEPTED BY THE OWNER 2026-12-18 — SIGNED ...`, then make an unsigned commit (`%G?` = `N`) and run the script. Result: exit 0, `ALL GREEN: the three cells read APPLIES...`, a local commit 0be2fddf5c with the 3 cells APPLIES, and the instruction "Push the branch ...". The same holds for "a receipt signed by another key", since no key is checked at all. The branch report itself says its scratch proof was an "unsigned simulation commit" that ended `ALL GREEN`. Fix: find the commit that set the Status line, require `git verify-commit` against the owner's allowed-signers (as `A4.verified_commit` in sign-owner-receipt.py does), and require that commit's receipt bytes to equal the working-tree bytes.
2. cells.patch hunk for reconcile.py (`brief_pending`, patch lines ~596-626). **blocker.** The patched reconcile.py also accepts the receipt on the same text prefix, so `reconcile.py --check` passes for a forged receipt (step 4 was green in attack atk2). After the patch lands, a reconciliation tool would trust an unsigned Status line. Fix: same as finding 1, or bind to a verified receipt digest.
3. sign-owner-receipt.py:305-308 with docs/product/receipts/OWNER-CELLS-FIRST-SCHOOL-20261218.draft.md. **blocker.** The signature pins only the receipt draft bytes (sha256 8c4459…8e73). Neither the receipt nor the apply script names a sha256 for cells.patch or refresh-register-pin.py. Attack (atk3): edit cells.patch so it also sets `'BP-ACADEMIC-SUBJECT-001': OWNER_SETTLED_ALL_APPLIES` in backend/src/locale-policy/locale-policy-operations.catalogue.ts. This is row 17, which the receipt says is not decided, and the change is runtime admission code. The edited patch passed `git apply --check`, step 4 (reconcile CHECK OK), the local commit 694726780f, and step 5 (`# pass 34`, owner-cells-packet `# pass 3`). Only step 6 stopped it (`STOP: backend tests exited 1`: FR-008, runtime-admission and 190 specs), and the patch itself edits two of those specs. Fix: write the patch and helper sha256 into the receipt draft before it is signed, and make the script refuse any other bytes.
4. apply-after-owner-decision.sh:43-51 and 60-73. **should-fix.** Two problems:
   - The script is not atomic. Attack (atk4): the register changed after signing (another row's cell edited and committed). Result: exit 1, `STOP: ledger is 52e8c8…, expected f05ee7…`, with 21 files left modified in the tree.
   - Step 4b commits before the receipt and backend tests run, so a failing run leaves a commit with the cells APPLIES (atk3). The script only says "inspect it".

   Fix: apply in a scratch index or worktree and run every check before writing anything, or roll back on STOP.

   On replay: re-running the script after a successful apply fails at `git apply --check`. Nothing binds the receipt to a base commit or nonce, so the patch's own idempotency is the only replay guard. A REJECT-then-re-ACCEPT history cannot be told apart.
5. scripts/owner-cells-packet.test.mjs:108-109. **note.** Test 3 clones the committed HEAD, so a working-tree mutation of the apply script is not seen. My M1 mutation was uncommitted and gave `# pass 3`; committed, the same mutation gave `# fail 1`. Tests 1-2 check the file list and the CSV cells. They do not check the runtime tables (identity-requirement-gate.ts, locale-policy catalogue) in the patch, which is the gap finding 3 used.
6. Patch scope. **note, verified.** A CSV column-by-column diff of the applied register (`git show` at HEAD~1 and HEAD, parsed with Python csv) prints `3`:
   - BP-ACADEMIC-LEVEL-001 BP_GLOBAL_AC_005 PENDING->APPLIES
   - BP-ACADEMIC-LEVEL-001 BP_GLOBAL_AC_006 PENDING->APPLIES
   - BP-INVITATION-ISSUE-001 BP_GLOBAL_AC_005 PENDING->APPLIES

   No other register cell changes. The patch also changes 19 other files: runtime mirrors, specs, generated tables, +24 lines of reconcile.py logic, and the PROFILE-R2 section-5 pins plus its pin in sign-owner-receipt.py. Its Status line and owner block are untouched. That is broader than "the three cells". Each change is a derived rebind, but the reconcile.py logic change (finding 2) needs separate review.
7. Branch itself. **note, verified.** `git diff --name-only BASE..HEAD` contains no PRODUCT_REQUIREMENT_REGISTER.csv, no features/*.md, no PROFILE-R2 receipt and no Status or signature line. The branch adds only the new DRAFT receipt and its `OWNER-CELLS-1218` item. Signing needs the owner's TTY, the owner name, email and key bytes (`A4.require_owner_key`), allowed-signers that verify TRUST-R2/R4, and an SSH signature with the owner's private key. No agent-runnable path produces that signature. Findings 1-3 make it unnecessary, though.
8. Evidence for APPLIES. **note.** Per cell:
   - AC-006 / row 16: supported, from pre-existing school-date specs (server + portal). The row has no money.
   - AC-005 / row 16: supported for the profile's online-only degraded half. The level screen shows offline, pending, indeterminate, refused, conflict and no stale in-force state, and nothing is stored or retried.
   - AC-005 / row 10: supported. School issue and revoke have portal tests (indeterminate, offline, same-intent retry). The platform route is proven through the operator driver and server replay specs. The invitation test does not assert a distinct "committed" display, and that state relies on existing screens.

   APPLIES is the reconciled answer in both review records. The evidence is adequate for the degraded-network half only, which is what the receipt claims.

## Commands (last lines)
- `node --test scripts/sign-owner-receipt.test.mjs` -> rc=0 `# pass 34`, `# fail 0` (floor 34 = real). Needs ssh-keygen; installed with apt-get openssh-client.
- `node --test scripts/owner-cells-packet.test.mjs` -> rc=0 `# pass 3` (floor 3). first-school-onboarding.test.mjs -> rc=0 `# pass 7` (floor 7).
- `npx vitest run` (2 new files + locale-policy dir) -> rc=0 `Tests  50 passed (50)`.
- `bash -n scripts/ci-local-gates.sh` rc=0. The new and changed floor lines are each followed by `[ $? -ne 0 ] && fail=1`. `node scripts/check-spec-traceability.mjs` rc=0 `PASS`.
- Attacks:
  - A0, no receipt file: rc=1 `STOP: ... is not accepted by the owner (no Status line); nothing applied`.
  - A1, forged unsigned Status: rc=0 `ALL GREEN`.
  - A3, edited patch: rc=1 at step 6, after a local commit.
  - A4, register changed: rc=1 `STOP: ledger is ...`, tree dirty.

## My mutation proofs (restored with cp, cmp equal)
- M1: apply script Status refusal made a no-op and committed (owner-cells-packet test reads HEAD). Result `# fail 1` (not ok 3). Uncommitted, the same mutant gave `# pass 3` (finding 5).
- M2: LevelStructuresPage refusal copy reverted to conflict/else. Result `Tests  2 failed | 5 passed (7)`.
- M3: `IDENTITY_MUTATION_OPTIONS` `retry: false` -> `retry: 1`. Result `Tests  5 failed (5)`.
- After restore: `Tests  12 passed (12)`.

## Collisions
INV-AUTHZ-321..324 are defined only on this branch (checked 115 origin/feature/b80-* refs + integration). Gate floors [6] and [71] change only upward.

## Could not run
Canonical Docker backend battery; full ci-local-gates.sh; backend tsc. The backend jest subset ran only inside the apply-script attack runs (green in A1). I did not re-run the unpatched INV-AUTHZ-191 test.
