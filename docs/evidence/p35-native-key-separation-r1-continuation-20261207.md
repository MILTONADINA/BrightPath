# P35 native-key separation: R1 continuation evidence

## Scope and source binding

Requirement: INV-SEC-070 / ADR-012 section 4.7. Reject portal access to
native-owned provider keys even when a template expression contains quotes;
continue to permit native secure-adapter custody and non-native portal keys.
This is local implementation evidence, not merge, release or lifecycle approval.

The continuation began at `8a28055b1c1cfd41bc844bbea0d9cb015cf0ae50` on
`feature/p35-native-key-separation-20261206`, with a clean working tree.
`git show 8a28055b1c` established that the interrupted worker had already
committed the rule repair, census cases, suffix controls and legitimate native
interpolation control. Those changes were retained, not rewritten.

This continuation adds each exact verifier probe as an independent fixture in
`scripts/session-custody-store-scan.test.mjs`, outside the census generator.
Removing a census sample can no longer remove the independent regression with
it. All pre-existing assertions and reservations remain in place.

Source digests from `shasum -a 256`:

```text
f0e96c765461c54af6c2f7fabbde5311f6dd0ef3341b73d1bca623050e4e1aea  .claude/semgrep/brightpath-invariants.yml
d42945025af27979943958bc136fc0403b5c86ba674e314c9f2352a4c470305a  scripts/session-custody-store-scan.test.mjs
```

All commands ran from the repository root. Temporary fixtures and exports used
`TMPDIR=/Users/milto/.hermes/cache/scratch`. Fixture scans use the checked-in
Semgrep configuration and `--jobs=3`; Node tests use `--test-concurrency=1`.

## Red, green, mutation, restored green

The independent probe fixtures were written first. For the red replay, only the
provider-key fragment was temporarily changed back to the pre-fix expression
from `8a28055b1c^`; the original corrected expression was then restored. This
replays the reviewed defect without discarding the previous worker's commit.

Focused command, used for both the red replay and first green run:

```sh
node --test --test-concurrency=1 --test-name-pattern='NK INV-SEC-070' scripts/session-custody-store-scan.test.mjs
```

The red command exited 1 (`RED_PRE_FIX_EXIT=1`). Both exact independent probes
failed with empty actual finding-line arrays instead of `[1]`:

```text
AssertionError [ERR_ASSERTION]: native key verifier probe: localStorage.getItem(`sb-${url.split('.')[0]}-auth-token`); escaped the real brightpath-no-native-storage-key-in-portal
AssertionError [ERR_ASSERTION]: native key verifier probe: localStorage.getItem(`sb-${project['ref']}-auth-token`); escaped the real brightpath-no-native-storage-key-in-portal
```

Restoring quoted-expression handling made the same command exit 0
(`GREEN_FIXED_EXIT=0`): 21 tests passed, no failures or skips. The real engine
rejected 946 portal accesses across 19 fixture groups, with two scanned
legitimate control files and no scan errors. Semgrep itself intentionally exits
1 because the fixtures contain forbidden accesses; the test command exits 0 only
after checking every expected finding and every clean control.

After green, removing quoted-expression handling again produced the expected
mutation failure (`MUTATION_QUOTED_PROVIDER_GUARD_REMOVED_EXIT=1`), including
both exact probe assertions above. The mutation was restored before further
verification. Neither a baseline nor a scan timeout was changed.

Final restored full-suite command:

```sh
node --test --test-concurrency=1 scripts/session-custody-store-scan.test.mjs
```

```text
NK Semgrep: 19 fixture groups, 946 portal accesses rejected, 2 scanned legitimate controls, exit 1
```

Final result: 39 passed, 0 failed, 0 skipped; `RESTORED_CUSTODY_SUITE_EXIT=0`.
This includes the legitimate native provider-key interpolation and portal suffix
controls retained from the previous worker.

A range-only Prettier write introduced an invalid closing delimiter; its next
invocation reported `SyntaxError: Unexpected token, expected "," (568:2)`. The
delimiter was repaired, and the restored suite above plus
`node --check scripts/session-custody-store-scan.test.mjs` exited 0 afterward.
No formatting-only changes to unrelated code were retained.

## Additional checks

| Command                                                                                                                                                         | Observed result                                                                                                                                                                                                | Exit |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---- |
| `semgrep scan --validate --disable-version-check --metrics=off --jobs=3 --config .claude/semgrep/brightpath-invariants.yml`                                     | `Configuration is valid - found 0 configuration error(s), and 39 rule(s).`                                                                                                                                     | 0    |
| `node scripts/check-spec-traceability.mjs`                                                                                                                      | `spec traceability: 405 clauses, 104 gates, 390 mechanical, 13 PROCESS, 0 UNENFORCED, 403 falsifiable / 0 not, 403 justified` followed by `PASS`                                                               | 0    |
| `node scripts/check-tenancy-invariants.mjs`                                                                                                                     | `tenancy invariants: 537 findings (TENANCY-001=530, TENANCY-002=7); 210 current / 210 recorded identities; 11 sanctioned IDENTITY_LIFECYCLE decisions; 316 triaged BASELINE; 9236 tenant-scoped calls scanned` | 0    |
| `node scripts/check-openapi-breaking.mjs`                                                                                                                       | `PASS: openapi backward compatible (1407 released paths, 1740 operations, 869 reviewed exception(s))`                                                                                                          | 0    |
| `node scripts/check-openapi-response-schemas.mjs`                                                                                                               | `PASS: 3196 operations / 3146 success responses; 1361 schema omissions (exact baseline sealed)`                                                                                                                | 0    |
| `node scripts/check-openapi-freshness.mjs`                                                                                                                      | `PASS: backend/openapi.json exactly matches a fresh deterministic export`                                                                                                                                      | 0    |
| `git diff --check`                                                                                                                                              | `DIFF_CHECK_EXIT=0`                                                                                                                                                                                            | 0    |
| `node --check scripts/session-custody-store-scan.test.mjs`                                                                                                      | `CUSTODY_TEST_SYNTAX_EXIT=0`                                                                                                                                                                                   | 0    |
| `git diff --exit-code -- .semgrep-baseline scripts/semgrep-invariants-baseline.json scripts/semgrep-errors-baseline.json scripts/semgrep-invariants-ratchet.sh` | `BASELINES_AND_RATCHET_UNCHANGED_EXIT=0`                                                                                                                                                                       | 0    |

## Full ratchet: NOT RUN-TO-COMPLETION under load

One full invocation was run without changing any repository timeout, floor,
baseline, threshold or completeness checker:

```sh
SEMGREP_JOBS=3 bash scripts/semgrep-invariants-ratchet.sh
```

The command exited 1. Exact output:

```text
semgrep roots scanned: apps/flutter/lib=787, apps/flutter/pubspec.yaml=1, apps/marketing/src=26, apps/portal/src=5430, backend/prisma=2, backend/src=14753, supabase/functions=605
Semgrep scan errors: 1 (baseline 0)
FAIL: Semgrep reported new or changed scan errors; refusing a partial-scan baseline comparison:
       backend/src/financial/financial.service.spec.ts: Timeout fingerprint=65ff1e665a4d
FULL_SEMGREP_RATCHET_EXIT=1
```

The completeness checker correctly refused the partial scan. This is not a
passing full ratchet and does not establish zero findings. Per the task's CTO
decision, the full zero-error ratchet remains for the quiet gates window; no
retry with relaxed enforcement was attempted. The focused real-engine fixtures
and configuration validation above completed successfully.
