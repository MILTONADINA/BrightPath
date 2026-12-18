REPAIR owner-cells-packet: 3 blockers fixed, 1 should-fix fixed, 0 left; decisions needed: none (owner step unchanged: sign OWNER-CELLS-1218; no owner-only cell, receipt Status or signature was changed by this worker)

DELIVER: feature/b80-cloud7-repair-owner-cells-packet-20261218 (BASE 4bbfc831c1 = tip of feature/b80-cloud9-owner-cells-packet-20261218); head SHA = the commit adding this file.
Verdict: feature/b80-cloud3-verdict-owner-cells-packet-20261217:docs/evidence/verdicts/owner-cells-packet.md

## What changed
- NEW scripts/owner-cells-accept.py (modes gate|signed). It never trusts a Status line. Accepts only when: receipt == HEAD bytes; the last commit touching the receipt has one parent, changes only the receipt, and turns the reviewed draft Status line into the exact ACCEPTED text sign-owner-receipt.py writes (no other byte); that commit verifies with the repo's own owner check (sign-adr007-amendment-4.py require_owner_signers + verified_commit: principal owner, ED25519, OWNER_FINGERPRINT; allowed-signers = owner-supplied path, or one line built from the key inside the commit signature, accepted only if its fingerprint is OWNER_FINGERPRINT); and cells.patch, refresh-register-pin.py and (gate mode) the pre-patch register equal the sha256 rows of the receipt's new "Bound bytes" table.
- F1: apply-after-owner-decision.sh step 1 runs the verifier (gate) before any write; optional --allowed-signers.
- F2: cells.patch regenerated: patched reconcile.py calls the verifier (signed) once instead of a Status prefix; PROFILE-R2 reconcile.py pin and the PROFILE-R2 pin in sign-owner-receipt.py rebound inside the patch.
- F3: receipt draft names sha256 of cells.patch 9de2212d…48d8, helper 68540346…7e5e, register before 24595f51…b852; OWNER-CELLS-1218 pin in sign-owner-receipt.py updated to the new draft bytes (draft only, unsigned).
- F4: any STOP after the first write runs git reset --hard <start HEAD> + git clean -fd (tree was verified clean incl. untracked), undoing the script's own local commit. Replay is refused by the register binding.
- F5: tests build throwaway repos from the WORKING TREE (reverse-applying the patch if applied); new test checks runtime-table hunks re-key only rows 10/16 and reconcile uses the verifier.
- INV-AUTHZ-323 normative/falsifier text updated; gate [6] floor 3 -> 11 (real count). OWNER-DECISION.md step 4 explains the binding.

## Commands (last lines)
- node --test scripts/owner-cells-packet.test.mjs -> rc=0 `# pass 11` `# fail 0`
- node --test scripts/sign-owner-receipt.test.mjs -> rc=0 `# pass 34` (after git fetch --unshallow; in the shallow clone 4 tests fail on missing TRUST-R2/R4)
- node --test deploy/selfhost/tests/first-school-onboarding.test.mjs -> rc=0 `# pass 7`
- npx vitest run (locale-policy dir + invitation AC-005 test) -> rc=0 `Tests  50 passed (50)`
- node scripts/check-spec-traceability.mjs -> rc=0 `PASS`; bash -n scripts/ci-local-gates.sh rc=0
- E2E full clone, throwaway owner anchor + throwaway-key-signed ACCEPT: apply script rc=0 `ALL GREEN ...` (reconcile CHECK OK, sign tests 34, jest 9 suites/103 + 3 suites/4, traceability PASS); immediate replay rc=1 `REFUSED: ...REGISTER.csv is daf290e3affc, the owner's receipt names 24595f512b21`, HEAD unchanged, tree clean.
- E2E forced failure at step 7 after the local commit: `STOP: 'false' exited 1; the tree is restored to 0b1cf102e4…` head-restored=yes dirty=0.
- F2 attack: patched tree + forged unsigned ACCEPT -> reconcile.py --check rc=1 `REFUSED: the receipt's last commit 461f834cb279 carries no SSH signature`.

## Tests proving the CTO's cases (throwaway keys)
unsigned ACCEPT refused; ACCEPT signed by non-owner key refused; edited patch refused; receipt naming other bytes refused; replay after register changed refused; owner commit changing more than Status refused; later unsigned receipt edit refused; valid owner-signed ACCEPT passes gate + git apply --check. Each refusal asserts exit 1, unchanged register, HEAD and clean tree.

## Mutation proofs (restored with cp; restored run rc=0 `# fail 0`)
- M1 owner_signed() no-op -> `# fail 2` (unsigned, non-owner key)
- M2 bound_bytes() no-op -> `# fail 3` (edited patch, other bytes, replay)
- M3 Status-diff check disabled -> `# fail 1`
- M4 apply script back to grep Status -> `# fail 8`
- M5 patch adds BP-ACADEMIC-SUBJECT-001 to locale catalogue -> `# fail 1`; M6 reconcile hunk mode signed->show -> `# fail 1`
- M7 reconcile owner_accept_verified bypassed -> forged ACCEPT gives `CHECK OK` rc=0; restored rc=1

## Could not run
Canonical Docker backend battery; full ci-local-gates.sh; backend tsc (patch's TS hunks unchanged from the reviewed branch). Real owner key not used (by design).

## Decisions for the CTO
None required. Note: the owner must sign the NEW draft bytes (pin updated); if the register moves before signing, the packet and Bound bytes must be regenerated.

## LESSONS
- shallow clone hid TRUST-R2/R4 | git fetch --unshallow | sign-owner-receipt tests assume full history (sign-owner-receipt.py checked_pins merge-base) | none added (environment), noted | 4 fail shallow -> 34 pass full
- moving the commit after step 5 broke sign tests (privateClone clones HEAD, sign-owner-receipt.test.mjs:90) | commit kept at 4b, undone by rollback | step order implicit | E2E with forced late failure | e2e3 head-restored=yes
- a Status line was trusted by two tools | both route through one verifier | apply.sh:31, reconcile hunk | runtime/reconcile hunk test + 8 fixture tests | M1-M7
