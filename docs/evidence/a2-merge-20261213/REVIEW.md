# A2 signing-tool merge resolution — bounded R-REVIEW

Verdict: ACCEPT.

Reviewed merge: `910eb3e9db76ab95d442c7722fe5d70a088d0707` on
`merge/a2-signed-into-b76-20261213`.
First parent: `a8cbe8fb519e50d44a0a239b513eb61a4fadf9ff` (integration).
Second parent: `16ef9e6b79981b090fd8186023ccaa14e5723aa4` (owner receipt).

Scope: read-only review of `scripts/sign-owner-receipt.py` and
`scripts/sign-owner-receipt.test.mjs`, tracing branch helpers to
`scripts/sign-adr007-amendment-4.py` and shared branch cases to
`scripts/owner-signing-fixture.mjs`. Existing contracts are INV-VERIFY-050
(SEC-103, `8c98154aac`) and INV-VERIFY-172 (A2, `44e440bb30`).
This report is local, bounded review evidence, not release approval, graph
admission, full-batch verification or a new owner signature.

## Guarantee assessment

No refusal, staging check or behavioral test guarantee from either side was
dropped or weakened by this resolution.

The old second-parent behavior accepting an arbitrary `owner/*` branch and
requiring a never-used fixed `owner/signature-receipts` branch is intentionally
replaced by SEC-103, not retained as a competing rule. The approved dated feature
namespace preserves the reviewed HEAD, reuses only equal/ancestor receipt refs,
refuses unrelated/ahead refs, and refuses reuse in another worktree. The old
branch assertion and success-message assertion were replaced with assertions
for that corrected contract. Current/new/equal/ancestor/detached cases and
unrelated/ahead refusals actually passed in the named test run below.

The merged `sign()` AST equals the second-parent `sign()` AST after exactly one
normalization: `git("switch", "-c", branch)` becomes
`A4.select_branch(branch)`. All other A2 functions except the branch helper and
preview are AST-identical to the receipt parent; preview differs only in its
SEC-103 branch-description print. The branch helper equals the integration
parent. Both helper files are byte-identical to SEC-103 and the first parent.
These comparisons are executable in `verify-merge.py` beside this report.

Thus retained checks include clean tree/index including untracked inputs;
no overwritten receipt; regular, non-symlink decision paths and existing
parents; duplicate-path rejection; exactly-once replacement text; owner TTY,
identity, key, signers and historical-receipt checks; exact confirmation;
rechecked pins, blockers, tree and HEAD; and the complete `prepare_changes()`
equality check before any decision write or staging. All decision paths are
staged in one `git add -- <sorted paths>`; exact staged-path equality is checked.
Write/add/commit failures restore every original decision file and exact index
bytes if HEAD has not advanced. A commit-after-failure is refused without
rewriting history. Post-commit signature, parent, file mode/blob, working bytes,
changed-path set and clean-tree checks remain.

Atomicity here means the existing validated multi-file decision and rollback
contract, not a new crash-safe filesystem transaction or a proof against all
concurrent filesystem writers.

## Every parent-diff hunk

Hunk identifiers below are the old/new starting lines from these commands,
run before the evidence commit while HEAD was the merge:

- `git diff HEAD^1 HEAD -- scripts/sign-owner-receipt.py scripts/sign-owner-receipt.test.mjs`
- `git diff HEAD^2 HEAD -- scripts/sign-owner-receipt.py scripts/sign-owner-receipt.test.mjs`

### First parent → merge: Python

