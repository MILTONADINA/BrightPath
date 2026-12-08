# P1 / roadmap 16 — independent-verifier corrections (R1)

## Scope and specification integrity

The reviewed parent is `05a1bc101d50513b9b98009e9ccebe9e5278cc3c` on
`feature/p16-clean-build-retention-20261206`. The independent verifier's three
reproductions are the authorized acceptance criteria under INV-VERIFY-037:

1. Changing emitted bytes between inventory and copying must not publish a
   receipt with a digest for different retained bytes.
2. Changing tracked source immediately before copying must not publish
   `input_clean=true` or leave a successful receipt.
3. A supported retained-receipt check must reject an older HEAD even when the
   catalogue is unchanged, validate retained bytes, and gate evidence
   acceptance.

The first two criteria challenge the publication boundary rather than assuming
that an inventory of live `dist/` proves the subsequent copy. The third
challenges stale-evidence reuse rather than treating an unsupported option's
usage error as successful validation. These are corrections to the existing
engineering-evidence contract, not release authority or product/API changes.

## Implementation and recovery

- Retention copies to a unique staging directory beside the final target while
  holding an exclusive publisher lock. It inventories and hashes the copied
  bytes, compares the catalogue binding and metadata, writes the staged receipt,
  and rechecks HEAD/tree/index/status/tracked diff after copying. Only an atomic
  directory rename exposes the final receipt. Failure removes staging and the
  owned lock; prior evidence is not overwritten.
- `node scripts/retain-backend-build-receipt.mjs [ROOT] --check` reads retained
  evidence without copying or writing. It checks schema/mode, current HEAD and
  tree, index/diff/status bindings, inventory, file digests and catalogue
  bindings/counts. It does not require the mutable live `backend/dist/` bytes to
  remain unchanged. `--require-clean` additionally requires strict clean-input
  evidence, not engineering-mode evidence.
- Gate [6] now chains build success, selftest, strict retention and strict
  `--check`, propagating every failure. Its receipt-suite floor rises from 12 to
  27; no existing assertion is removed or weakened.
- INV-VERIFY-037 and the existing clean-final-commit runbook name staged
  publication and the supported acceptance check. Historical executions in
  `p1-clean-build-retention.md` are not substituted for R1 evidence.
- Containment is to refuse acceptance on a failed check and preserve the prior
  receipt separately before building a new candidate. Reverting these scoped
  script/gate/clause changes is local recovery; no deployment, migration or
  release approval is part of this task.

## Executed regression and mutation evidence

These runs occurred before the final task commit. The command log binds the
actual outputs; the post-commit production build and receipt checks belong in
that external log because a tracked note cannot name its own final commit.

The regression command is
`TMPDIR="$HOME/.hermes/cache/scratch" node --test --test-concurrency=3 scripts/backend-build-receipt.test.mjs`.
The test-first execution used the same Node test selection before implementing
the corrections.

Tested script inputs from `shasum -a 256`:

| Input                                      | SHA-256                                                            |
| ------------------------------------------ | ------------------------------------------------------------------ |
| `scripts/retain-backend-build-receipt.mjs` | `5e446b38184963e2b9b482176517268ffa37237a5b9fecf5d9940be7e19b54b5` |
| `scripts/backend-build-receipt.test.mjs`   | `dc7d9b934cb95c47fc824ed3c97eae89c930edf65b86daf277031833822bc3ce` |
| `scripts/ci-local-gates.sh`                | `791cfcc181148acbaa75524e5ed6b043ea8e5996643676bb7bd6b83961039a4e` |

