# P35 native-key separation: R2 multiline interpolation proof

## Requirement and scope

INV-SEC-070 and ADR-012 section 4.7 prohibit portal web-storage access to
native-owned keys. The reviewed rule missed a valid provider-key template with
LF line breaks inside `${project.ref}`. This repair permits interpolation line
breaks while retaining the enclosing-backtick boundary and all existing key
reservations, assertions and controls. This is local implementation evidence,
not merge, release, lifecycle or production approval.

The session began at `913fca005a0dd34146a00adc08c0d35103e2e238` on
`feature/p35-native-key-separation-20261206`, with a clean working tree.

Changed implementation boundaries:

- `.claude/semgrep/brightpath-invariants.yml`: allow LF/CRLF inside the
  interpolation branch, consume lazily rather than swallowing adjacent quoted
  accesses, and correct the newline-exclusion comment.
- `scripts/session-custody-store-scan.test.mjs`: retain the exact multiline
  verifier probe outside the census generator; independently cover CRLF with a
  quoted property, `setItem`, `removeItem` and bracket access. Retain all older
  cases and add clean multiline-suffix and enclosing-backtick controls.

The final source digests from `shasum -a 256` are:

```text
5b46dbbcee540f236a66d9890a94330c19e386256ddeeaecb2ff7a3a34ca95e4  .claude/semgrep/brightpath-invariants.yml
5258187fc11e74e2f97312e66b069bf83aee89280a8490fb654c09bb788277b3  scripts/session-custody-store-scan.test.mjs
```

Commands ran from the repository root. Node tests used `--test-concurrency=3`;
fixture scans used the checked-in Semgrep config with `--jobs=3`; the full
ratchet used `SEMGREP_JOBS=3`. Initial runs inherited the host system temporary
directory. After inspecting `TMPDIR`, final full-suite, freshness and
full-ratchet verification explicitly set
`TMPDIR=/Users/milto/.hermes/cache/scratch`. No shared Supabase stack was
started or reset.

## Test first, repair, mutation and restoration

The four independent multiline fixtures and two clean controls were added before
changing the rule. Focused command:

```sh
node --test --test-concurrency=3 --test-name-pattern='NK INV-SEC-070 the real Semgrep rule' scripts/session-custody-store-scan.test.mjs
```

The original rule failed all four new forbidden cases: each actual finding-line
array was `[]`, rather than `[1]`. The run reported `19` passing tests and `5`
failures including the parent test, with `P35_R2_RED_EXIT=1`.

An initial repair that only removed newline exclusion was insufficient: its
greedy interpolation branch swallowed adjacent quoted accesses. The unchanged
provider census assertions failed; `P35_R2_GREEN_EXIT=1`. Making that branch
lazy restored all census findings and passed the focused command:
`P35_R2_GREEN_EXIT=0`, `24` passing tests, no failures or skips.

After green, mutation reinstated LF/CRLF exclusion in the interpolation branch
while retaining lazy matching. The same four independent multiline probes failed
again, with `P35_R2_MUTATION_MULTILINE_GUARD_REMOVED_EXIT=1`. The mutation was
then removed, restoring the fixed rule before final verification.

Restored full-suite command:

```sh
node --test --test-concurrency=3 scripts/session-custody-store-scan.test.mjs
```

Observed output:

```text
ℹ NK Semgrep: 23 fixture groups, 950 portal accesses rejected, 2 scanned legitimate controls, exit 1
ℹ tests 43
ℹ pass 43
ℹ fail 0
ℹ skipped 0
P35_R2_RESTORED_CUSTODY_SUITE_EXIT=0
```

The fixture engine intentionally exits `1` on planted forbidden accesses; the
Node test exits `0` only after checking every expected finding, no scan errors,
scanned legitimate controls and no unexpected native-key findings.

## Additional executed checks

