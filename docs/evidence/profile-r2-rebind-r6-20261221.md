# PROFILE-R2 R6: status-pin proof and named prerequisite backlog

Status: PARTIAL — NOT-SIGNABLE; unsigned. This is a backlog/evidence record,
not an owner receipt, independent review, canonical verification or activation.

## Scope and source

The final CTO instruction in job
`20261221-010937-codex-gate-profile-r2-rebind-r6` limits this continuation to
running the status-pin test, recording items 1–7's named backlog and committing
this document. The inherited implementation is `807f5eca0c`; local `origin/dev`
is `e2e717ddeb`. No checklist tick, canonical cell or owner block is changed.

Evidence discovery ran `nice -n 10 python3 -B scripts/profile-r2-rebind.py
--evidence`: it searched both HEAD and origin/dev and printed matching source
lines and source commits for items 1–9, then parsed the current register.
The table below distinguishes existing bounded evidence from complete closure.
Historical test results in cited records were not rerun as product acceptance.

## Section 8 dispositions

1. OPEN — engineering package, qualified independent review and competent owner
   receipts. `0fe0ce9b57`,
   `docs/evidence/r2-applicability-drafts-independent-review.md:3,146-177`
   retains PARTIAL, unestablished drafter independence, and unresolved
   per-ID/profile receipts. Its bounded evidence names
   `backend/src/learner-onboard/BP-LEARNER-ONBOARD-001.spec.ts:258,355`
   (minimum learner/no membership and declared absent write surface), plus
   row-55 and row-51 suites; these are not cell settlement. Waits on the six
   agreed classifications and thirteen control-cell traceability/receipts,
   including the owner's D1–D3 dispositions. Current register rows for 50, 51,
   55 and the new control each still have thirteen PENDING cells.
2. OPEN — engineering evidence package, qualified review and four competent
   durable receipts. `41c548e7e4`,
   `docs/evidence/r2-locale-drafts-independent-review.md:3-5,29-61,99-168`
   retains PARTIAL and unestablished drafter independence. Existing named tests
   are `locale-policy.AC-005.replay.spec.ts` and
   `locale-policy.AC-006.school-date.spec.ts` under backend/src/locale-policy/;
   model/component evidence does not establish database durability or the full
   device/network journey. Waits on AC-005/006 evidence and receipts for both
   rows 16 and 17, not another informal APPLIES answer. Current register has
   two PENDING cells on each row.
3. OPEN — engineering/review package and governed parent disposition.
   `cf20a5d9b9`, `docs/evidence/r2-existing-roster-http-proof.md:3-17,274-283`
   explicitly keeps item 3c PARTIAL. It names
   `backend/src/enrolment-create/BP-ENROLMENT-CREATE-001.existing-roster.http.spec.ts`
   as bounded HTTP proof; it does not establish PostgreSQL concurrency,
   independent review of both routes, qualification of AC 0470-R04 or competent
   parent reclassification. Earlier policy-v1 promotion evidence is recorded in
   `7d748fc392`, `docs/evidence/profile-r2-packet-status-20261202.md:25-50`
   with closing implementation commit `8fd9b6b0de` and test
   `enrollment-promotion-prerequisite.spec.ts`. Waits on the remaining review,
   qualification and parent-REJECT disposition; row 55 remains dependent.
4. OPEN — complete learner-only/sibling-batch absent-effects verification,
   competent design dispositions and review. `0fe0ce9b57`,
   `docs/evidence/r2-applicability-drafts-independent-review.md:159-177`
   records bounded row-50 minimum-data/declared-surface tests and explicitly
   limits the row-51 minimum-data helper suite. It also identifies Q27's
   existing owner provenance and Q25/26 design direction: do not ask those
   questions afresh or claim the old membership-producing citation is current.
   Waits on complete row-50/51 conformance evidence and competent treatment of
   duplicate/data-class and supplied-LB-08-matrix conditions; model absence
   assertions are not real-environment acceptance or an owner signature.
5. ENGINEERING SUBPART ALREADY RECORDED CLOSED; ITEM STILL OPEN — owner Q22
   confirmation and retained scope qualification. `7d748fc392`,
   `docs/evidence/profile-r2-packet-status-20261202.md:66-70` names closing
   implementation `28e1907293` and
   `backend/src/staff/staff-offboarding.school-exit-audit.spec.ts` (exact
   scoped audit, reason exclusion and surviving sibling grant; first test at
   line 108). This is existing source evidence, not a fresh canonical closure.
   Waits on competent Q22 confirmation; school-scoped exit is not unconditional
   global session termination. PARTIAL/scope_gap is retained.