| Run                                                                       | Exit         | Observed result                                                                                                                             |
| ------------------------------------------------------------------------- | ------------ | ------------------------------------------------------------------------------------------------------------------------------------------- |
| Test-first against the reviewed implementation                            | 1            | `ℹ tests 27`, `ℹ pass 11`, `ℹ fail 16`; both copy-race probes reproduced successful publication and the stale check failed on a usage error |
| Corrected implementation                                                  | 0            | `FIXED_RECEIPT_EXIT=0`, `ℹ pass 27`, `ℹ fail 0`                                                                                             |
| Mutation: remove staged copied-byte validation                            | 1 (expected) | `MUTATION_COPIED_INVENTORY_EXIT=1`; artifact-change publication test failed                                                                 |
| Mutation: move the final source recheck before copying                    | 1 (expected) | `MUTATION_POST_COPY_SOURCE_EXIT=1`; source-change publication test failed                                                                   |
| Mutation: remove current-HEAD comparison                                  | 1 (expected) | `MUTATION_HEAD_BINDING_EXIT=1`; older-HEAD/same-tree/same-catalogue test failed                                                             |
| Mutation: remove retained-byte validation from `--check`                  | 1 (expected) | `MUTATION_RETAINED_BYTES_EXIT=1`; four retained-corruption tests failed                                                                     |
| Mutation: remove `--check` from gate [6] acceptance                       | 1 (expected) | `MUTATION_EVIDENCE_ACCEPTANCE_EXIT=1`; executable gate-branch test failed                                                                   |
| Restore all guards and gate wiring                                        | 0            | `RESTORED_RECEIPT_EXIT=0`, `ℹ pass 27`, `ℹ fail 0`                                                                                          |
| Final selftest after adding initialized-directory absence-scan assertions | 0            | `FINAL_SELFTEST_EXIT=0`, `ℹ tests 27`, `ℹ pass 27`, `ℹ fail 0`, `ℹ skipped 0`                                                               |

The suite also preserves clean/dirty/stale-catalogue retention, exact copied
bytes, prior-receipt immutability, unknown-option rejection and failed-build
propagation. Additional cases exercise invisible staging, copy-failure cleanup,
read-only current acceptance, changed source/index/untracked input/tree,
retained corruption, engineering-mode rejection and validation failure
propagation. The older-HEAD fixture makes an empty commit and asserts that both
tree and catalogue are unchanged, so neither a tree-only nor a catalogue-only
checker can satisfy the regression.

The first gate-floor run detected the new absence scan without a corpus floor
(`GATE_FLOORS_EXIT=1`). The test now asserts a nontrivial initialized Git
inventory including HEAD, objects and refs before asserting publication/staging
absence. The restored checker returned `GATE_FLOORS_EXIT=0`; the gate-floor
ratchet itself is unchanged.

## Supporting checks already executed

- Combined receipt/catalogue/artifact selection with
  `node --test --test-concurrency=3`: `BUILD_BOUNDARY_REGRESSIONS_EXIT=0`,
  `ℹ tests 46`, `ℹ pass 46`, `ℹ fail 0`, `ℹ skipped 0`; this includes the real
  built-artifact catalogue check, not only fixtures.
- Isolated backend typecheck: `BACKEND_TYPECHECK_EXIT=0`.
- Spec-traceability selftest/current check: `SPEC_TRACEABILITY_EXIT=0`.
- Tenancy-invariants check: `TENANCY_INVARIANTS_EXIT=0` (existing findings
  remain within its sealed baseline; this is not a zero-finding claim).
- OpenAPI breaking check: `OPENAPI_BREAKING_EXIT=0`.
- OpenAPI response-schema check: `OPENAPI_RESPONSE_SCHEMAS_EXIT=0` (existing
  schema omissions remain sealed; no exception or baseline was changed).
- Focused recommended JavaScript ESLint rules: `ESLINT_EXIT=0`.
- Script/runbook formatting and script/shell syntax: `FORMATTING_SYNTAX_EXIT=0`.
  Whole-spec formatter churn was removed; only INV-VERIFY-037 is edited.

## Limits

This is bounded local implementation and regression evidence. Full local CI,
canonical backend suite/coverage, Tier A convergence, independent re-review,
release signing/admission, staging/device and live-production verification are
not established here. G2.2 is not promoted to MET, and no lifecycle state or
release authority is edited. The orchestrator owns subsequent exact-tree
canonical verification and independent acceptance.