| Command                                                                                                                     | Verbatim result line                                                                                                                                                                                           | Exit evidence                     |
| --------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------- |
| `semgrep scan --validate --disable-version-check --metrics=off --jobs=3 --config .claude/semgrep/brightpath-invariants.yml` | `Configuration is valid - found 0 configuration error(s), and 39 rule(s).`                                                                                                                                     | `P35_R2_CONFIG_EXIT=0`            |
| `node scripts/check-spec-traceability.mjs`                                                                                  | `spec traceability: 405 clauses, 104 gates, 390 mechanical, 13 PROCESS, 0 UNENFORCED, 403 falsifiable / 0 not, 403 justified`                                                                                  | `P35_R2_SPEC_TRACEABILITY_EXIT=0` |
| `node scripts/check-tenancy-invariants.mjs`                                                                                 | `tenancy invariants: 537 findings (TENANCY-001=530, TENANCY-002=7); 210 current / 210 recorded identities; 11 sanctioned IDENTITY_LIFECYCLE decisions; 316 triaged BASELINE; 9236 tenant-scoped calls scanned` | `P35_R2_TENANCY_EXIT=0`           |
| `node scripts/check-openapi-breaking.mjs`                                                                                   | `PASS: openapi backward compatible (1407 released paths, 1740 operations, 869 reviewed exception(s))`                                                                                                          | `P35_R2_OPENAPI_BREAKING_EXIT=0`  |
| `node scripts/check-openapi-response-schemas.mjs`                                                                           | `PASS: 3196 operations / 3146 success responses; 1361 schema omissions (exact baseline sealed)`                                                                                                                | `P35_R2_RESPONSE_SCHEMAS_EXIT=0`  |
| `NODE_PATH="$PWD/node_modules/.pnpm/tslib@2.8.1/node_modules" node scripts/check-openapi-freshness.mjs`                     | `PASS: backend/openapi.json exactly matches a fresh deterministic export`                                                                                                                                      | `P35_R2_OPENAPI_FRESHNESS_EXIT=0` |
| `node --check scripts/session-custody-store-scan.test.mjs`                                                                  | `P35_R2_SYNTAX_EXIT=0`                                                                                                                                                                                         | `P35_R2_SYNTAX_EXIT=0`            |
| `git diff --check`                                                                                                          | `P35_R2_DIFF_CHECK_EXIT=0`                                                                                                                                                                                     | `P35_R2_DIFF_CHECK_EXIT=0`        |

Range-limited `npx --no-install prettier --write` ran on the changed test
statements and Semgrep rule before ESLint and reported unchanged formatting,
with `P35_R2_PRETTIER_EXIT=0`. ESLint ran from the repository root through its
API, using the installed portal `eslint`, `@eslint/js` recommended rules and
`globals.node`, with config lookup disabled and an explicit `scripts/**/*.mjs`
match. It asserted exactly one matched result for the changed test, and reported
`P35_R2_ESLINT: matched=1 errors=0 warnings=0` and `P35_R2_ESLINT_EXIT=0`; this
was not an out-of-base-path ignored-file invocation.

The real repository custody CLI exited `0` (`P35_R2_CUSTODY_SCAN_EXIT=0`) but
explicitly retained the existing release blocker:

```text
Credential stores verified: native authorities=1, known non-conformances=1 (not a pass; release blockers).
```

## Full Semgrep ratchet

Command:

```sh
SEMGREP_JOBS=3 SEMGREP_ENABLE_VERSION_CHECK=0 SEMGREP_SEND_METRICS=off bash scripts/semgrep-invariants-ratchet.sh
```

Verbatim output:

```text
flutter money scale-2: 787 Dart files, 0 bare-double money fields
semgrep targets (derived from paths.include): apps/flutter/lib apps/flutter/pubspec.yaml apps/marketing/src apps/portal/src backend/prisma backend/src supabase/functions
semgrep roots scanned: apps/flutter/lib=787, apps/flutter/pubspec.yaml=1, apps/marketing/src=26, apps/portal/src=5430, backend/prisma=2, backend/src=14753, supabase/functions=605
Semgrep scan errors: 0 (baseline 0)
PASS: no new Semgrep scan errors
semgrep invariants: 0 findings / 0 fingerprints (baseline 0 / 0)
PASS
P35_R2_FULL_SEMGREP_RATCHET_EXIT=0
```

`git diff --exit-code -- .semgrep-baseline scripts/semgrep-invariants-baseline.json scripts/semgrep-errors-baseline.json scripts/semgrep-invariants-ratchet.sh scripts/openapi-breaking-exceptions.json`
reported `P35_R2_BASELINES_AND_RATCHET_UNCHANGED_EXIT=0`. No baseline, floor,
threshold, scan timeout, exception or ratchet was weakened.
