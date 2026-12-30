# First-school signing pack continuation — 2026-12-13

Later bounded-round evidence: [round H](onboarding-signing-pack-round-h-20261213.md).
The execution and status statements below belong to their named predecessor runs.

## Current continuation (worker job 20261213-062414)

Status: BLOCKED — mandatory migration regression and broader module verification are red. This is local
implementation evidence, not production onboarding, activation or release
approval. The predecessor's record below is historical, not execution in this
continuation.

The inherited work was made durable in commits `87305040d1`, `db2a285057`,
`eef23492f0` and `edce523812`, then the requested integration head
`7d73caf5db` was merged as `0a600573e8`. The merge retains both the exact
onboarding publication adapters and the integration's six literal v2 control
routes. It preserves the reviewedBytes signing fixtures and deliberately
re-measures the G3.4 pin: integration 146 operations / 302 tables, onboarding
148 / 302 (OWNER-INVITE-002 platform invitation plus A5 setup; no added table).
The integration-pin comparison was actually exercised: `INTEGRATION_G34_PIN expected=146`
then the expected mismatch `148 !== 146`. The current pin check returned
`ONBOARDING_G34_PIN_PASS operations=148 tables=302 cause=OWNER-INVITE-002+A5`.

The integration includes the owner's pre-existing A5 acceptance, commit
`1a1a1f2b28`. The owner sheet now says to inspect it, not sign it again. All
remaining packet documents remain drafts. No agent signed or activated one.

### Current signing previews

Each command was run as `python3 scripts/sign-owner-receipt.py ITEM show`:

```text
Already signed by the owner: docs/architecture/ADR/ADR-007-AMENDMENT-5-PRE-PRINCIPAL-FIRST-SCHOOL.draft.md: Status: ACCEPTED BY THE OWNER 2026-12-13 CST — SIGNED. Enabling any of its operations
Item: TRUST-R5 | Amendment 5 successor to TRUST-R4 (four named ids; activates nothing)
Signable now: yes
Item: OWNER-INVITE-002 | Exact platform administrator-invitation contract (not runtime activation)
Signable now: yes
Item: A5-MANIFEST | A5 publication manifest procedure ONLY (not an artifact or manifest signature)
Signable now: yes
Item: A5-ACTIVATION | A5 activation procedure ONLY (not target-specific live-activation approval)
Signable now: yes
Item: PROFILE-R2 | PROFILE-R2 owner-approval receipt (FIRST_SCHOOL_PORTAL_V1)
Signable now: NO:
  backend/src/release-catalogue/release-catalogue.entries.ts pinned 786b8d77d5ac now 54a6e11065ea
  section 8 still lists 8 open items (1, 2, 3, 4, 5, 6, 7, 8) before signature
SHOW COMPLETE: nothing changed; no key/config inspection, no signature, no network
```

Manifest and activation previews approve procedures only. They cannot sign
unspecified final-batch runtime payloads or replace target-specific owner acts.

### Checks actually completed in this continuation

Dependencies were synchronized with
`pnpm install --frozen-lockfile --prefer-offline` before tests, including Prisma
client regeneration. Jest, tsc, build and migration runs were memory-guarded and niced; Jest used at
most three workers. No whole backend or full CI mirror was run.

