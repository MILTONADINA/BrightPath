# Gate [81]: Trivy 0.71.2 to 0.77.0

Scope: Feature 80 FR-012, US-80.3 / BP-BLUEPRINT-0429-AC-001, INV-SEC-071.
Source baseline: `d95aae0fe8`. This is local verification, not CI-wide, release,
deployment, or whole-check-bundle equivalence evidence.

## What the pin protects

`scripts/check-container-iac-scan.mjs` owns `TRIVY_VERSION`; the local shell
preflight requires exact equality. The release fixes the embedded Rego bundle
and the scanner/parser implementation together. The consumer independently
requires JSON `SchemaVersion: 2`, per-Dockerfile nonzero successes plus
failures, FAIL findings, file-scoped IDs, and known severities. Trivy `MEDIUM`
maps to the register's `MODERATE`; LOW stays below HIGH, HIGH/CRITICAL block
without a live file-scoped exception, and UNKNOWN/unrecognized severity fails
closed. Changing the pin does not change those policies, the expected targets,
or the register.

Important discovered reproducibility gap: `--skip-check-update` alone does not
force embedded checks when a previously downloaded bundle is cached. The debug
run said:

    [checks-client] No downloadable checks were loaded as --skip-check-update is enabled, loading from existing cache...
    [misconfig] Falling back to embedded checks
    [rego] Embedded libraries are loaded count=18
    [rego] Embedded checks are loaded count=563

Both retained scans used a fresh empty cache, with network denied by macOS
`sandbox-exec`. Gate [81] now also passes a fresh gate-owned
`--cache-dir "$SC_TRIVY_DIR/cache"`. CI needs the same change below. No scanner
was installed or downloaded; `/opt/homebrew/bin/trivy` was used. Only the public
0.77.0 checksum text was retrieved for the out-of-lane CI instructions.

## Historical baseline and no-weakening result

The repository retains the historical decision in
`docs/evidence/gate-81-runner-exception-20261127.md:8-18` and commit
`57cf15c34e40c7b81c2b9ebc1a10a8e51257af08`. That commit's scanner script pins
0.71.2; its commit message records a completed gate scan. The decision names
exactly one finding: `trivy:DS-0002:scripts/ops/runner/Dockerfile`, HIGH.

| Recorded 0.71.2 finding                            | 0.77.0 before source fixes | 0.77.0 after source fixes | Mapping             |
| -------------------------------------------------- | -------------------------- | ------------------------- | ------------------- |
| `trivy:DS-0002:scripts/ops/runner/Dockerfile` HIGH | Same ID, HIGH, FAIL        | Same ID, HIGH, FAIL       | Identity; no rename |

No recorded finding disappears or becomes less severe. The same pre-existing
exception remains visible, owned by platform-ops and expiring `2026-12-18`.
Neither its scope nor its expiry was changed.

Limitation: no historical raw 0.71.2 JSON report is retained in this repository.
The comparison establishes preservation of the recorded finding, not equality of
every unrecorded low/medium result or every embedded check. It does not invent
an old-version report or rerun/download the old scanner. Findings not present in
the historical decision are treated as real, not assumed clean or baselined
away.

`before.json` is the actual 0.77.0 report on the original inputs, before edits;
`after.json` is the actual post-fix report (JSON whitespace formatted only).
`comparison.txt` retains the replay output and input digests from this session.
`scripts/compare-trivy-pin.mjs` replays the comparison, validates schema,
severity and coverage, rejects unexplained disappearances/downgrades, and emits
before/after SHA-256 identities for all tracked gate inputs. It derives the old
finding from the historical document rather than substituting a clean fixture.
Run from the repository root:

    node scripts/compare-trivy-pin.mjs
    node scripts/check-container-iac-scan.mjs --trivy-report docs/evidence/trivy-pin-077-20261208/after.json --trivy-status 0 --threshold HIGH

Observed comparison:

    comparison: recorded 0.71.2 finding trivy:DS-0002:scripts/ops/runner/Dockerfile (HIGH) -> 0.77.0 (HIGH); renamed=0 missing=0 downgraded=0
    comparison: schema=2 MEDIUM->MODERATE checks_per_dockerfile=27 population=44 scanned=44 dockerfiles=10 compose=6 workflows=28
    comparison: before_findings=9 after_findings=7 fixed_medium=2 residual_low=6 existing_high_exceptions=1

