# Combined-train Jest reconciliation — 2026-12-09

Scope: the worker checkout initially at `f865b1c82c`, compared with `origin/dev`
at `2e45658698`. This is local diagnostic evidence, not a canonical full-backend
receipt, release approval, deployment or migration proof. The full suites and
merge battery remain the orchestrator's responsibility.

## Ground truth and decisions taken

The five named suites reproduced the reported nine failures together:
`Tests:       9 failed, 118 passed, 127 total` (exit 1). After reconciliation,
the same five suites returned `Tests:       127 passed, 127 total` (exit 0).
Each failing suite was also exercised individually. All Jest invocations used
`--runTestsByPath` and `--maxWorkers=2`; no full backend suite was run.

The nine failures were stale fixtures/census assumptions, not defects in the
stricter production boundaries. Production upload verification, quarantine,
immutable promotion, current-authority checks, dispatch admission and portal
COEP enforcement were left intact.

The request's assumption that every collision comprises two newly brought-in
commits is not true for these tests: `git log origin/dev..HEAD -- <test>` is
empty for the five original test files. The table identifies the incoming change
and the inherited test-side commit rather than inventing a second train commit.
`62201359c5` is formatting-only; the header acceptance behaviour originates in
`e131632f0d`.

| Original failing test                                                  | Commits meeting                       | Intended behaviour and repair                                                                                                                                                                                                                                                                                                                                                |
| ---------------------------------------------------------------------- | ------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Feature 73 FR-008, confirmation quarantines and scan decides usability | `bc40124fa2` + inherited `d211aeb826` | INV-STORAGE-031 wins: valid reserved MIME, exact size and PDF-signature bytes must precede quarantine. Repair the shared positive fixture; keep every scan/attach/read assertion.                                                                                                                                                                                            |
| Feature 73 FR-009, staging overwrite and immutable promoted reads      | `bc40124fa2` + inherited `d211aeb826` | Start with genuinely matching reserved PDF bytes; an overwrite still becomes REJECTED and only the immutable promoted copy is read.                                                                                                                                                                                                                                          |
| Feature 73 FR-010, per-request authority and residual lifetime         | `bc40124fa2` + inherited `d211aeb826` | Satisfy the reserved-byte prerequisite, then retain the next-request denial and exact residual-lifetime assertions.                                                                                                                                                                                                                                                          |
| Feature 73 FR-012, resolved storage/Edge/relay errors                  | `bc40124fa2` + inherited `d211aeb826` | A valid quarantine fixture reaches the intended failed promotion; the QUARANTINED row-retention assertion remains unchanged.                                                                                                                                                                                                                                                 |
| Files integration, successful confirm returns 201 and metadata         | `bc40124fa2` + inherited `a865bac5a6` | The provider label alone cannot establish image bytes. Supply JPEG-signature bytes and matching reservation/provider sizes; return the actual persisted lifecycle state from the Prisma double. Add explicit QUARANTINED and absent-signed-URL assertions.                                                                                                                   |
| G3.3 first-half guard census                                           | `314fe45204` + inherited `047e777113` | Map dispatch to its actual CommDispatchCapabilityGuard, not finance and not NOT_PROVEN. Measure the 124-entry catalogue: 62 first-half entries, 47 guard-decided and the unchanged 15 NOT_PROVEN.                                                                                                                                                                            |
| G3.3 communication.dispatch.accept authority scenarios                 | `314fe45204` + inherited `047e777113` | Exercise the real deciding guard with sender-bound stored audience/message/participant/language data and a scoped revocable test source. Positive and sibling-naming requests retain A1 scope; foreign grants, impersonation and next-request revocation refuse. Explicitly prove that the production DenyAll source still refuses. No release or grant source is activated. |
| Provider-custody AC-001, staging overwrite cannot become usable        | `bc40124fa2` + inherited `d211aeb826` | Use reserved PDF-signature bytes before testing overwrite refusal. Preserve the exact confirmed-hash assertion, updating its input with the fixture.                                                                                                                                                                                                                         |
| Security-header AC-001, broad origins and missing cache controls fail  | `e5fc9214bf` + inherited `e131632f0d` | The T03 static-portal credentialless COEP requirement wins. Add it to the positive capture fixture and add a missing-COEP negative capture; retain broad-origin and cache-control denials.                                                                                                                                                                                   |

### Exact expectation changes

- `backend/src/common/graph-provider-custody-acceptance.spec.ts`: the exact
  confirmed digest remains mandatory; its input changes from `approved-bytes` to
  `%PDF-1.7\napproved-bytes`, matching the newly signature-valid fixture.
