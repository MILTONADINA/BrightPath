# Native harness readiness — 2026-12-08

## Authority, source binding and limits

Bounded worker task: roadmap item 35, class A, Device/performance runner
readiness. Requirements are the explicit initialized queue startup contract in
`apps/flutter/lib/core/offline/sync_service_providers.dart:17-24` and ADR-012
D2/D5/D7 (`docs/architecture/ADR/ADR-012-NATIVE-SESSION-CUSTODY.md:541-546`).
This is harness implementation evidence, not a device measurement, provider
revocation receipt, preflight disposition, native profile approval, code
convergence or release approval. No canonical lifecycle/register row is edited.
No new contract, operation, invariant clause or generated client is introduced.
Shared CI wiring remains the integrator's responsibility.

Initial commands:

- `git status --short && git branch --show-current && git log -7 --oneline`
  exited 0: no status entries, branch `feature/p100-native-harness-20261207`.
- `git rev-parse HEAD` exited 0 and printed
  `553febf839110eed674ad9671d141a9ee912d840`. This is the source parent for this
  worker change, not the older planner base. The initial working tree contained
  no partial predecessor changes.

Existing satisfied premises, not rewritten:

- `offline_sync_flow_test.dart:94-121,124-127,154-157,169-173` already awaits
  queue initialization for every queue. Its restart test checks persistence.
- `adr012_device_custody_test.dart:94-105` already initializes the real Drift
  queue, and `:652-664` already gives each device test a three-minute timeout.
  That test timeout cannot bound a stuck host Flutter driver after app death;
  the new host deadline addresses the other boundary.
- D1-D6 device phases remain synthetic-provider/recording-backend scenarios.
  Their D5 extraction token is deliberately NOT offered as a GoTrue credential.

## Changed boundaries and falsifiers

Attendance and grade harnesses must expose an initialized, isolated queue,
including restoration of a seeded pending record. A throwing default provider or
an uninitialized empty manager must fail the proof. Existing assertions are
preserved. These remain fake-provider widget smoke flows, not timed real-device
attendance/grade commits.

`adr012_network_driver.py` supervises the pinned Flutter command, bounded to 900
seconds by default plus a five-second termination grace. It records the exact
child PID, terminates only that child, escalates to killing that child if
needed, and reaps it. Host timeout exits 124. It never kills by process name,
pattern, group or parent. The shell retains the failed phase and returns a
nonzero aggregate status. D2 accepts only an actual nonzero result accompanied
by the exact pre-SIGKILL marker; a compile failure, clean exit, deadline or the
Dart phase's explicit survived-self-kill failure is not accepted as the
deliberate app kill.

The fixture proof starts a real child that ignores TERM and verifies it is
reaped. Another proof executes the real shell with job-owned adb/python fixture
executables and verifies a driver failure survives the logging pipeline. Those
executables are test doubles, not device results.

## D5 local Auth driver interface

Run from the repository root, using an approved synthetic LOCAL provider session
extracted in the attended device exercise:

    bash apps/flutter/tool/adr012_device_tier.sh d5-revoke --auth-origin <local-origin>

Stdin is a JSON object with `access_token`, `refresh_token` and `anon_key`.
Supply it through the approved transient pipe; never copy it into this document,
a shell argument, an environment file, a log or an evidence artifact. The tool
does not create/sign in a user, read `.env`, inspect a keychain, read credential
files, disable certificate validation, or contact a hosted provider. It admits
only loopback IPs / localhost names resolving exclusively to loopback, disallows
origin paths/query/userinfo/fragments, ignores ambient proxies, and follows no
redirects.

The sequence is one `POST /auth/v1/logout?scope=global` using the synthetic
access token, require 204, then exactly one
`POST /auth/v1/token?grant_type=refresh_token` using the extracted refresh
token. Require HTTP 400 plus `refresh_token_not_found` or
`refresh_token_already_used`. Success, outage, malformed/ambiguous response or
failed revoke is not evidence of revocation. Bodies/tokens are not printed. This
revokes all sessions of the synthetic principal; never supply a real principal.

The unit proof is an actual HTTP exchange against a job-owned loopback
BaseHTTPRequestHandler protocol fixture, including shell delegation, refusal
paths, exactly-one-refresh and no credential output. The fixture implements the
expected wire responses; it is NOT GoTrue and does NOT establish that a real
provider revoked anything. No real GoTrue session was supplied or revoked in
this worker run. A later attended local-provider/device run is still required.

## D7 proxy-origin audit interface

    bash apps/flutter/tool/adr012_device_tier.sh d7-audit --platform <android|ios> --auth-origin <local-https-origin> --backend-origin <local-https-origin>

