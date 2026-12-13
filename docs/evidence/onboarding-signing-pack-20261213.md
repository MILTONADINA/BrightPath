# First-school signing pack continuation — 2026-12-13

Status: BLOCKED before commit. Local implementation and verification only; no
owner signature, runtime admission, production onboarding or release claim.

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