- `backend/src/common/tenancy/G3.3.first-half-operations.spec.ts`: the exact
  guard-decided count changes from 40 to the measured 47, while NOT_PROVEN stays
  exactly 15. The missing-guard prohibition is retained and dispatch's deciding
  guard is pinned explicitly.
- No old assertion is deleted, no test is skipped, no permission is granted by a
  role wildcard, and no floor, ratchet or baseline is changed.

## Neighbour verification

The tracked `.spec.ts` paths under `src/common`, `src/files`,
`src/communication` and `src/storage` were enumerated and passed together to
Jest with `--runTestsByPath --maxWorkers=2`:

- `Test Suites: 932 passed, 932 total`
- `Tests:       11859 passed, 11859 total`
- `neighbour suites exit_code=0`

Logs are local ignored diagnostics at `backend/train-neighbors.log` and
`backend/train-neighbors-results.log`. Database-owning suites retain their
existing explicit-harness admission behaviour; this is not a claim that a live
PostgreSQL migration battery ran.

## Additional failures discovered in the orchestrator's battery log

The read-only `b69-preaccept-f865b1c82c.log` grew during the task. Its later
failures were read as well as the initial nine-test report.

- `scripts/adr007-release-build.test.mjs`: `314fe45204` inserted dispatch before
  the previously first catalogue entry. The inherited `d8daf580ac` test builds a
  /health probe but selected entry zero. Select the explicit
  `meta.health.liveness` identity instead, retaining all compiled/missing/extra
  route assertions and adding a non-absence assertion. The suite passes 12/12.
- `scripts/stdin-read-encoding.test.mjs`: incoming `1429005f59` introduced an
  encoded stdin read in `scripts/probe-provider-auth.mjs`, conflicting with the
  inherited stdin Buffer-read guard (`51066264fe`). Read a Buffer and decode it
  afterwards; do not run the operational provider probe. The stdin guard passes
  5/5 and the existing local fake-provider tests pass.
- `scripts/security-build-posture.py`: incoming `1429005f59` splits Caddy's
  public Auth surface into explicit read/write/storage routes. The inherited
  network proof (`12ce8ece78`) incorrectly equated destination multiplicity with
  a new upstream. Compare the exact destination set, still requiring both
  `api-gw:8000` and `backend:3000` and rejecting every other destination. The
  actual Caddy/Compose inspection and all 20 hostile fixtures pass.
- `apps/portal/e2e/selfhost-headers-contract.check.mjs`: the copied dist shell
  predates `e5fc9214bf`. A real production Vite build from the current source,
  with application environment cleared, an empty working directory and
  `envDir: false`, repairs the stale local artifact. No source or generated
  artifact is hand-edited. All 12 header/shell contract tests then pass.
- `backend/src/finance/provider-egress-trickle.spec-helper.ts`: incoming
  `5ee212bf6e` redundantly coerced `RequestOptions.timeout` through Number in a
  finance-named helper. The existing money-context invariant flags that shape.
  Pass the already numeric/optional millisecond value directly to setTimeout; no
  cast, exemption, inline suppression or baseline edit is needed. Both consumers
  pass: 2 suites / 8 tests, and the helper's ESLint check is clean.

## Required checks exercised

### Later gate [32] interaction

The battery subsequently reported
`FAIL: portal E2E report: expected-pass total is 84`. The incoming `e5fc9214bf`
selfhost browser suite is discovered by the generic Playwright configuration,
but the inherited report contract (`28cd23a8a2`) did not include its 12
identities. Its style bundle was also absent: the retained failure context
reports `ENOENT` for `apps/portal/test-results/selfhost-style-dist/index.html`.

Gate [32] now builds that existing fixture after the real portal build, with
short-circuit failure propagation. The default Playwright output directory is
`test-results/portal`, so output cleanup cannot destroy the sibling prebuilt
fixture. The exact manifest/report contract grows from 31 files / 135 tests / 74
passes to 32 files / 147 tests / 86 passes; all 61 old skips and all old
identities remain pinned. No suite is excluded or narrowed.

The 12 real selfhost cases pass with both the isolated configuration and the
default configuration. For the latter bounded run, the existing external-server
mode suppresses the unrelated preview-server startup; every request in the
selected test file still targets its own loopback fixture. No staging service
was contacted. All 12 observed identities exactly match their new manifest
entries. The 68 verifier/wiring tests also pass, including mutations removing
the fixture build, masking a build failure and restoring the destructive output
directory. The full gate [32] run remains NOT RUN (orchestrator), so this is a
scoped repair, not a claimed full-E2E pass.