Stdin is a REDACTED observation object with `flows` and boolean
`session_retained`. Each flow contains `url`, boolean `credential_present`,
`status` (HTTP status or null), and `tls_error` for a TLS failure. Obtain these
from an attended intercepting-proxy capture and the actual device's session
retention check, not from invented dart-defines or fabricated data. Remove
credential values, query values and request/response bodies before transfer. The
tool consumes observations; it does not independently attest their source.

Checks:

- At least one observation and both declared Auth/NestJS origins are required.
- Credential-bearing observations must match the exact origin tuple (scheme,
  hostname, effective port); lookalikes, wrong ports and downgrade fail.
- Android must show TLS error and no HTTP response, with session retained.
- iOS must show successful full-trust interception for both origins, reported
  explicitly as a residual risk, not a pinning/security pass.

This audit is only the runner-side origin/outcome checker. It does not itself
launch sign-in/refresh/sync/logout on a phone, install a proxy CA, produce a
packet capture, attest OS trust configuration, or measure device performance.
The later E run must retain those four real journeys, device/OS/package/build
identities, proxy trust details, session/queue retention observations and raw
redacted evidence. No device, CA-interception or performance result is claimed
here; the native profile remains disabled.

## Dependency resolution and generation (real command results)

Every invocation uses the pinned `/Users/milto/development/flutter-3.44.2/bin/`
Dart/Flutter executable and `FLUTTER_SUPPRESS_ANALYTICS=true`.

- `dart pub get --enforce-lockfile` in `packages/dart-sdk`: exit 0,
  `RESULT dart-sdk dependency resolution exit=0`.
- Same command in `packages/dart-sdk/mobile`: exit 0,
  `RESULT mobile dependency resolution exit=0`.
- `flutter pub get --enforce-lockfile` in `apps/flutter`: exit 0,
  `RESULT app dependency resolution exit=0`.

The first canonical `dart run build_runner build` in `packages/dart-sdk` failed,
exit 250; FIRST output line:

    ../../runtime/bin/snapshot_utils.cc: 269: error: Failed to resolve symbol 'kDartIsolateSnapshotData'

This was not the contract API formatter/argument-list defect. Only the stale
ignored SDK `.dart_tool/build` cache was moved intact to a fresh mktemp
directory. The same canonical command was retried and completed:

    Built with build_runner/aot in 523s; wrote 10384 outputs.
    RESULT SDK generation retry exit=0

The canonical app `dart run build_runner build` also completed before the
Flutter consumer started:

    Built with build_runner/aot in 508s; wrote 2783 outputs.
    RESULT app generation exit=0

No contract API regeneration was needed; these commands generate only the
canonical ignored build-runner sources consumed by the tests.

## Flutter test-first result

Run in `apps/flutter`, with pinned Flutter, analytics suppressed and concurrency
2:

    flutter test --concurrency=2 --reporter=expanded test/integration/attendance_flow_integration_test.dart test/integration/grade_entry_flow_integration_test.dart test/integration/offline_sync_flow_integration_test.dart

The new proofs failed against the old bootstrap, while every original test
passed:

    01:55 +12 -2: Some tests failed.
    RESULT red queue proofs exit=1 expected=1

The failures were exactly
`E2E-FLUTTER-ATTEND harness exposes an initialized isolated queue` and
`E2E-FLUTTER-GRADE harness exposes an initialized isolated queue`. Their logs
show the default-provider `UnimplementedError` and the grade harness's explicit
`sync queue not used in this test` refusal respectively. Initialization now runs
in `tester.runAsync` so the real queue lock's filesystem I/O is not stranded in
the widget test's fake-async zone. Queue teardown is registered explicitly.

The same three explicit files then passed after queue initialization/override:

    01:32 +14: All tests passed!
    RESULT initialized queue flows exit=0

The command added
`--file-reporter=json:/Users/milto/.hermes/cache/scratch/native-harness-green.jsonl`.
Parsing the complete reporter stream with the file tool independently printed:

    RESULT Flutter JSON report: passed=14 failed=0 skipped=0 errors=0 done_events=1 success=True

The first full pinned `flutter analyze` run returned exit 1 with three
`require_trailing_commas` information diagnostics, all in the two edited
harnesses (`attendance_flow_test.dart:118`,
`grade_entry_flow_test.dart:65,115`). The missing commas were corrected, without
a lint suppression. Final restored analysis and queue guard mutation results are
recorded below.

### Queue bootstrap guard mutations