6. OPEN — reviewed control/admission package and competent receipts.
   `f84b8bd502`,
   `docs/evidence/r2-control-drafts-ac001-007-review.md:188-211,229-248`
   retains canonical PENDING and PARTIAL despite bounded HTTP/key-helper
   evidence. Named suites include `r2-response-control-http.spec.ts` and
   `bff-subject-reference.helper.spec.ts` under backend/src/auth/.
   Waits on exact-artifact response/key/mutation evidence, independently reviewed
   admission tuples/issuer independence, the BP-RECON-001 review entry and
   explicit G-3/G-4 allocation; no blanket TCB inheritance or synthetic digest.
7. OPEN — owner signature/competent durable decisions and subsequent authorized
   engineering/review as needed. `de25878484`,
   `docs/product/receipts/PROFILE-R2-FIRST_SCHOOL_PORTAL_V1.md:461-472`
   records provenance/defaults and recommendations awaiting signature.
   The source-bound current-byte inventory below finds no stale current <set>
   pin; that is not acceptance of recommendations or a substitute for owner acts.
8. CEREMONY DEFERRED, NOT COMPLETED — canonical integration/reviewer and owner
   acts remain. Receipt:473-476, source commit `de25878484`.
   `807f5eca0c` separates this exact ceremony item from the pre-signature scan;
   it does not waive items 1–7. Post-signature validation requires signing-time
   section-5 attestation, an SSH-signed commit and exact committed receipt bytes.

Section 9: OWNER-ONLY, BLANK — receipt:539-561, source commit `de25878484`.
No owner entry, ratification, decision or signature is supplied by this document.

## Four-pin inventory

Read-only inventory used `scripts/profile-r2-rebind.py`; an additional Python
invocation called its inventory function on origin/dev and working-tree bytes.
These are before/after relative to local origin/dev, not a claim of a new rebind
in R6. HEAD versus worktree is unchanged for all four pins.

| Pin | origin/dev before | R6 after |
| --- | --- | --- |
| PRODUCT_SPEC section-5 SHA-256 | a25d4b1dab97a127ae98832741ccdb1a1a1de56e40a19b3b8f9215147604f935 | a25d4b1dab97a127ae98832741ccdb1a1a1de56e40a19b3b8f9215147604f935 |
| Signer's profile receipt SHA-256 | 18b2cd6d7fdae01d489569398c2e15f3bd9eb8cf0796b892f70563e7b157c47e | 18b2cd6d7fdae01d489569398c2e15f3bd9eb8cf0796b892f70563e7b157c47e |
| Owner-receipt gate floor | 32 | 36 |
| Repo-contract status-pin test SHA-256 | eab9c10531590c1a2fa319262f558b0ec64d8fec99001aa7cd0278ae6b1ed450 | 523eb1358c7f5711e83250add980dbd513cefa05fbe93faf6c793d26e3c16940 |

Canonical writers available: `docs/product/release-profiles/k14-tools/reconcile.py`
for K14 outputs; `scripts/profile-r2-rebind.py --write` invokes it, refreshes
only eight current <set> digest values and the signer's receipt digest, then
checks reconciliation. R6 ran neither writer: all eight printed pinned/actual
values already agree. No floor is lowered, and profile content is unchanged.

## R6 execution evidence and limits

Memory prerequisite command (exit 0):
`python3 "$HOME/Library/Application Support/BrightPath/tools/workers/mem-guard.py" --wait 600`
Output: `OK level=1 swap_rate=8p/s available=23.1GB swap_used=15.5GB`.
No memory timeout or override was needed in this continuation.

Status-pin command (exit 0):
`nice -n 10 pnpm --filter backend exec jest --config jest.repo-contract.config.js --maxWorkers=3 --runTestsByPath src/release-catalogue/release-catalogue-rows-views.repo-contract.test.ts`
Output: `Test Suites: 1 passed, 1 total`; `Tests:       9 passed, 9 total`.
This is one focused host repository-contract suite, not the full catalogue gate
[84], backend suite, production typecheck or canonical verification.

Bounded owner-receipt and K14 gate suites (exit 0):
`nice -n 10 node --test --test-concurrency=1 scripts/sign-owner-receipt.test.mjs scripts/k14-reconciliation-freshness.test.mjs`
Output: `ℹ tests 39`; `ℹ pass 39`; `ℹ fail 0`; `ℹ skipped 0`.
This combines the 36 owner-receipt cases and three K14 freshness cases; it does
not claim all of gate [6] or the complete local CI mirror. SIGNABLE with the
ceremony open is proved only in the explicitly named fixture regression;
the real receipt remains NOT-SIGNABLE.

Read-only show command (exit 0):
`nice -n 10 python3 -B scripts/sign-owner-receipt.py PROFILE-R2 show`
Output: `Signable now: NO:` followed by
`  section 8 still lists 7 open items (1, 2, 3, 4, 5, 6, 7) before signature`.
Output: `SHOW COMPLETE: nothing changed; no key/config inspection, no signature, no network`.

Full CI-wide, complete catalogue [84], canonical backend and production/release
verification remain unclaimed. No real receipt was signed or made SIGNABLE.