| Command / selection | Actual output |
| --- | --- |
| `node --test --test-concurrency=1 scripts/sign-owner-receipt.test.mjs scripts/sign-adr007-amendment-4.test.mjs scripts/preflight-g3-4-postgres.test.mjs deploy/selfhost/tests/first-school-onboarding.test.mjs` | `ℹ pass 52`; `ℹ fail 0`; last line `ℹ duration_ms 208425.914833` |
| Seven focused onboarding/provider/reissue/registry/pre-principal/control-plane suites, run twice | Both: `Test Suites: 7 passed, 7 total`; `Tests:       81 passed, 81 total`; durations 8.096 s and 11.74 s |
| Named release-catalogue, G5.5, response projection and separation-of-duty suites | `Test Suites: 30 passed, 30 total`; `Tests:       360 passed, 360 total` |
| Backend `tsc --noEmit --incremental false` | `ONBOARDING_BACKEND_TSC_PASS incremental=false` |
| ESLint over 92 changed TypeScript files, including merged integration changes | `ONBOARDING_TYPESCRIPT_ESLINT_PASS` |
| ESLint recommended Node rules over 16 changed JS/MJS/CJS files | `ONBOARDING_JAVASCRIPT_ESLINT files=16 errors_and_warnings=0` |
| `node scripts/generate-operation-catalogue.mjs --check` | `sha256:f5758be1dcc27609bbc0ca6d6f3ef41db06cd7c5d5d524528895f9916847e03c count=3321 unclassified=67 check` |
| `node scripts/check-release-catalogue.mjs` | `release-catalogue: entries=148 failures=0 catalogue_unmapped_binding_total=3089 unmapped_new=0 (unmapped routes are denied in release-restricted runtimes; baseline backend/release-catalogue-unmapped.baseline)` |
| Tenancy selftest and live checker | `selftest OK: 38 probe and ratchet cases hold`; `207 current / 207 recorded identities` |
| `node scripts/security-inventories.mjs --check` | `security inventories: current` |
| `node scripts/check-spec-traceability.mjs` | `spec traceability: 507 clauses, 108 gates, 492 mechanical, 13 PROCESS, 0 UNENFORCED, 505 falsifiable / 0 not, 505 justified`; `PASS` |
| `node --test --test-concurrency=1 supabase/migrations/tests/preflight_g3_4_*.test.mjs` | `G3.4 census: operations=148 tables=302 public_tables=1464 policy_absent=90`; `ℹ pass 305`; last line `ℹ duration_ms 210907.415833` |
| New lineage DDL plus whole-chain Prisma parity suites | `ℹ pass 7`; `ℹ fail 0`; last line `ℹ duration_ms 200573.076` |
| `node scripts/check-migration-rls.mjs --selftest` and live check | `PASS: migration RLS lint — 1464 public tables in 730 migrations, 122 control-plane exemptions, 0 baselined violations` |
| Backend build and artifact/census verifiers | `PASS: backend build artifact is complete (7951 source modules, 7951 emitted modules, 29331 local edges)` |

### Coverage and remaining reds

The required fresh base worktree at `e69f10c1e3` used exactly the same
integration/native-bearer/production-census exclusions and collection
exclusions as the final module selection. Its release-authority run reported
`Test Suites: 80 passed, 80 total`, `Statements   : 67.86% ( 3578/5272 )`.
That worktree was removed; its report remains at
`/Users/milto/.hermes/cache/scratch/bp-onboarding-base-fhB9cW/coverage`.

The equivalent merged release-authority-only selection then passed with one
worker (same exclusions and collection globs):

```text
Statements   : 68.43% ( 3677/5373 )
Branches     : 88.48% ( 2605/2944 )
Functions    : 62.11% ( 569/916 )
Lines        : 68.11% ( 3369/4946 )
Test Suites: 81 passed, 81 total
Tests:       1383 passed, 1383 total
Ran all test suites matching src/release-authority.
```

Its report is
`/Users/milto/.hermes/cache/scratch/bp-onboarding-release-authority-merged/coverage-final.json`.
The fresh like-for-like statement comparison is 67.8680% base to 68.4348%
merged, not the predecessor's mismatched-selection comparison below.

The merged five-module coverage run was RED, not passing:
`Test Suites: 6 failed, 1253 passed, 1259 total` and
`Tests:       7 failed, 16250 passed, 16257 total`.
Its summary was `Statements   : 90.06% ( 39141/43457 )`,
`Branches     : 91.87% ( 24245/26388 )`,
`Functions    : 87.84% ( 6613/7528 )`,
`Lines        : 90.15% ( 35431/39301 )`.
Four suites reported timeouts. Two unchanged storage-custody suites expected
3600 seconds and received 300; no storage policy or assertion was changed in
this lane. `git diff --exit-code 7d73caf5db HEAD` on those tests and TTL policy
files confirmed unchanged integration bytes.

Coverage JSON aggregation measured these statements (archived base values are
explicitly not fresh base test runs in this continuation):

| Module | Base | Merged diagnostic |
| --- | --- | --- |
| auth | archived 8863/9419 = 94.0970% | 9012/9550 = 94.3665% |
| common | archived 23535/25058 = 93.9221% | 23557/25061 = 93.9986% |
| identity | archived 2438/2688 = 90.6994% | 2471/2717 = 90.9459% |
| release-authority | fresh 3578/5272 = 67.8680% | 3681/5373 = 68.5092% |
| release-catalogue | archived 420/756 = 55.5556% | 420/756 = 55.5556% |

The source-diff/coverage intersection returned
`ONBOARDING_CHANGED_COVERAGE files=14 missing=0 uncovered_statements_or_functions=0`
and `ONBOARDING_UNCOVERED_CHANGED_LINES none`. This is not a passing-suite or
canonical whole-backend coverage claim.