- Backend build type check:
  `NODE_OPTIONS=--max-old-space-size=10240 npx tsc -p tsconfig.build.json --noEmit`
  returned exit 0. The log is `backend/train-tsc.log`.
- `node scripts/check-tenancy-invariants.mjs`: exit 0.
- `node scripts/check-release-catalogue.mjs`: exit 0; 124 entries, zero new
  unmapped bindings and zero failures.
- `node --test scripts/operation-catalogue.test.mjs`: 23/23, exit 0.
- `node scripts/check-spec-traceability.mjs`: exit 0.
- `node scripts/check-behavioural-proofs.mjs`: exit 0.
- `node scripts/check-ratchet-maintenance-policy.mjs`: exit 0.
- `python3 scripts/code-quality-subgates.py unbounded-queries`: exit 0.
- `python3 scripts/code-quality-subgates.py god-files`: exit 0.
- The backend vacuous-test ratchet returned exactly 26 against baseline 26, over
  55,782 tests in 6,821 files, exit 0.
- Cast/suppression scan against origin/dev: zero added, ten removed after the
  worker's changes; the worker-only diff removes two pre-existing casts and
  introduces no prohibited cast or suppression.
- Changed backend files were formatted and checked with zero-warning ESLint.
  Script edits use range formatting to avoid reformatting unrelated source, and
  the recommended JavaScript ESLint rules with Node globals.
- OpenAPI freshness, backwards compatibility and response-schema checks all
  returned exit 0. There is no controller or DTO change and no regeneration was
  needed.
- Maintenance policy, gate floors and the 48-test R122 wiring suite returned
  exit 0. The existing scripts/tests remain registered; no new script, test file
  or migration is introduced.
- Semgrep returned zero findings / zero fingerprints against the unchanged zero
  baseline, with zero scan errors, exit 0.
- The portal vacuous-test ratchet returned 1,443 against baseline 1,443, exit 0.
- The self-check ran: assertion counts do not decrease, the complete diff was
  reviewed, the invariant gates passed, and the same-shape sweep found no other
  stale approved-byte fixture, entry-zero catalogue probe, or encoded stdin read
  outside the scanner's deliberate hostile fixtures. Both trickle-helper
  consumers were identified and executed.

## Remaining owner/orchestrator boundaries

The skip ratchet fails with the exact error:

    FAIL: apps/portal/e2e/student-enrollment.spec.ts: below baseline (skips 2<3 or unmarked 0<0); run --update to lower it

The safe repair would tighten `scripts/.skip-ratchet-baseline.json` after a skip
was removed by `5beab61779`. Worker rule 9 explicitly forbids lowering a
baseline, so this worker does not change it, reintroduce a skip or weaken the
detector. This remains a task-completion blocker requiring the orchestrator's
explicit handling of that instruction boundary.

The battery also reports eight generated gen-l10n files as over 200 lines. The
existing canonical source classifier already excludes exactly those outputs
(`scripts/code-quality-subgates.py`, lines 102–103; mirrored in
`scripts/ci-local-gates.sh`). The real god-file check and its 19 mutation tests
pass. Do not hand-edit generated localization output or broaden an exclusion;
the out-of-repository battery must use the canonical classifier.

The out-of-repository local-required mirror reports
`CANDIDATE URI backend/src/auth/provider-internal-transport.helper.spec.ts 47`.
That source line is an intentionally invalid credentialed-URL rejection fixture,
not a credential. No fixture is hidden or changed merely to silence an
unavailable scanner. The mirror's source is not in this checkout and its success
is not claimed. Gitleaks is run separately with redaction.

Full backend/portal/Flutter suites and the complete merge battery: NOT RUN
(orchestrator). No commit is pushed, no live provider is probed, no deployment
is attempted and no migration is applied.

The last battery read also reports:

    FAIL: discovered 975 portable migration tests; minimum is 1178
    FAIL: only 972/975 portable migration tests passed
    FAIL: discovered 1026 migration tests; minimum is 1229

The three migration test files changed by the incoming train were run here
without a shared database: all 10 PGlite tests pass. The supplied summary does
not identify the other three failing portable cases or retain their errors. No
existing migration is edited, no test floor is lowered and no whole migration or
merge battery is rerun. The failing-case output is needed from the orchestrator
before that remaining finding can be repaired without guessing.
