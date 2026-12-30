# P1 / roadmap 16 — clean production-build retention

The initial implementation and executions below are historical. Publication
integrity and retained-evidence acceptance corrections are recorded in
`p1-clean-build-retention-r1.md`; that follow-up supersedes the initial
publication and validation claims and raises the receipt-suite floor to 27.

## Boundary and specification integrity

T2 implements only the G2.2 clean-input retention integration obligation under
INV-VERIFY-037. The starting source commit was
`f6c382cbaa858222b436611c415dac76c41bf364` on
`feature/p16-clean-build-retention-20261206`, with no pre-existing worktree
changes.

The premise was checked against the implementation: retention already preserved
exact emitted files, artifact/catalogue digests, HEAD and the tracked diff, and
already refused a build catalogue not matching the catalogue committed at HEAD.
It did not reject dirty inputs, and gate [6] did not invoke it after building.
The production build already ran both artifact and catalogue verifiers; neither
verifier nor its rejection criteria needed replacement.

The authorized outcome is falsifiable: any staged, unstaged or non-ignored
untracked input accepted by strict retention, any stale catalogue accepted, any
successful receipt written on those rejections, or retention invoked after a
failed build invalidates this implementation. Candidate selection, signed
manifests and release admission remain separate authorities.

## Delivered contract

- `scripts/retain-backend-build-receipt.mjs [ROOT] --require-clean` requires a
  clean repository index/worktree, including non-ignored untracked inputs. The
  check precedes artifact reads and receipt-directory creation.
- Receipts retain the exact artifact inventory and catalogue bindings and add
  HEAD tree, index digest, input-status digest, `input_clean` and
  `acceptance_mode`. Input state is checked again before publication.
- Default `engineering` mode remains available, explicitly labelling dirty
  inputs instead of presenting their HEAD as clean-commit provenance.
- Stale-catalogue rejection and refusal to overwrite a prior retained receipt
  remain intact. Rejection emits no new success message or successful receipt.
- Gate [6] runs `--selftest` and strict retention only in the successful-build
  branch, propagating selftest/retention failures. The suite floor is 12.
- INV-VERIFY-037 cites the command, hostile/clean selftest, gate and proof
  suite.

## Executed verification before the final commit

These are this session's executions, not copied historical results. The parent
source commit is the SHA above; the implementation was still uncommitted during
these checks. These runs alone are not clean-final-commit provenance.

The tested script bytes, from `shasum -a 256`, were:

| Input                                      | SHA-256                                                            |
| ------------------------------------------ | ------------------------------------------------------------------ |
| `scripts/retain-backend-build-receipt.mjs` | `f2644329f5d8594d3114be6cc0a65c9dc77b4682c6fa0cede633128dca73458b` |
| `scripts/backend-build-receipt.test.mjs`   | `dfee631632119b2d20a5cf10a7501f905f6aa967840cd99d8cf63a8bd0730cac` |
| `scripts/ci-local-gates.sh`                | `a907c658d46755cb699be517cff0ae16fa6cfe56c3c8a6ec333e4ec5fc78b34d` |

