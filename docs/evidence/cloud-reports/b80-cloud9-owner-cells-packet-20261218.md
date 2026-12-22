OWNER CELLS PACKET: evidence built for 3 of 3 cells, patch + apply script proven on a scratch copy yes, owner step = the owner runs `python3 scripts/sign-owner-receipt.py OWNER-CELLS-1218 ACCEPT --allowed-signers <path>` in his own terminal and types `ACCEPT OWNER CELLS 1218` (OWNER-ONLY; no cell, receipt Status line or signature was changed by this worker).

DELIVER `feature/b80-cloud9-owner-cells-packet-20261218`, head = the commit carrying this file (parent 1ff733e4f6); base 7bc26a7335 verified.

What changed
- Criteria (PRODUCT_SPEC.md:807-808): AC-005 "Offline/degraded operation visibly distinguishes draft, locally retained intent, pending, committed, conflicted, rejected, stale and indeterminate state ..."; AC-006 "Dates use the authoritative school timezone and calendar semantics; money uses exact decimal/minor-unit arithmetic". Profile section 6: "Online-only. No enabled journey has an offline portion" / "On lost connectivity the portal shows an explicit offline state and saves nothing locally". So APPLIES requires the degraded-network half only (pending/indeterminate/rejected/conflicted visible, same-intent retry, nothing queued or stored); AC-006 for row 16 = school-calendar effective dates (no money).
- Evidence (INV-AUTHZ-321/322): level-structure screen 7 Vitest tests + refusal copy fix ("Check the values" shown for a release refusal); school invitation issue/revoke hook 5 tests; platform-invitation operator driver 2 tests (floor [71] 5->7). Existing server replay/school-date specs cited.
- FINDING: the BP-INVITATION-ISSUE-001 cell also governs POST /identity/invitations and /:id/revoke, which DO have portal screens (the brief's "no portal screen" holds only for the platform route). Covered; OWNER-DECISION.md says ACCEPT unblocks all three routes plus level supersede.
- Owner step: draft receipt docs/product/receipts/OWNER-CELLS-FIRST-SCHOOL-20261218.draft.md + item OWNER-CELLS-1218 (reviewed_draft_item; agents only `show`). PROFILE-R2 ACCEPT stays blocked by its section 8 (8 items).
- Packet docs/evidence/owner-cells-packet-20261218: cells.patch (20 files: 3 CSV cells, runtime tables, feature 21/24 generated tables, reconcile.py + regenerated JSON/MD, TASKS.json, full-platform register pin, PROFILE-R2 section 5 rebind + tool pin, INV-AUTHZ-190/191 pins re-targeted, not deleted); refresh-register-pin.py (3.9 MB ledger not in the patch; digest-verified); apply-after-owner-decision.sh; OWNER-DECISION.md (plain language). INV-AUTHZ-323 (packet), 324 (fixture isolation); gate [6] floors 34 and 3.

Commands (last lines)
- portal vitest locale-policy dir: `Tests 45 passed (45)`; invitation AC-005 file: `Tests 5 passed (5)`; src/tests locale-policy: `Tests 11 passed (11)`; `pnpm typecheck`: `PASS`; eslint on new/changed portal files: exit 0
- node --test first-school-onboarding: `# pass 7`; sign-owner-receipt: `# tests 34 # pass 34`; owner-cells-packet: `# pass 3`; sign-adr007-amendment-4: `# pass 13`
- check-spec-traceability: `PASS` (532 clauses, 0 UNENFORCED)
- base INV-AUTHZ-191 (unpatched): `Tests: 4 passed` naming the 3 cells; patched spec on unpatched runtime: fails listing BP-ACADEMIC-LEVEL-001/AC-005, /AC-006, BP-INVITATION-ISSUE-001/AC-005
- scratch copy, receipt Status set to the exact ACCEPT bytes (unsigned simulation commit, never pushed): apply script `CHECK OK`, structure `PASS`, receipts `# pass 34`/`# pass 3`, PROFILE-R2 `pins current`, jest `Tests: 103 passed` + `4 passed`, traceability `PASS`, `ALL GREEN`, exit 0
- refusals: draft receipt -> `STOP: ... is not accepted by the owner ...; nothing applied` exit 1, tree clean; shallow clone -> `STOP: commit 1033ef052 is missing` exit 1
- scratch backend before packaging: identity+locale-policy+academic+journey 316 suites; release-authority/common/catalogue all green except 2 failing at base too (below)

Mutation proofs (break -> fail -> restore -> pass)
- Level screen: disabled copy reverted 1 fail; mutation retry:1 4 fail; lost=failure 1 fail; localStorage write 7 fail; new intent on retry 1 fail; restored 7/7.
- Invite hook: rotate on indeterminate 1; IDENTITY_MUTATION_OPTIONS retry 5; never rotate 2; revoke rotate 1; restored 5/5.
- Driver: auto-retry 1; fresh intent 2; swallowed refusal 3; restored 7/7.
- Packet test: 4th cell in patch 1; script skips receipt check 1; patch names receipt 1; restored 3/3.
- Fixture isolation: original env 28/34 (6 fail); restored 34/34.

Could not run here: canonical docker backend battery; full ci-local-gates.sh; backend tsc at the prescribed 6656 MB heap OOMs in this container; on the patched scratch tree with 11000 MB it exits 0 with no output; SEC-F18 timing spec and boot-baseline-v2 repo-contract fail at base too in this container.

Decisions for the CTO
1. Add a CI gate `reconcile.py --check` once the patch lands (red on dev today; see LESSONS 1).
2. PROFILE-R2 has no owner-block row for row 10; the signed OWNER-CELLS receipt is its record unless you want a row.
3. The patch is bound to this base's bytes (PROFILE-R2 pins, ledger digest): if dev moves before the owner signs, regenerate it (the decision text does not change).
4. backend/package-lock.json does not satisfy `npm ci` with npm 10 (chokidar 4.0.3 missing); pnpm install was used.
5. ADMITTED_DESPITE_PENDING_ROW (INV-AUTHZ-191) remains open, untouched.

LESSONS
- reconcile --check DRIFT at base (R2-R4 digests stale since 12-11 while PROFILE-R2 says CHECK OK) | regenerated inside cells.patch | no gate runs reconcile.py --check; pins hand-refreshed in 74603b1550/0a5186dfab | apply script step 4 runs it (CI gate = decision 1) | base CHECK DRIFT exit 1 -> patched CHECK OK
- shallow clone: reconcile.py writes R6 sha256 null silently (reconcile.py:104-108) | git fetch --unshallow | same | apply step 2 refuses without 1033ef052 | shallow STOP exit 1 / full ALL GREEN
- PROFILE-R2 section 5: 4 stale pins at base | rebound in patch | nothing in CI fails on stale pins (sign-owner-receipt.py:80 runs only on show/sign) | apply step 5 refuses any "pinned ... now" line | base 4 stale -> patched none
- 5 A2 signing tests failed in the cloud | test env isolated | sign-owner-receipt.test.mjs:26 inherited HOME/.gitconfig gpg.ssh.program | INV-AUTHZ-324 test | 28/34 -> 34/34
- draft ceremony tests fail once the owner signs | fixture writes reviewed bytes | owner-signing-fixture.mjs:59-62 copied current signed bytes | all DRAFTS items use reviewedBytes | signed scratch 31/34 -> 34/34
- brief premise "no portal screen" incomplete | school invite screens tested | a cell settles every route of its row | INV-AUTHZ-190 pin lists OWNER_SETTLED_ADMITTED (6 routes) | patched run passes; unpatched refuses them
- ssh-keygen absent in the image | apt install openssh-client | image | none added (environment) | -