| Old → new | Review |
| --- | --- |
| 47 → 47 | Adds A2 document paths, reviewed status and channel/falsifier replacements; existing branch constant stays delegated to SEC-103. |
| 107 → 124 | Signed-state traversal now covers every edit of a multi-file mode; existing new-receipt and signed-status refusals remain. |
| 118 → 135 | Adds mode flattening and acceptance-not-activation terms; no refusal removed. |
| 190 → 215 | Adds A2 with five reviewed pins, six ACCEPT outputs and amendment-only REJECT; existing items and their pins stay unchanged. |
| 209 → 280 | Generalizes exact-once replacement validation to every replacement before applying any; no weakened text matching. |
| 225 → 304 | Adds resulting-document digests, complete pre-write preparation and exact-byte previews, including duplicate/symlink/parent/overwrite/regular-file checks. |
| 237 → 354 | Prepares every offered mode before preview and prints every edit; SEC-103 branch description survives. |
| 256 → 371 | Moves overwrite validation into complete preparation before branch/TTY/key checks; clean-tree refusal remains. |
| 285 → 400 | Retains owner confirmation and all rechecks; adds prepared-byte recheck, full-path staging, rollback and per-file post-commit checks. SEC-103 `select_branch()` survives inside the guarded transaction. |

### First parent → merge: JavaScript tests

| Old → new | Review |
| --- | --- |
| 5 → 5 | Adds A2 contract commentary, fixture imports, canonical scratch location, A2 item/paths and receipt-bound historical source. SEC-103 fixture imports remain. |
| 33 → 46 | Private clone now copies A2 inputs/receipt and registers cleanup; shared branch-case registration and retired-owner-branch replacement test remain. |
| 63 → 79 | Signed-item handling now also asserts successful show and its no-key/no-write completion line; unsigned digest assertions remain. |
| 74 → 96 | Adds exact A2 modes and pin-path assertions without removing existing item/mode assertions. |
| 97 → 121 | Adds signed A2 show assertions; existing pre-key refusal scenarios remain, with disposable-clone cleanup. |
| 116 → 148 | Restores unsigned ADR-012 from the bound historical blob so digest/TTY/dirty-tree/receipt/unrelated-branch refusals still exercise unsigned inputs. |
| 184 → 217 | Adds disposable A2 fixtures and tests for full preview/no writes or key inspection, every changed pin, missing/repeated late text, wrong key, pre-staging recheck, write/add/commit rollback, one exact verified ACCEPT commit, and amendment-only REJECT. ACCEPT also asserts SEC-103 ancestor-branch reuse preserves the source branch. |

### Second parent → merge: Python

| Old → new | Review |
| --- | --- |
| 16 → 16 | Updates branch documentation to dated feature namespace and ancestor-only reuse. |
| 39 → 41 | Replaces retired fixed branch constant with `A4.BRANCH`. No pin changes. |
| 356 → 358 | Uses SEC-103 branch description and delegates target selection to `A4.target_branch()`; A2 preview preparation remains unchanged. |
| 429 → 426 | Uses `A4.select_branch()` inside existing write/stage/commit rollback handling; no other change to `sign()`. |

### Second parent → merge: JavaScript tests

| Old → new | Review |
| --- | --- |
| 1 → 1 | Restores SEC-103 contract commentary; A2 commentary remains. |
| 10 → 17 | Imports SEC-103 signing/branch fixtures. |
| 23 → 31 | Adds immutable reviewed-source ref, retired-owner-branch replacement test, shared branch cases and reusable private clone. |
| 41 → 79 | Strengthens signed-item show assertions; retains unsigned digest comparisons. |
| 77 → 121 | Adds signed A2 regression and moves signing refusals out of the real repository into disposable clones; all refusal assertions remain. |
| 119 → 164 | Removes only a redundant local A5 declaration; the same path is now declared at module scope. |
| 151 → 195 | Replaces obsolete fixed-owner-branch collision with non-ancestor dated-feature-branch refusal; shared cases also exercise ahead refusal. |
| 183 → 230 | Uses the receipt-bound unsigned Git blobs, asserting their SHA-256 against unchanged production pins before writing fixture inputs. Does not repin signed documents. |
| 301 → 355 | Adds explicit prepared-decision recheck regression asserting unchanged files, HEAD, exact index and status after refusal. |
| 332 → 409 | Updates ACCEPT expectation to approved dated ancestor reuse and asserts old owner branch unchanged; all original commit/signature/path/content/digest/custody/no-activation assertions remain. |

