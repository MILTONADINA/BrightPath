VERDICT: ACCEPT — every attack on the apply path is refused before any write, a valid owner-signed ACCEPT applies ALL GREEN and changes exactly the three cells, and the branch itself changes no owner-only cell.

Branch: `feature/b80-cloud7-repair-owner-cells-packet-20261218` @ 128484a4a9. BASE c3de3d9e88 (merge-base with origin/dev; it is an ancestor). Scope as tasked: only the apply path (`apply-after-owner-decision.sh`, new `scripts/owner-cells-accept.py`, the receipt's `## Bound bytes`, the reconcile.py hunk in cells.patch). The repair commits are fd41a0d4b..128484a4a, on top of the cloud9 packet that verdict `owner-cells-packet.md` judged FIX. Its blockers 1-3 and should-fix 4 are repaired; see attacks A1-A9.

Method: a full-history clone of the branch. One unsigned commit replaced `OWNER_FINGERPRINT` in sign-adr007-amendment-4.py with a throwaway "owner" ED25519 key; this is the only trust-anchor change. A second throwaway key is the "stranger". Every attack ran the real apply script. After each refused run I checked three things: HEAD unchanged, register sha unchanged, and `git status` (porcelain) clean apart from the attacker's own uncommitted edit (A3 and A4b).

## Findings
1. Owner gate (owner-cells-accept.py:136-147 `verify`). **verified, resolves the earlier blockers 1 and 3.**
   - The working-tree receipt must equal HEAD's bytes.
   - The last receipt commit must have one parent, change only the receipt, and change only DRAFT->ACCEPTED, byte-exact with sign-owner-receipt.py:141-144.
   - `git verify-commit` must report exactly `Good "git" signature for owner with ED25519 key <OWNER_FINGERPRINT>`. `require_owner_key` checks the fingerprint of the embedded key or of the supplied allowed-signers file.
   - cells.patch, refresh-register-pin.py and, in `gate` mode, the pre-patch register must match the sha256 values in the signed receipt.

   The draft names 9de2212d…/68540346…/24595f51…, which are the bytes in the tree. The OWNER-CELLS-1218 pin `8a82db7e…` equals the draft's sha256.
2. Atomicity (apply script `stop()` lines 27-37). **verified, resolves the earlier should-fix 4.** Forcing a failure after the local commit (A8) gave `STOP: ... the tree is restored to 588d93216b ... nothing is committed`. HEAD was restored, the tree was clean and the register was at 24595f51.
3. reconcile.py hunk (cells.patch, `brief_pending`/`owner_accept_verified`). **verified, resolves the earlier blocker 2.** It no longer reads a Status prefix: it runs `owner-cells-accept.py signed` and requires the register to read APPLIES.
4. Post-apply `signed` mode needs full history. **note; it fails closed.** In a `--depth 1` clone of the applied result, `python3 -I scripts/owner-cells-accept.py signed` returned rc=1 `REFUSED: the receipt's last commit 2ef2c4a483a1 is not an ordinary one-parent commit`. The full clone returned rc=0 `OWNER ACCEPT VERIFIED`.
   - After the patch lands, test 2 of owner-cells-packet.test.mjs and `reconcile.py --check` both fail in a shallow checkout. The "Local gates" job in code-quality-gates.yml uses actions/checkout with its default depth.
   - sign-owner-receipt.test.mjs already has the same precondition: tests 22/23/25/26 fail in a shallow clone because `ad4df21b` is not an ancestor. Here I measured 30/34 before unshallowing and 34/34 after.
   - The refusal message misnames the cause. Fix before the post-apply PR: `fetch-depth: 0` for that job, or a "history is shallow" refusal.
5. Durability. **note.** After apply, any later commit that touches the receipt makes `signed` mode refuse for good ("changes more than the draft Status line"), and reconcile.py fails with it. This is the intended fail-closed behaviour; renaming or editing that file then needs a new owner receipt.
6. reconcile.py `brief_pending` relies on `assert`, which `python3 -O` strips. **note.** Nothing in the repo runs it with -O.
7. The branch changes no owner-only cell. **verified.** `git diff --name-only c3de3d9e88..128484a4a` names no PRODUCT_REQUIREMENT_REGISTER.csv, no features/*.md and no PROFILE-R2 receipt. The only receipt is the new `.draft.md`, and its sole added Status line is `+Status: DRAFT — NOT ACCEPTED, NOT SIGNED.` The repair range changes sign-owner-receipt.py only in the OWNER-CELLS-1218 draft pin.

## Attacks (throwaway clone; each ended `nothing applied`, with HEAD and register unchanged)
- A1, unsigned ACCEPT commit: rc=1 `REFUSED: the receipt's last commit eba49a5730bd carries no SSH signature`.
- A2, ACCEPT signed by the stranger key (embedded signer): rc=1 `REFUSED: ... is not signed by the owner key (key file must contain exactly one registered owner ED25519 key; refusing)`.
- A2b, A2 plus `--allowed-signers` naming the stranger key as principal `owner`: rc=1 with the same refusal.
- A3, hand-edited ACCEPTED Status line, uncommitted: rc=1 `REFUSED: ... differs from HEAD's committed bytes`.
- A3c, the same hand edit committed unsigned: rc=1 `carries no SSH signature`.
- A3d, an owner-signed ACCEPT followed by an unsigned re-date of the Status line: rc=1 `changes more than the draft Status line`.
- A4, owner-signed ACCEPT, then cells.patch edited and committed: rc=1 `REFUSED: .../cells.patch is e226c3ab254d, the owner's receipt names 9de2212d21bb`.
- A4b, the A4 edit left uncommitted: rc=1 with the same refusal.
- A5, owner-signed receipt that names other patch bytes: rc=1 `cells.patch is 9de2212d21bb, the owner's receipt names e226c3ab254d`.
- A6, register changed after the owner signed: rc=1 `REFUSED: docs/product/PRODUCT_REQUIREMENT_REGISTER.csv is 2c615fa682b4, the owner's receipt names 24595f512b21`.
- A7r, replay of the script after a successful apply: rc=1 `PRODUCT_REQUIREMENT_REGISTER.csv is daf290e3affc, the owner's receipt names 24595f512b21`.
- A9, a forged commit that reuses the owner's gpgsig over a changed message (`%G?` N): rc=1 `REFUSED: the signing commit 4d57558b6e6c has no valid owner SSH signature`.
- A7, valid owner-signed ACCEPT: rc=0. Every step passed:
  - step 1: `OWNER ACCEPT VERIFIED: ... signed by the owner in 9849341f68`
  - step 5: `# pass 34` and `# pass 11`
  - step 6: backend jest `Tests: 103 passed, 103 total` and `Tests: 4 passed, 4 total`
  - step 7: `PASS`
  - result: `ALL GREEN: the three cells read APPLIES in local commit 2ef2c4a483`.

  A CSV cell diff of HEAD~1..HEAD printed exactly `BP-ACADEMIC-LEVEL-001 BP_GLOBAL_AC_005 PENDING -> APPLIES`, `BP-ACADEMIC-LEVEL-001 BP_GLOBAL_AC_006 PENDING -> APPLIES`, `BP-INVITATION-ISSUE-001 BP_GLOBAL_AC_005 PENDING -> APPLIES`, row count unchanged, total `3`.

## Commands (last lines)
- `node --test scripts/owner-cells-packet.test.mjs` rc=0 `# pass 11` / `# fail 0`; the floor of 11 equals the 11 `test(` blocks.
- `node --test scripts/sign-owner-receipt.test.mjs` (full history) rc=0 `# pass 34` / `# fail 0`; the floor is 34.
- `bash -n scripts/ci-local-gates.sh` rc=0. Each changed `node_test_floor` line (427, and 424 from base) is followed by `[ $? -ne 0 ] && fail=1`. Floors went up only: 4->34, 5->7, new 11.
- `node scripts/check-spec-traceability.mjs` rc=0 `PASS`.
- Grep of the added lines for eslint-disable, ts-ignore, `as any`, `|| true`, `.skip(` and `.only(`: none.

## My mutation proofs (restored with cp; cmp equal; `git status` clean; then `# pass 11`)
- M1, `owner_signed` made a no-op: `# fail 2` (not ok 5 unsigned, not ok 6 stranger).
- M2, the `bound_bytes` call removed: `# fail 3` (not ok 7 edited patch, 8 other bytes, 9 register replay).
- M3, `signing_commit` and `owner_signed` replaced with `commit = "HEAD"`: `# fail 3` (not ok 5, 6, 10).
- M4, the apply script's verifier call replaced with `true`: `# fail 8`.

## Collisions
The repair adds no clause id; it only rewords INV-AUTHZ-323. INV-AUTHZ-321..324 were checked against the other b80 branches in `owner-cells-packet.md`. No new gate number.

## Could not run
- The canonical Docker backend battery.
- The full `ci-local-gates.sh`.
- Backend tsc.
- Signing with the real owner key. The trust anchor was swapped only in a throwaway clone, as the branch's own fixtures do.

CI behaviour at depth 1 (finding 4) is inferred from the workflow file and a local `--depth 1` clone, not observed in Actions.