| Command / experiment                                                                                                                                                         | Exit         | Actual result                                                                                                                                                                                                                        |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Test-first: `node --test --test-concurrency=3 scripts/backend-build-receipt.test.mjs`, before implementing strict mode                                                       | 1            | `ℹ tests 11`, `ℹ pass 4`, `ℹ fail 7`                                                                                                                                                                                                 |
| `env -i PATH="$PATH" HOME="$HOME" TMPDIR="$TMPDIR" NODE_ENV=production npm --prefix backend run build`                                                                       | 0            | `PASS: backend build artifact is complete (7800 source modules, 7800 emitted modules, 28467 local edges)`                                                                                                                            |
| Same production build, catalogue verification                                                                                                                                | 0            | `PASS: operation catalogue matches the built artifact (sha256:7e0632feee290fc1a19e87fe41cea4e9c0b52c4c2c677ce2690bc6e7a31987a2 count=3317 built_routes=2908 withheld=325); receipt dist/operation-catalogue.build.json`              |
| `node --test --test-concurrency=3 scripts/backend-build-receipt.test.mjs scripts/backend-build-catalogue.test.mjs scripts/backend-build-artifact.test.mjs`, after rebuilding | 0            | `ℹ tests 31`, `ℹ pass 31`, `ℹ fail 0`, `ℹ skipped 0` (12 receipt, 12 catalogue, 7 artifact cases)                                                                                                                                    |
| `node scripts/retain-backend-build-receipt.mjs --selftest`                                                                                                                   | 0            | `ℹ tests 12`, `ℹ pass 12`, `ℹ fail 0`                                                                                                                                                                                                |
| Real dirty worktree: `node scripts/retain-backend-build-receipt.mjs . --require-clean`                                                                                       | 1            | `Error: dirty build inputs: --require-clean requires no staged, unstaged or non-ignored untracked inputs; commit the candidate and rebuild`; `DIRTY_REAL_TREE_SUCCESS_RECEIPT=absent` from the subsequent absence check              |
| Mutation: remove the strict dirty-input rejection, run the complete receipt suite                                                                                            | 1 (expected) | `ℹ tests 12`, `ℹ pass 8`, `ℹ fail 4`; all four dirty-input rejection tests failed with `0 !== 1`                                                                                                                                     |
| Restore the rejection and rerun the complete receipt suite                                                                                                                   | 0            | `ℹ tests 12`, `ℹ pass 12`, `ℹ fail 0`; `RESTORED_GUARD_EXIT=0`                                                                                                                                                                       |
| `node scripts/check-spec-traceability.mjs --selftest && node scripts/check-spec-traceability.mjs`                                                                            | 0            | `PASS: 32 selftest cases`; `spec traceability: 405 clauses, 104 gates, 390 mechanical, 13 PROCESS, 0 UNENFORCED, 403 falsifiable / 0 not, 403 justified`; `PASS`                                                                     |
| `node scripts/check-gate-floors.mjs --selftest && node scripts/check-gate-floors.mjs`                                                                                        | 0            | `PASS: gate-floor selftest — 36 shapes classified correctly`; `PASS: all 104 gates parsed and 390 active gate sources scanned (300 JS, 40 Python, 21 shell, 28 workflows, 12 hooks); every tree walk has a non-empty per-root floor` |
| `backend/node_modules/.bin/prettier --check scripts/retain-backend-build-receipt.mjs scripts/backend-build-receipt.test.mjs`                                                 | 0            | `All matched files use Prettier code style!`                                                                                                                                                                                         |
| `node --check scripts/retain-backend-build-receipt.mjs && node --check scripts/backend-build-receipt.test.mjs && bash -n scripts/ci-local-gates.sh`                          | 0            | `SOURCE_SYNTAX_EXIT=0` from the command's exit capture                                                                                                                                                                               |

The first combined run, before rebuilding the existing dist, returned 30 passes
and one real-artifact catalogue failure (15 orphan bindings). No assertion or
catalogue was changed to hide it. The credential-free production rebuild above
resolved it, and the complete selection then passed against that fresh artifact.

The receipt tests exercise clean success; unstaged, staged, untracked and
staged-then-worktree-restored rejection; stale-output rejection; no receipt or
success line after rejection; dirty engineering labelling; exact copied bytes
and digests; immutable prior receipts; unknown-option refusal; and executable
shell-gate success/failure propagation. Fixture artifacts are explicitly test
fixtures, not substituted production-build evidence.

## Clean final-commit receipt

The final clean-commit execution is deliberately external to this tracked note:
a commit cannot contain a receipt naming its own commit without changing that
commit. After committing the complete change once, run the credential-free
production build again, followed by the exact gate acceptance command:

```sh
export TMPDIR="$HOME/.hermes/cache/scratch"
env -i PATH="$PATH" HOME="$HOME" TMPDIR="$TMPDIR" NODE_ENV=production npm --prefix backend run build &&
  node scripts/retain-backend-build-receipt.mjs . --require-clean &&
  node scripts/retain-backend-build-receipt.mjs . --check --require-clean
```

The retained evidence location is the path returned by
`git rev-parse --git-path backend-build-receipt`, resolved from the repository
root. Its `receipt.json` supplies the actual final source commit, tree, input
bindings, catalogue digest/count, artifact digest and file count; its `dist/`
contains the measured bytes. The command output supplies the actual success line
and exit status in the worker report. This note does not predeclare that
post-commit execution successful. The final report must use the supported
read-only `--check --require-clean` command immediately before accepting it.

A pre-existing receipt is never silently replaced. Preserve it separately under
an audited name before a later candidate run; an existing target is a refusal,
not proof of the new candidate. Reverting the script/gate/clause changes is the
local containment action; no deployment or migration is part of this task.

## Preflight disposition and remaining work

- G2.2 clean-input retention integration: implemented and locally verified by
  the boundary/mutation tests and executable gate-branch fixture. Clean
  final-commit production acceptance is evidenced only by the post-commit
  retained receipt and final command log described above.
- G2.2 overall remains PARTIAL. Neither the unchecked production-build row at
  `docs/architecture/PREFLIGHT_CHECKLIST.md:57` nor the historical PARTIAL row
  in `docs/evidence/preflight-v1-rows-20261130.json` is promoted to MET.
- Candidate selection, graph admission, owner signing/quorum/key custody, signed
  profile/manifest validation and release admission are not established by this
  engineering receipt. They need their separate approved evidence and owner
  ceremonies under INV-AUTHZ-028 / ADR-007.
- Full local CI, canonical backend suite/coverage, Tier A convergence,
  independent release-boundary review, Docker/PostgreSQL/staging/device and live
  production proof are NOT RUN by this bounded worker. The orchestrator must run
  the canonical exact-tree verification and applicable release/owner gates
  separately; this work neither runs nor claims those operations.
