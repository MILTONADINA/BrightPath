# N9 / roadmap item 35 — custody ADR gate binding

## Scope and authority

This is local implementation and fixture evidence for ADR-012 O9 and
`INV-VERIFY-082`, not native release approval, ADR acceptance, graph admission,
code convergence, or device/runtime evidence. No preflight, register,
requirement, or lifecycle row is marked met by this document.

The source baseline is `5ffa0132fdea2b6b1c4bfa26911a780f1cbb98e1`, on
`feature/p35-native-adr-gate-binding-20261206`. The session recorded
`PROOF_DATE_UTC=2026-12-07T06:15:03Z` with
`date -u '+PROOF_DATE_UTC=%Y-%m-%dT%H:%M:%SZ'`. Runtime probes returned
`Python 3.14.9` and `v26.14.0` (Node). The shell session selected the installed
Python 3.14 interpreter and set `TMPDIR=/Users/milto/.hermes/cache/scratch`;
fixtures were isolated there. The workflow selftest is capped at three workers.

ADR-012's O9 row says to resolve the ADR id to an existing Accepted document
carrying the custody marker. Its owner-decisions section records O9 as decided
at that recommended default. The existing approval script instead explicitly
said it did not resolve the id. The existing invariant's Limits field repeated
that old limitation. The scoped equivalent therefore also updates only the
`INV-VERIFY-082` clause in `PLATFORM_INVARIANTS_SPEC.md`; leaving that limit
unchanged would contradict both the new guard and the owner decision.

The implementation preserves every previous approval-record validation. A
well-formed `ADR-NNN` id must additionally resolve under `docs/architecture/ADR`
to `ADR-NNN-*.md`, with Accepted first Status and the
`Custody-Evidence: INV-SEC-022` marker in the same regular UTF-8 file. Status
and marker vocabulary follow `scripts/verify-session-custody-claims.mjs`.
Symlinked directories/files, unreadable matching files and non-regular matching
entries fail closed. An unsigned amendment may share the id but supplies no
acceptance: the real tree already contains both ADR-012 and its unsigned A1
draft. Evidence cannot combine Accepted status from one file with a marker in
another.

All positive approval records and Accepted ADRs in these tests are SYNTHETIC,
temporary fixtures. They are not owner decisions and do not enable a profile. No
real native approval record or custody ADR is created or edited.

## Executed red/green proof

The new matrix was first run against the unchanged baseline approval script:

- Command: `bash scripts/test-flutter-workflow-guards.sh`.
- Actual test exit: `BASELINE_WITH_O9_TESTS_EXIT=1` (the outer command checked
  this expected failure and exited 0).
- Output:
  `native-release cases: 24 approval records, 25 custody ADRs, 13 refs, 19 failures`.
- Example falsifier:
  `FAIL: native-release gate: scripts/check-native-release-approval.sh: case 'missing ADR file' exit 0, expected non-zero`.
- The same failing run accepted Proposed, markerless and wrong-id ADR fixtures.

After implementing the binding:

| Command                                                                                                                                                                                   | Actual result line                                                                                                                                                                                             | Exit                           |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------ |
| `bash scripts/test-flutter-workflow-guards.sh --selftest`                                                                                                                                 | `selftest cases: 4 accept, 40 reject, 0 misclassified`                                                                                                                                                         | `O9_SELFTEST_EXIT=0`           |
| `bash scripts/test-flutter-workflow-guards.sh`                                                                                                                                            | `native-release cases: 24 approval records, 25 custody ADRs, 13 refs, 0 failures`                                                                                                                              | `O9_GUARDS_EXIT=0`             |
| `bash -n scripts/check-native-release-approval.sh scripts/test-flutter-workflow-guards.sh && shellcheck scripts/check-native-release-approval.sh scripts/test-flutter-workflow-guards.sh` | `O9_SHELL_CHECK_EXIT=0`                                                                                                                                                                                        | 0                              |
| `node --test --test-concurrency=3 scripts/verify-session-custody-claims.test.mjs`                                                                                                         | `ℹ pass 11`; `ℹ fail 0`                                                                                                                                                                                        | `CUSTODY_VERIFIER_TEST_EXIT=0` |
| `node scripts/check-spec-traceability.mjs`                                                                                                                                                | `spec traceability: 405 clauses, 104 gates, 390 mechanical, 13 PROCESS, 0 UNENFORCED, 403 falsifiable / 0 not, 403 justified`; `PASS`                                                                          | 0                              |
| `node scripts/check-tenancy-invariants.mjs`                                                                                                                                               | `tenancy invariants: 537 findings (TENANCY-001=530, TENANCY-002=7); 210 current / 210 recorded identities; 11 sanctioned IDENTITY_LIFECYCLE decisions; 316 triaged BASELINE; 9236 tenant-scoped calls scanned` | 0                              |
| `node scripts/check-openapi-breaking.mjs`                                                                                                                                                 | `PASS: openapi backward compatible (1407 released paths, 1740 operations, 869 reviewed exception(s))`                                                                                                          | 0                              |
| `node scripts/check-openapi-response-schemas.mjs`                                                                                                                                         | `PASS: 3196 operations / 3146 success responses; 1361 schema omissions (exact baseline sealed)`                                                                                                                | 0                              |