The broad repo-contract run first exposed SEC-061 fixture drift:
`The column consumed_refresh_hashes of relation bff_sessions does not exist in the current database.`
The release-control and FR-016 fixtures now apply that real migration. Their
focused rerun returned `Test Suites: 2 passed, 2 total`,
`Tests:       41 passed, 41 total`. The next broad run still had two failures
(boot preview and a boot-sign-in hook timeout). After the build completed,
`pnpm --dir backend exec jest -c jest.repo-contract.config.js --maxWorkers=1`
returned `Test Suites: 83 passed, 83 total`,
`Tests:       476 passed, 476 total`; last line `Ran all test suites.`
The earlier red runs remain recorded above, not silently called passing.

The standalone mandatory PostgreSQL runner reported
`No witnessed committed PostgreSQL response loss` and
`Tests:       1 failed, 39 passed, 40 total` in its BFF suite. This is not
reported as a pass. Its container prefix now follows the job-required
`bp-job-r124-finance-pg-*` namespace and exact-container cleanup removes volumes.
The full migration gate finished with exit 1:

```text
# tests 1293
# pass 1291
# fail 2
# skipped 0
# duration_ms 1863085.226084
FAIL: only 1291/1293 portable migration tests passed
FAIL: only 1342/1344 migration tests passed
```

Its final line is the last line above. The retained rolling output starts
midway through the portable results; this report does not invent the names or
causes of the two failures whose details are not retained there. The new
lineage regression, whole-chain parity and G3.4 checks passed independently as
listed above, but that subset is not a passing mandatory migration gate.
Completion is blocked, not waived by those narrower results. No migration SQL,
test assertion, baseline, floor or timeout is weakened to obtain a green result.

Two CTO-owned exclusions remain recorded without changing their checks:

- R122 wiring: `ℹ pass 57`, `ℹ fail 2`, with
  `AssertionError [ERR_ASSERTION]: Missing expected exception: flaky acceptance enabled should make the wiring proof fail`
  and `138 !== 135`. Last line before diagnostics:
  `ℹ duration_ms 10561.595292`. No further R122 edit was made.
- Production census: `FAIL src/release-authority/production-mode-admission-census.spec.ts (41.461 s)`;
  the committed matrix lacks A5 setup. Per CTO direction, neither its matrix
  nor classification was changed. The same diagnostic command's native-bearer
  suite passed; aggregate `Tests:       1 failed, 695 passed, 696 total`.

## Historical predecessor record (superseded status and run attribution)

The remainder was inherited from the preceding interrupted worker. Its former
"before commit" stop and "this session" wording refer to that worker only.
It remains here to preserve its verification and procedural-deviation record.

## Preserved implementation

The inherited onboarding changes were reviewed and retained. The first-school
path is invitation -> setup/complete (row 11 acceptance) -> fresh sign-in. The
shared acceptance driver and synthetic administrator seed use only the first
in-app invitation response, not a captured email or database token. The separate
identity/invitations/accept route remains outside that path and unlisted.

The setup claim reserves its provider subject id before creation. Interrupted
retries reconcile only that recorded id; reissue copies the explicit predecessor
claim after revocation's row lock. A pre-existing unrelated account gets the
opaque completion answer, no credential/profile/grant change, and the existing
redacted refusal-audit writer records existing_subject_not_bound. That audit
outcome is intentionally NOT a tenth invitee refusal reason: adding it to the
nine-reason acceptance census broke three refusal suites, now repaired without
removing their assertions.

Added one nullable-column migration, matching Prisma fields, a real in-process
DDL regression, and required migration-runner wiring. Migration floors only
increase: files 196 -> 197, portable tests 1188 -> 1192, aggregate 1239 -> 1243.
The G3.4 measured pin moves from 136 operations / 238 tables to 148 / 302,
including OWNER-INVITE-002, A5 setup and the integration head's ten scheduler
entries. No existing SQL migration was edited.

The dormant catalogue/execution definitions do not enable operations. The boot
baseline remains the original three; setup and platform invitation require the
separately signed non-boot publication manifest and their owner contracts.

## Signing previews, run in this session

Command for each item: `python3 scripts/sign-owner-receipt.py ITEM show`.
These are verbatim relevant output lines, not signatures:

```text
Item: A5 | ADR-007 Amendment 5 (four pre-principal operations for the first school, rows 4, 6 and 11)
Signable now: yes
Item: TRUST-R5 | Amendment 5 successor to TRUST-R4 (four named ids; activates nothing)
Signable now: yes
Item: OWNER-INVITE-002 | Exact platform administrator-invitation contract (not runtime activation)
Signable now: yes
Item: A5-MANIFEST | A5 publication manifest procedure ONLY (not an artifact or manifest signature)
Signable now: yes
Item: A5-ACTIVATION | A5 activation procedure ONLY (not target-specific live-activation approval)
Signable now: yes
Item: PROFILE-R2 | PROFILE-R2 owner-approval receipt (FIRST_SCHOOL_PORTAL_V1)
Signable now: NO:
  section 8 still lists 8 open items (1, 2, 3, 4, 5, 6, 7, 8) before signature
SHOW COMPLETE: nothing changed; no key/config inspection, no signature, no network
```

The owner sheet is docs/product/receipts/OWNER-SIGNING-SHEET-20261213.md.
Manifest and activation items approve procedures only. Final target-specific
artifact/profile payloads and live-activation receipts still require frozen
final-batch inputs; this pack does not invent them or waive PROFILE-R2's rebind.

## Executed verification

Heavy commands were memory-guarded and niced. Jest used maxWorkers=3; no whole
backend suite or full CI mirror ran. Dependencies were prepared first with
`pnpm install --frozen-lockfile --prefer-offline`:

```text
Lockfile is up to date, resolution step is skipped
Already up to date
```

- `node --test --test-concurrency=1 scripts/sign-owner-receipt.test.mjs deploy/selfhost/tests/first-school-onboarding.test.mjs`:
  `ℹ pass 25`; last line `ℹ duration_ms 276318.963208`.
- `node --test --test-concurrency=1 scripts/sign-adr007-amendment-4.test.mjs scripts/preflight-g3-4-postgres.test.mjs`:
  `ℹ pass 18`; last line `ℹ duration_ms 85344.728542`.
- Initial five focused backend suites (setup/provider/reissue/execution registry):
  `Test Suites: 5 passed, 5 total`, `Tests:       54 passed, 54 total`.
- Seven repaired refusal/pre-principal/G3.3/G3.6 suites:
  `Test Suites: 7 passed, 7 total`, `Tests:       113 passed, 113 total`.
- Named release-catalogue/G5.5/projection/separation-of-duty command:
  `Test Suites: 30 passed, 30 total`, `Tests:       360 passed, 360 total`.
- `pnpm --dir backend exec jest -c jest.repo-contract.config.js --maxWorkers=3`:
  `Test Suites: 83 passed, 83 total`, `Tests:       476 passed, 476 total`;
  last line `Ran all test suites.` A prior failure of the owner preview was
  stale built output (`HOSTED_RELEASE_REFUSED keys is not iterable`); a real
  rebuilt artifact fixed it, without changing that test or weakening a check.
- G3.4 command `node --test --test-concurrency=1 supabase/migrations/tests/preflight_g3_4_*.test.mjs`:
  `ℹ pass 305`; last line `ℹ duration_ms 209239.110958`.
  `G3.4 identity-platform: engine=pglite migrations=729 replay_failures=0 tables=200`.
- `node --test --test-concurrency=1 supabase/migrations/tests/whole_chain_prisma_parity.test.mjs`:
  `ℹ pass 3`; last line `ℹ duration_ms 55083.921209`.
- New DDL regression:
  `ℹ pass 4`; last line `ℹ duration_ms 3580.950625`.
- Type checking and changed TypeScript ESLint:
  `ONBOARDING_BACKEND_TSC_PASS incremental=false` and
  `ONBOARDING_BACKEND_ESLINT_PASS warnings=0`.
- Actual backend build and build verifiers:
  `PASS: backend build artifact is complete (7946 source modules, 7946 emitted modules, 29299 local edges)`.
- Catalogue: `release-catalogue: entries=148 failures=0 catalogue_unmapped_binding_total=3089 unmapped_new=0 (unmapped routes are denied in release-restricted runtimes; baseline backend/release-catalogue-unmapped.baseline)`.
- Security inventory: `security inventories: current`.
- Tenancy: `selftest OK: 38 probe and ratchet cases hold`; measured identities
  stayed `207 current / 207 recorded identities`.
- RLS: `PASS: migration RLS lint — 1464 public tables in 729 migrations, 122 control-plane exemptions, 0 baselined violations`.
- Traceability: `spec traceability: 502 clauses, 108 gates, 487 mechanical, 13 PROCESS, 0 UNENFORCED, 500 falsifiable / 0 not, 500 justified`, followed by `PASS`.

### Module coverage