The Trivy command scanned `.` with `--skip-dirs '**/node_modules'`, just as the
gate does; its report contains the ten Dockerfiles. All six tracked compose
files (including the three under `deploy/selfhost/`) and 28 workflow YAML files
were evaluated by the unchanged BP-IAC rules, not by a nonexistent Trivy compose
scanner. No BP-IAC findings were returned. No claim is made that arbitrary Envoy
or Caddy configuration is supported by Trivy's Dockerfile checks.

## Additional 0.77.0 findings: fixed or explicitly retained

Two MEDIUM `DS-0013` findings were small source fixes:

- `apps/portal/Dockerfile.e2e:33`: replace `RUN cd apps/portal && ...` with the
  existing absolute `WORKDIR /app/apps/portal` before the browser install. The
  command and subsequent working directory are unchanged.
- `scripts/ge-images/backend.Dockerfile:14-16`: use explicit WORKDIR
  instructions around the checksum command and restore the previous working
  directory. The checksum inputs, output path and runtime working directory are
  unchanged.

Six LOW `DS-0026` findings (no Dockerfile HEALTHCHECK) remain visible, unmuted:

| File                                   | Reason not given a cosmetic healthcheck in this task                                                                   |
| -------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| `apps/portal/Dockerfile.e2e`           | One-shot Playwright job; a reliable in-flight job-health contract is not defined here.                                 |
| `scripts/ge-images/backend.Dockerfile` | One-shot verification image, no resident server or fixed entrypoint to probe.                                          |
| `scripts/ge-images/edge.Dockerfile`    | One-shot verification image, no resident server or fixed entrypoint to probe.                                          |
| `scripts/ge-images/portal.Dockerfile`  | One-shot verification image, no resident server or fixed entrypoint to probe.                                          |
| `scripts/ge-images/python.Dockerfile`  | One-shot verification image, no resident server or fixed entrypoint to probe.                                          |
| `scripts/ops/runner/Dockerfile`        | Runner process lifecycle and registration/readiness require coordinated operator design, not a constant-success probe. |

Adding `HEALTHCHECK NONE` or `HEALTHCHECK CMD true` merely to remove these
findings would not establish health and was not done. They are residual findings
for review, not new exceptions. The existing runner HIGH finding is also
retained. Nothing was added to a baseline or exception register.

## Real execution and mutation proof

Both successful scans were offline, embedded-only, with the same gate input
selection, all severities, and no finding-ID exclusions. The initial scan used:

    /usr/bin/sandbox-exec -p '(version 1)(allow default)(deny network*)' /opt/homebrew/bin/trivy --cache-dir "$BP_TRIVY_SCRATCH/cache" config --skip-check-update --disable-telemetry --skip-version-check --quiet --format json --output "$BP_TRIVY_SCRATCH/trivy-config-0.77.0.json" --skip-dirs '**/node_modules' .

The successful post-fix retry additionally used `GOMAXPROCS=2` and
`--timeout 15m`; those change scheduling/time allowance, not checks, severity,
threshold, inputs or exception semantics. The command returned:

    capped post-fix offline embedded Trivy scan exit_code=0
    container-iac-scan: PASS population=44 scanned=44 findings_below_threshold_or_excepted=7 excepted=1
    final container IaC report gate exit_code=0

Failed attempts are not counted as passes: two post-fix attempts using the
scanner's default five-minute timeout returned the exact fatal detail
`helm scan error: scan config error: context deadline exceeded`; the consumer
correctly printed `container-iac-scan: FAIL SCANNER_ERROR trivy exited 1`. A
subsequent 30-second diagnostic attempt hit the terminal's 180-second timeout
(exit 124). Test scratch was relocated under excluded `scripts/node_modules/`,
and its TMPDIR was explicitly corrected after one stale-path diagnostic and
formatter invocation. The capped longer-timeout retry above then completed.