`node scripts/check-openapi-freshness.mjs` also completed with exit 0 and
printed
`PASS: backend/openapi.json exactly matches a fresh deterministic export` and
`OPENAPI_FRESHNESS_EXIT=0`. It built and exported into isolated scratch storage;
no tracked OpenAPI artifact was regenerated or changed.

The normal guard suite was additionally repeated in three fresh processes with
`for run in 1 2 3; do output=$(bash scripts/test-flutter-workflow-guards.sh 2>&1); rc=$?; printf '%s\n' "$output"; printf 'O9_FRESH_PROCESS_RUN=%s EXIT=%s\n' "$run" "$rc"; if [ "$rc" -ne 0 ]; then exit "$rc"; fi; done`.
Each reported the same zero-failure matrix, ending with
`O9_FRESH_PROCESS_RUN=1 EXIT=0`, `O9_FRESH_PROCESS_RUN=2 EXIT=0`, and
`O9_FRESH_PROCESS_RUN=3 EXIT=0`. This is repetition evidence, not a lifecycle
ledger closure or convergence claim.

The tenancy and response-schema checks preserve existing debt; their successful
exits are not zero-finding claims. No threshold, baseline, ratchet or exception
was changed.

The four new selftest mutations bypass, separately, ADR resolution, document
status, the custody marker, and the cited id filter. Each must make the real
fixture matrix fail for that guard's own diagnostic. The intact and benign
workflow fixtures must still pass. The normal matrix retains all 24 previous
approval cases and all 13 ref cases, adding 25 ADR cases (five labelled
synthetic positive cases and 20 hostile cases). It exercises missing, Proposed,
markerless, wrong-id/prefix, empty/status variants, split evidence, invalid
UTF-8, symlink and directory inputs, plus unsigned-amendment coexistence.

A session Python preservation audit used
`git show 5ffa0132fdea2b6b1c4bfa26911a780f1cbb98e1:<script>` and `read_file` to
compare the old and current validation body byte-for-byte after removing only
the new ADR call. It also compared the approval and ref matrices with Python
ASTs (normalizing only the positive fixture's synthetic label). Its assertions
completed with `PRESERVATION_AUDIT_EXIT=0` and printed:

- `PRESERVATION: all pre-existing approval validation code is byte-identical; only ADR evidence validation was added`
- `PRESERVATION: all 24 approval fixtures and 13 ref fixtures retained; positive label explicitly synthetic`
- `O9 ADR FIXTURES: 25 cases; 5 synthetic positives; 20 hostile negatives`

## Source binding and containment

`shasum -a 256 scripts/check-native-release-approval.sh scripts/test-flutter-workflow-guards.sh docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md`
returned:

- `e25600c4f6c7ca7fdb470ab3d3d8ce98ad8d6d7a4acc8a8b017c194a115eac64  scripts/check-native-release-approval.sh`
- `8dbf6decc164db4a3b14e3e54bd83ab932d2eb2f0062529602f8cd96170f191a  scripts/test-flutter-workflow-guards.sh`
- `4b969d1e99379fa3772d28e3762b0e82f3bde34e0969c9f1a31aafe8dcb6e6b6  docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md`

`NATIVE_RELEASE_PROFILE=native-android-production bash scripts/check-native-release-approval.sh`
returned the expected exit 1 (`REAL_NATIVE_APPROVAL_EXIT=1`) and:

`::error::Native release profile is DISABLED: docs/architecture/native-release-profile-approval.json is missing. Publishing requires the accepted session-custody ADR and an approved release profile.`

`git diff --exit-code 5ffa0132fdea2b6b1c4bfa26911a780f1cbb98e1 -- docs/architecture/ADR/ADR-012-NATIVE-SESSION-CUSTODY.md docs/architecture/ADR/ADR-012-AMENDMENT-A1-DRAFT.md docs/architecture/native-release-profile-approval.json`
and an absence check for the real approval file completed with
`NATIVE_CONTAINMENT_AUDIT_EXIT=0` and
`REAL_NATIVE_EVIDENCE_UNCHANGED=1; APPROVAL_RECORD_ABSENT=1`.

This moves only item 35's N9 / O9 gate-binding slice and the corresponding
`INV-VERIFY-082` enforcement in local gate [22]. It does not complete roadmap
item 35, O11, any native approval/preflight/requirement/register row, Tier B9,
ADR or threat-model acceptance, F/D evidence, independent security review, store
release, or production activation. Those remain outside this proof; the real
approval record remains absent. The workflow tools used by the guard tests are
isolated stubs, not Flutter builds or device tests. The trusted local proof
boundary is Bash, Python/Node standard libraries, Git fixture operations, and
the real gate scripts. Broader canonical suites, CI-wide convergence, and a
fresh-context independent review are not claimed.

Failure is observable as the native guard's non-zero exit and `::error::`
diagnostic before publishing. Containment is to keep the profile disabled;
rollback would be a reviewed revert of this bounded change, not an approval or
activation action. No deployment, provider call, migration, Docker operation,
network access, or secret read was needed for this proof.