Each mutation changed exactly one guard in one harness, ran the selected proof,
then restored that guard before the next mutation. No assertion was removed. The
command was pinned Flutter in `apps/flutter`:

    FLUTTER_SUPPRESS_ANALYTICS=true /Users/milto/development/flutter-3.44.2/bin/flutter test --concurrency=2 --reporter=expanded test/integration/attendance_flow_integration_test.dart --plain-name 'harness exposes an initialized isolated queue'
    FLUTTER_SUPPRESS_ANALYTICS=true /Users/milto/development/flutter-3.44.2/bin/flutter test --concurrency=2 --reporter=expanded test/integration/grade_entry_flow_integration_test.dart --plain-name 'harness exposes an initialized isolated queue'

All four commands returned actual exit 1, not a passing test receipt:

    RESULT mutation attendance-init exit=1 expected=1
    RESULT mutation attendance-override exit=1 expected=1
    RESULT mutation grade-init exit=1 expected=1
    RESULT mutation grade-override exit=1 expected=1

Removing `await queue.init()` failed with `Expected: <1>` / `Actual: <0>` in
each harness. Removing `syncQueueProvider.overrideWithValue(queue)` failed with
the production default provider's initialization-required error. The selected
test completed with one test failure in each case, not a loader error. Both
initialization calls and both overrides were restored afterwards.

### Final restored Flutter verification

After restoring all four queue mutants and fixing trailing commas, both
canonical pinned generators were rerun in dependency order, followed by full app
analysis and the same three explicit flow files. The entire command exited 0;
the per-step results were:

    Built with build_runner/aot in 86s; wrote 0 outputs.
    RESULT final SDK generation exit=0
    Built with build_runner/aot in 406s; wrote 8 outputs.
    RESULT final app generation exit=0
    No issues found! (ran in 350.9s)
    RESULT restored native harness analyze exit=0
    01:06 +14: All tests passed!
    RESULT final restored queue flows exit=0

Final test command (cwd `apps/flutter`, `TMPDIR` set to the scratch directory):

    FLUTTER_SUPPRESS_ANALYTICS=true /Users/milto/development/flutter-3.44.2/bin/flutter test --concurrency=2 --reporter=expanded --file-reporter=json:/Users/milto/.hermes/cache/scratch/native-harness-final.jsonl test/integration/attendance_flow_integration_test.dart test/integration/grade_entry_flow_integration_test.dart test/integration/offline_sync_flow_integration_test.dart

The complete final reporter stream was parsed with the file tool; the parser
asserted the result counts and exactly one successful final done event:

    RESULT final Flutter JSON report: passed=14 failed=0 skipped=0 errors=0 done_events=1 success=True

These 14 tests include the five existing offline-flow tests, the two new
restored-record bootstrap proofs and the existing attendance/grade smoke tests.
They do not prove real-device performance or a real business-data commit.

## Python and shell proof

Test-first missing-driver run:

    python3 apps/flutter/tool/test_adr012_network_driver.py
    ModuleNotFoundError: No module named 'adr012_network_driver'
    RESULT red driver proof exit=1 expected=1

After implementation, the new shell-wiring proof also failed against the old
shell (`FAILED (failures=1)`); after delegation/aggregate handling changed, the
12-test driver suite passed. These are runner guard/protocol tests only.

After the final mutations, the restored unmutated command completed:

    TMPDIR=/Users/milto/.hermes/cache/scratch python3 apps/flutter/tool/test_adr012_network_driver.py
    Ran 12 tests in 8.081s
    OK
    RESULT final restored driver guards exit=0

Mutation command, for each NAME below:

    TMPDIR=/Users/milto/.hermes/cache/scratch python3 apps/flutter/tool/test_adr012_network_driver.py --mutate NAME

Each run imports a temporary copy of the actual driver with ONE deciding guard
removed, runs the same assertions, exits 1 as expected, and discards the copy.
Tracked source is not mutated. Final mutated runs executed all 12 tests each:

| Guard NAME       | Expected failing result (actual exit 1)                                                                     |
| ---------------- | ----------------------------------------------------------------------------------------------------------- |
| deadline         | `FAILED (failures=1)`                                                                                       |
| kill-marker      | `FAILED (failures=1)`                                                                                       |
| kill-timeout     | `FAILED (failures=2)`                                                                                       |
| kill-survived    | `FAILED (failures=1)`                                                                                       |
| local-origin     | `FAILED (failures=1, errors=1)` (explicit admit assertion fails, plus invalid DNS refusal becomes an error) |
| redirect         | `FAILED (failures=1)`                                                                                       |
| revoke           | `FAILED (failures=1)`                                                                                       |
| refresh          | `FAILED (failures=2)`                                                                                       |
| proxy-origin     | `FAILED (failures=4)`                                                                                       |
| retained-session | `FAILED (failures=1)`                                                                                       |
| both-origins     | `FAILED (failures=1)`                                                                                       |
| android-tls      | `FAILED (failures=1)`                                                                                       |
| ios-interception | `FAILED (failures=1)`                                                                                       |