The commands collect module/**/*.ts, excluding *.spec.ts, *.spec-helper.ts and
*.d.ts, with json/text-summary reporters and coverageThreshold='{}'. These are
diagnostic module measurements, not the canonical whole-backend coverage gate.
Reports live in /Users/milto/.hermes/cache/scratch/bp-onboarding-*-{base,final}.

Final auth command: `pnpm --dir backend exec jest src/auth --maxWorkers=3 --coverage --coverageDirectory=/Users/milto/.hermes/cache/scratch/bp-onboarding-auth-final --coverageReporters=json --coverageReporters=text-summary --collectCoverageFrom='auth/**/*.ts' --collectCoverageFrom='!**/*.spec.ts' --collectCoverageFrom='!**/*.spec-helper.ts' --collectCoverageFrom='!**/*.d.ts' --coverageThreshold='{}' --testPathIgnorePatterns='\.integration\.spec\.ts$'`.

```text
Statements   : 94.2% ( 8954/9505 )
Branches     : 90.74% ( 5003/5513 )
Functions    : 91.66% ( 1407/1535 )
Lines        : 94.69% ( 8219/8679 )
Test Suites: 417 passed, 417 total
Tests:       4937 passed, 4937 total
Ran all test suites matching src/auth.
```

The final identity/release-authority/common/release-catalogue command uses those
four paths and four module collectCoverageFrom globs; it excludes integration
specs plus the two CTO-owned native-bearer/production-census specs explicitly
excluded from this lane's pass criteria in the prompt.

```text
Statements   : 88.75% ( 29995/33794 )
Branches     : 91.95% ( 19126/20799 )
Functions    : 86.68% ( 5169/5963 )
Lines        : 88.72% ( 27034/30470 )
Test Suites: 838 passed, 838 total
Tests:       11230 passed, 11230 total
Ran all test suites matching src/identity|src/release-authority|src/common|src/release-catalogue.
```

Statement percentages computed from coverage-final.json:

| Module | Base run | Final run |
| --- | --- | --- |
| auth | 94.0970% (8863/9419) | 94.2031% (8954/9505) |
| common | 93.9221% (23535/25058) | 93.9228% (23538/25061) |
| identity | 90.6994% (2438/2688) | 90.7132% (2442/2692) |
| release-authority | 68.2284% (3597/5272) | 68.0227% (3595/5285) |
| release-catalogue | 55.5556% (420/756) | 55.5556% (420/756) |

`UNCOVERED_CHANGED statements_or_functions=0` on the final reports. The
release-authority base/final comparison is NOT a no-drop proof: the base run
included the two known-red specs, unlike the final passing run. An identical-
selection baseline run remains required. Do not conceal this discrepancy or
report the coverage acceptance criterion complete.

## Stop boundary

`node --test --test-concurrency=1 scripts/r122-verification-wiring.test.mjs scripts/provisioning-custody-wiring.test.mjs` still reports:

```text
ℹ pass 57
ℹ fail 2
  AssertionError [ERR_ASSERTION]: Missing expected exception: flaky acceptance enabled should make the wiring proof fail
  138 !== 135
```

Both portal wiring failures reproduce in the preserved baseline source copy.
That copy is an exported tree, so its whole wiring run also reports three
unrelated missing-Git-context failures; it is not a passing-baseline claim.
The onboarding migration-count/floor pins are repaired, and no assertion was
deleted. The remaining portal mutation/manifest failures are not waived or
rewritten as onboarding work. This job requires red script tests to be fixed
before committing, so no new commit is made. Owner/orchestrator direction is
needed on which lane closes those existing portal wiring defects.

The CTO-owned production census was restored byte-for-byte to HEAD and not
reclassified. The original broad run includes this exact failure line:
`FAIL release-authority/production-mode-admission-census.spec.ts (88.232 s)`.
Its displayed mismatch includes the new setup entry absent from the committed
matrix. Native-bearer cron assertions still expected 503 and received 404 on
both baseline and initial current runs. Their owning jobs remain responsible.

## Procedural deviation

An initial relocation used the inherited TMPDIR, yielding:
`ONBOARDING_SCRATCH=/var/folders/s6/3_bslrcn07bbyv1133s8kfkw0000gn/T//bp-onboarding-review-BeuL32`.
It was immediately moved to the mandated cache scratch:
`ONBOARDING_SCRATCH=/Users/milto/.hermes/cache/scratch/bp-onboarding-review-BeuL32`.
This is a scratch-location rule deviation, not something verification can turn
into compliance after the fact. The baseline source and previous coverage were
preserved, not discarded. Later final module commands explicitly set TMPDIR to
the required cache scratch. No successful job/audit-completion claim is made.