## Pin provenance

No pre-existing first-parent pin and no second-parent pin changes in this merge.
All five A2 pins match unsigned source
`11fa0651f6cfb812af9d7ef74b93886f9eb89b84`, explicitly bound by the owner's receipt.
The fixture reads those historical blobs and asserts their digest; it does not
silently accept today's signed bytes or update production pins.

Historical qualification: `git diff 44e440bb30 HEAD^2 -- scripts/sign-owner-receipt.py`
does show an earlier invariants-only pin change from `f6355113...` to
`99a1604a...`. `git log 44e440bb30..HEAD^2` identifies its pre-signature commit
`11fa0651f6` ("rebind the ADR012-A2 invariants pin to dev c8d7abbdaa"). This is
not a merge-resolution change. The independent digest comparison here verifies
the actual unsigned source and its receipt binding rather than asserting that
no pin has ever changed in history. No pin was edited in this review.

## Execution evidence from this session

Prerequisite command:
`python3 "$HOME/Library/Application Support/BrightPath/tools/workers/mem-guard.py" --wait 600`

    OK level=1 swap_rate=0p/s available=78.7GB swap_used=0.7GB

Install before testing: `nice -n 10 pnpm install --frozen-lockfile --prefer-offline`

    Lockfile is up to date, resolution step is skipped
    Already up to date
    Done in 1m 17.9s

Named test command: `nice -n 10 node --test scripts/sign-owner-receipt.test.mjs`
(Node's single-file run executes the registered cases sequentially.)

    ℹ tests 21
    ℹ pass 21
    ℹ fail 0
    ℹ cancelled 0
    ℹ skipped 0
    ℹ todo 0
    ℹ duration_ms 96263.223791

Read-only command: `python3 scripts/sign-owner-receipt.py list`

    ADR012-A2: ADR-012 Amendment A2 (Flutter at v1 launch; design acceptance, not activation) | modes: ACCEPT, REJECT

Read-only command: `python3 scripts/sign-owner-receipt.py ADR012-A2 show`

    Already signed by the owner: docs/architecture/ADR/ADR-012-AMENDMENT-A2-V1-NATIVE-AT-LAUNCH.md: Status: ACCEPTED BY THE OWNER 2026-12-13 CST — SIGNED
    SHOW COMPLETE: nothing changed; no key/config inspection, no signature, no network

Static evidence command: `python3 docs/evidence/a2-merge-20261213/verify-merge.py`

    SOURCE: merge 910eb3e9db has first parent a8cbe8fb51 and second parent 16ef9e6b79
    SOURCE: both reviewed signing files remain byte-identical to merge 910eb3e9db
    A2: every second-parent function is retained; sign differs only by SEC-103 branch selection
    A2: pre-staging prepare_changes recheck, full-path staging, rollback and post-commit checks are unchanged
    SEC-103: branch helpers and all shared branch-case assertions are byte-identical to 8c98154aac
    TESTS: every directly named test from both parents and the SEC-103 shared branch cases are present
    PINS: no existing first-parent pin or second-parent pin changed in the merge
    PINS: all five A2 pins match the owner-receipt-bound unsigned source 11fa0651f6
    STATIC REVIEW: PASS; behavioral results and hunk-by-hunk assessment are recorded in REVIEW.md

The named suite's signing/verification is confined to its disposable repositories
and generated throwaway identities, as expressly permitted by the job. No
ACCEPT/REJECT command or commit-signature verification was invoked against the
working repository. The evidence commit is unsigned; the owner receipt and
signing code are not modified. No production system or lifecycle state was
changed. No backend module, endpoint, DTO, Prisma query or crypto call was edited,
so backend coverage, projection generation and changed-script ESLint requirements
are not triggered by this evidence-only change.