Observed loop summary:

    RESULT final driver mutations verified=13 expected=13 exit=0

Raw final mutation logs are retained locally at
`/Users/milto/.hermes/cache/scratch/native-harness-final-mutations.OELunC/`. The
file-tool parser verified all thirteen logs contain a 12-test completed run, the
matching mutation marker, and an actual `FAIL: test_` assertion failure:

    RESULT mutation log validation: real_assertion_failures=13 expected=13

The added survived-kill refusal was test-first too: the selected D2 guard test
failed with `AssertionError: True is not false` and
`RESULT red D2 survived-kill refusal exit=1 expected=1`; after implementation it
printed `RESULT D2 survived-kill guard exit=0`. Removing that guard produced
`RESULT mutation kill-survived exit=1 expected=1`. No earlier 12-mutant receipt
is substituted for the final 13-mutant rerun on the stronger source.

Mutation development found two redundant/incomplete redirect experiments:
removing only the status guard survived because NoRedirect still refused the
redirect; removing NoRedirect initially survived because the fixture did not
count redirected GETs. The fixture was strengthened to record GETs, retaining
all prior assertions. The final no-follow guard mutation above now fails the
exact no-follow/request-count assertion. Those earlier surviving experiments are
not counted as mutation proofs.

`ruff check` and `ruff format --check` for both new Python files completed:

    All checks passed!
    2 files already formatted
    RESULT Python checks exit=0

`bash -n apps/flutter/tool/adr012_device_tier.sh && shellcheck apps/flutter/tool/adr012_device_tier.sh`:

    RESULT shell checks exit=0

## Repository checks

Each command was run, with its actual exit code 0 (not a CI-wide claim):

- `node scripts/check-spec-traceability.mjs`:
  `spec traceability: 413 clauses, 104 gates, 398 mechanical, 13 PROCESS, 0 UNENFORCED, 411 falsifiable / 0 not, 411 justified`
- `node scripts/check-tenancy-invariants.mjs`:
  `tenancy invariants: 537 findings (TENANCY-001=530, TENANCY-002=7); 210 current / 210 recorded identities; 11 sanctioned IDENTITY_LIFECYCLE decisions; 316 triaged BASELINE; 9237 tenant-scoped calls scanned`
- `node scripts/check-openapi-breaking.mjs`:
  `PASS: openapi backward compatible (1407 released paths, 1740 operations, 869 reviewed exception(s))`
- `node scripts/check-openapi-response-schemas.mjs`:
  `PASS: 3196 operations / 3146 success responses; 1361 schema omissions (exact baseline sealed)`

`TMPDIR=/Users/milto/.hermes/cache/scratch node scripts/check-openapi-freshness.mjs`
completed independently with exit 0:

    PASS: backend/openapi.json exactly matches a fresh deterministic export
    RESULT check-openapi-freshness.mjs exit=0

No generated contract/catalogue, shared gate, existing migration, profile
activation or threshold was edited.

## Final code input hashes

`shasum -a 256` over the five changed code files returned exit 0. These bind the
code accompanying this evidence without a circular hash of this document:

    106a179b7e7492b88b779f017ec64cf641d4f126a742475aae1f065510cb9ea5  apps/flutter/integration_test/attendance_flow_test.dart
    3f205b140bd3885ae67148ad26912d5626f0391b238f17694ff66eca558d4a86  apps/flutter/integration_test/grade_entry_flow_test.dart
    44c0597a1fc115dbf6883361ceee19af254270f4af0723bb01eaef7e09ec04ce  apps/flutter/tool/adr012_device_tier.sh
    b4c07e48e34d122136ecb342aa0555d9d6c8b6330f0dd23267dd3587eccec2f7  apps/flutter/tool/adr012_network_driver.py
    7494a00d089ba1ca2c18db19818b24790de3437ead051ce84aa40a3b85d8c87f  apps/flutter/tool/test_adr012_network_driver.py

## Completion boundaries

This work's detecting signals are host deadline/accepted-phase lines, the
nonzero aggregate shell exit, D5 explicit rejection, D7 exact-origin refusal,
and the restored-record queue assertions. Containment is to stop the harness and
withhold device/provider/performance credit on any failure or unavailable
prerequisite. Rollback is the ordinary review/revert of this bounded change; no
live-state recovery is involved. The later E run and competent profile / ADR /
threat-model / release approvals remain separate owner/device work.