Pin-check tests execute the actual version preflight extracted from
`scripts/ci-local-gates.sh`, with a fixture scanner that only answers
`--version`. Correct 0.77.0 is accepted; 0.71.2, 0.77.1 and an empty reported
version fail. A standalone replay of that actual preflight with the fixture
version `0.71.2` also returned:

    FAIL: trivy 0.71.2 found; the gate is pinned to 0.77.0.
    wrong-version gate preflight exit_code=1 (expected 1)

The matching rule was temporarily disabled in the real shell source; the
old-version rejection regression failed because the shell wrongly returned zero:

    pin guard removed mutation exit_code=1 (expected 1)

The guard was restored before final validation. No mutation is left in source.
The restored full gate regression and built-in hostile-report self-test ran:

    node --test --test-concurrency=3 scripts/feature-80-fr-012-container-iac-scan.test.mjs
    restored container IaC regression exit_code=0
    node scripts/check-container-iac-scan.mjs --selftest
    container-iac-scan: PASS self-test — 26 cases (22 rejected, 4 clean accepted)
    container IaC selftest exit_code=0

The regression has 20 passing tests, zero skipped; its floor rises 16 to 20.
`bash -n scripts/ci-local-gates.sh` returned `gate shell syntax exit_code=0`.
Additional repository checks executed in this session:

| Command                                           | Exact result line                                        |
| ------------------------------------------------- | -------------------------------------------------------- |
| `node scripts/check-spec-traceability.mjs`        | `scripts/check-spec-traceability.mjs exit_code=0`        |
| `node scripts/check-tenancy-invariants.mjs`       | `scripts/check-tenancy-invariants.mjs exit_code=0`       |
| `node scripts/check-openapi-breaking.mjs`         | `scripts/check-openapi-breaking.mjs exit_code=0`         |
| `node scripts/check-openapi-freshness.mjs`        | `OpenAPI freshness exit_code=0`                          |
| `node scripts/check-openapi-response-schemas.mjs` | `scripts/check-openapi-response-schemas.mjs exit_code=0` |
| `node scripts/check-gate-floors.mjs`              | `gate population floors exit_code=0`                     |

The complete local CI runner was not run: this task exercises the bounded scan
and version boundary, not unrelated deployment-style fixture scripts or the
whole backend suite. Container image builds were not run; the two Dockerfile
edits were exercised by the real scanner, not an image-runtime test.

## Required out-of-lane CI change (not applied)

`.github/workflows/security.yml:110-148` still installs 0.71.2. The authorized
workflow owner must make the following changes before CI/local parity is
established:

1. At line 110, name the installer
   `Install Trivy 0.77.0 (exact version, SHA-256 pinned)`.
2. At line 113, derive the version from the canonical export, rather than
   maintaining another production pin:

       TRIVY_VERSION=$(node -e "import('./scripts/check-container-iac-scan.mjs').then(m=>console.log(m.TRIVY_VERSION))")

3. Replace the two archive SHA-256 values (lines 117 and 121) with the release
   manifest values fetched by
   `curl --fail --silent --show-error --location https://github.com/aquasecurity/trivy/releases/download/v0.77.0/trivy_0.77.0_checksums.txt`:

       c9504e6ff8184b91e8e7266c84ad8538f76347f1e5488e07cb083855883cd9a6  trivy_0.77.0_Linux-64bit.tar.gz
       fd74c0251b136a68532f1cdbe38c3a52c2da1b4f11b0b81f643babfbc36ca595  trivy_0.77.0_Linux-ARM64.tar.gz

4. In the scan step, after `mkdir -p supply-chain`, allocate
   `TRIVY_SCAN_DIR=$(mktemp -d "$RUNNER_TEMP/trivy-config.XXXXXX")`, then change
   the scanner prefix to
   `trivy --cache-dir "$TRIVY_SCAN_DIR/cache" config --skip-check-update`.
   Preserve the existing all-severity JSON output, status capture, artifact
   upload and fail-closed consumer; retain archive checksum/version checks.

The workflow file is outside the worker's allowed edit lanes and was not
modified. This follow-up is required, not an assertion that CI now uses 0.77.0.
