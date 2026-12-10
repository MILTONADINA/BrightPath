# P1 — signed v2 boot and once-per-target baseline

The original implementation record below is historical. The section-8 proof
follow-up at the end records the separate worker session and its narrower HTTP
boundary; it does not turn earlier commands into newly executed evidence.

Local implementation evidence, not deployment or release approval. The complete
provider-authenticated HTTP journey is NOT PROVEN by this record. Full backend,
portal and native suites are NOT RUN (orchestrator). No operational migration
apply or deployment is part of these commands.

## Authority and decisions taken

ADR-007 sections 2, 5–7, BR-7–21 and D-AC12-1–8, together with Amendment 4
Acceptance and OD-RUNTIME-3/section 8, govern the change. The task's CTO
continuation answers settle the previously open legacy-account and replacement
questions:

- Empty-only census: both provider accounts and application principals must be
  empty. No status flag is interpreted as an approved restriction predicate.
- The boot receipt retains its independent
  strictly-higher-version/exact-current- receipt-replay rule. A bootstrap effect
  is once per target, not once per policy.
- An ever-enabled baseline is neither replaced nor re-enabled by boot. A later
  different bootstrap digest records one informational note, not an activation.
- Contracts are protected adjacent files pinned by v2. Build members are
  measured independently from the emitted runtime tree; no request supplies
  either input.
- Practice signing remains in memory in the repository's generator; owner
  `show-profile`/`show-widen` never sign. SCHOOL cohort profiles remain STAGED.
- The additive migration and focused gate registration use the task's standing
  pre-authorizations. Existing migration files, floors and baselines are intact.

The new clause is INV-AUTHZ-130. The self-check measured the highest AUTHZ id on
origin/dev as 110, so the required offset of 20 gives 130. Only added lines are
present in this task's invariant-spec diff.

## Executed verification

All commands ran in this session. Backend commands ran from `backend/` with
`NODE_PATH="$PWD/../node_modules/.pnpm/tslib@2.8.1/node_modules"` for Jest.
Every Jest invocation used `--maxWorkers=2`; Node tests used
`--test-concurrency=2`. The full module path lists are in the worker command
log, not a request to run the whole backend suite.

| Command                                                                                                                                                                                                                                                                                           | Exit | Exact result line                                                         |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---- | ------------------------------------------------------------------------- |
| `NODE_OPTIONS=--max-old-space-size=8192 nice -n 10 npx tsc -p tsconfig.build.json --noEmit`                                                                                                                                                                                                       | 0    | `backend-typecheck exit_code=0`                                           |
| `NODE_OPTIONS=--max-old-space-size=8192 nice -n 10 npx nest build`                                                                                                                                                                                                                                | 0    | `backend-build exit_code=0`                                               |
| `nice -n 10 npx jest --runTestsByPath` with the 72 non-integration release-authority spec paths and `--maxWorkers=2`                                                                                                                                                                              | 0    | `Tests:       1211 passed, 1211 total`                                    |
| `nice -n 10 npx jest -c jest.repo-contract.config.js --runTestsByPath` with the 12 release-authority contract paths and `--maxWorkers=2`                                                                                                                                                          | 0    | `Tests:       160 passed, 160 total`                                      |
| `nice -n 10 npx jest -c jest.repo-contract.config.js --runTestsByPath src/release-authority/boot-baseline-v2.repo-contract.test.ts --maxWorkers=2 --verbose`                                                                                                                                      | 0    | `Tests:       27 passed, 27 total`                                        |
| `node --test --test-concurrency=2 scripts/hosted-release-shipping.test.mjs`                                                                                                                                                                                                                       | 0    | `hosted-release-shipping exit_code=0`                                     |
| `node --test --test-concurrency=2 supabase/migrations/tests/release_authority_control_plane.test.mjs supabase/migrations/tests/release_authority_boot_installations.test.mjs`                                                                                                                     | 0    | `release-authority-migration-preservation exit_code=0`                    |
| `node scripts/check-openapi-breaking.mjs`                                                                                                                                                                                                                                                         | 0    | `openapi-breaking exit_code=0`                                            |
| `node scripts/check-openapi-response-schemas.mjs`                                                                                                                                                                                                                                                 | 0    | `openapi-response-schemas exit_code=0`                                    |
| `node scripts/check-openapi-freshness.mjs`                                                                                                                                                                                                                                                        | 124  | `[Command timed out after 180s]`                                          |
| `NODE_OPTIONS=--max-old-space-size=8192 nice -n 10 node scripts/check-openapi-freshness.mjs` (background retry, timeout 1800 s)                                                                                                                                                                   | 0    | `PASS: backend/openapi.json exactly matches a fresh deterministic export` |
| `node scripts/check-spec-traceability.mjs`                                                                                                                                                                                                                                                        | 0    | `spec-traceability exit_code=0`                                           |
| `node scripts/check-tenancy-invariants.mjs`                                                                                                                                                                                                                                                       | 0    | `tenancy-invariants exit_code=0`                                          |
| `node scripts/check-behavioural-proofs.mjs`                                                                                                                                                                                                                                                       | 0    | `behavioural-proofs exit_code=0`                                          |
| `node scripts/check-ratchet-maintenance-policy.mjs`                                                                                                                                                                                                                                               | 0    | `final-ratchet-maintenance exit_code=0`                                   |
| `node scripts/check-gate-floors.mjs`                                                                                                                                                                                                                                                              | 0    | `final-gate-floors exit_code=0`                                           |
| `node --test --test-concurrency=2 scripts/r122-verification-wiring.test.mjs`                                                                                                                                                                                                                      | 0    | `final-verification-wiring exit_code=0`                                   |
| `node scripts/check-migration-review.mjs`                                                                                                                                                                                                                                                         | 0    | `migration-review exit_code=0`                                            |
| `node scripts/check-restore-note-dependencies.mjs --check`                                                                                                                                                                                                                                        | 0    | `PASS: restore-note dependencies - 292 notes, 0 problems`                 |
| `npx eslint` on all changed TypeScript files (explicit paths in session log)                                                                                                                                                                                                                      | 0    | `changed-typescript-eslint exit_code=0`                                   |
| `npx eslint --config backend/scripts/eslint-hosted-bootstrap.config.mjs backend/scripts/hosted-release-root.mjs backend/src/release-authority/testing/release-authority-pglite.server.mjs deploy/selfhost/practice/gen-practice-release-root.mjs deploy/selfhost/practice/practice-root-core.cjs` | 0    | `changed-node-eslint exit_code=0`                                         |
| `bash -n scripts/ci-local-gates.sh`                                                                                                                                                                                                                                                               | 0    | `changed-shell-syntax exit_code=0`                                        |
| `npx prettier --check docs/deployment/HOSTED_RUNBOOK.md docs/deployment/HOSTED_BOOTSTRAP.md`                                                                                                                                                                                                      | 0    | `All matched files use Prettier code style!`                              |
| `git diff --check`                                                                                                                                                                                                                                                                                | 0    | `diff-whitespace exit_code=0`                                             |
| `gitleaks detect --log-opts="origin/dev..HEAD" --redact --no-banner` (pre-commit)                                                                                                                                                                                                                 | 0    | `gitleaks-branch exit_code=0`                                             |

The initial code formatting check found only the newly authored test file;
Prettier wrote that file. The initial documentation check found the two edited
guides. Their HEAD versions each passed the same check; targeted wrapping edits
fixed the new paragraphs. No formatter ran over an existing guide or the
invariant spec. The final guide check above passed.

The shipped-build CLI was also exercised, with a fresh private output directory:

    node deploy/selfhost/practice/gen-practice-release-root.mjs --backend "$PWD/backend/dist" --out "$OUT/root" --instance practice-bootv2-cli --environment practice-bootv2-cli --tenant 20000000-0000-4000-8000-00000000000a --school 20000000-0000-4000-8000-0000000000b1 --boot-policy v2 --artifact-root "$PWD/backend/dist" --response-proof-script "$PWD/backend/scripts/pre-principal-response-proof.mjs"

Exit 0, exact result: `practice-v2-cli exit_code=0`. The generator emitted 36
public files; its output included `allowlist=62 enabled=60`. This is generation,
not installation or a successful school login.

## Named attack and preservation cases

All are in `boot-baseline-v2.repo-contract.test.ts`, whose final 27-case run
passed after the mutation was restored:

- `refuses a second bootstrap effect while accepting a higher signed boot policy`
- `refuses a different bootstrap digest`
- `refuses a lower anti-rollback version`
- `refuses an unsigned baseline payload`
- `refuses an wrongly signed baseline payload`
- `refuses a forged baseline signature claiming the legitimate profile signer`
- `refuses a practice root on a non-practice target`
- `refuses missing build identity before recording`
- `refuses a missing root receipt`
- `refuses extra operations even when the baseline is signed and the policy pins it`
- `non-empty population refuses: provider accounts`
- `non-empty population refuses: application accounts`
- `V1 stays closed when V2 runtime pins are supplied`
- `refuses a V2 policy missing its profile_contract_digest pin`
- `refuses a V2 policy missing its bootstrap_baseline_digest pin`
- `refuses a V2 policy missing its bootstrap_contract_digest pin`
- `refuses a modified reviewed profile contract before recording`
- `refuses a modified reviewed bootstrap contract before recording`
- `control context refuses a V2 source missing either measured runtime input`
- `a new policy with a different bootstrap digest records one note and installs nothing`
- `a restart never re-enables a suspended bootstrap baseline`
- `concurrent exact receipt installations leave one ENABLED baseline and one bootstrap audit`
- `atomically enables exactly the pinned baseline and exact receipt replay is a no-op`

The positive case executes the runbook's baseline/fence readback SQL and
compares its exact result across replay. The driver case admits and stages the
generated school profile using only the installed context, and verifies the
generated baseline activation signature. Exact command output:

    BOOT_V2_PROOF baseline=ENABLED receipt_replay=no-op login_ingress=admitted context=measured
    BOOT_V2_DRIVER school_admission=ADMITTED school_transition=STAGED baseline_activation_signature=verified

Owner preview tests compare exact bytes/digest for baseline, school and WIDEN
payloads; refuse overwrite and leave the existing bytes intact; and refuse
duplicate keys and terminal resurrection.

## Mutation evidence

Temporarily removed the baseline content-digest comparison from
`boot-runtime-inputs.helper.ts`, then ran the named wrong-digest attack alone:

    nice -n 10 npx jest -c jest.repo-contract.config.js --runTestsByPath src/release-authority/boot-baseline-v2.repo-contract.test.ts --testNamePattern='refuses a different bootstrap digest' --maxWorkers=2

Expected failing run: `mutation-remove-baseline-digest-check exit_code=1`. The
assertion observed `BOOT_RECEIPT_RECORD_UNAVAILABLE` instead of
`BOOT_BASELINE_DIGEST_MISMATCH`: the database still refused the inconsistent
write, but the authoritative early validation was missing. Restored the guard,
reran the same named case: `restored-baseline-digest-check exit_code=0`. The
final unfiltered 27-case run also passed. This is one mutation proof, not a
claim to have independently removed every redundant database/verifier check.

## Limits, same-shape sweep and open questions

The self-check ran: no forbidden additions in this task; 48 inherited branch
additions remain, as explicitly excluded by the task's CTO continuation. Changed
services are below the 200-line cap; no controller/DTO changed and the fresh
deterministic OpenAPI check passed without regeneration or exceptions. New test
registration is the existing gate [84]; its ratchet/floor/wiring checks passed.
No new standalone script/test registry or restore declaration was needed: the
new migration creates no table or restore-note dependency.

The same-shape sweep changed boot-policy verification at the loader, control
context, execution decision, profile reader and runtime-control admission call
sites. V1's verifier itself was not expanded. The expanded TCB import-closure
unit tests are among the 72 passing module suites.

Remaining sites outside P1's bounded implementation:

- The full provider/session/MFA/control-operation HTTP journey was NOT RUN on a
  deployed throwaway stack. No operational application migration apply was
  authorized; P1 unit/store proofs are not a substitute. Existing journey
  preflight deliberately uses V1 with no enabled profiles and still records
  `PREREQ004_HTTP step=operator-sign-in POST /api/v1/auth/web-session/login status=503 code=RELEASE_AUTHORITY_UNAVAILABLE reason=NOT_ENABLED`.
- `docs/deployment/HOSTED_RUNBOOK.md` step 11 retains P2/P5 as separate guard/
  catalogue and provider-authentication integration dependencies. No provider
  token was fabricated and no authenticated HTTP 200 is claimed here.
- `features/feature-39-typed-offline.md:75-83` retains the earlier v1-only
  implementation note; that file is outside the worker's allowed path globs. The
  authoritative new clause and this evidence distinguish the new local
  implementation from the still-unproved complete HTTP journey.
- PGlite suite teardown repeatedly logged
  `Postgres idle client error: Connection terminated unexpectedly`. Tests exited
  0; this record does not label the logs warning-free or claim real
  multi-connection PostgreSQL contention proof.
- Full backend, portal, native, coverage and repository-wide gates are NOT RUN
  (orchestrator). No canonical-backend or code-convergence receipt is claimed.

OPEN QUESTIONS FOR THE CTO: none for the bounded empty-only bootstrap and
replacement semantics; the task's continuation answers settled those. Owner
amendment acceptance, real signatures/custody and the remaining full HTTP
integration evidence are still independent release prerequisites.

## Section-8 proof follow-up

Authority: ADR-007 Amendment 4 section 8 items 2–3, under INV-AUTHZ-130.
The worker started at `bf887d3289` on `fix/p1-bootv2-20261210` with a clean
tree. No owner key was used. All boot signing material came from the existing
in-memory practice generator. Existing migrations were not edited; only the
isolated in-process SQL harness executed migration text. No Docker or hosted
service was used.

### Check-by-check mutation table

Paths in the production and test columns are relative to
`backend/src/release-authority/`. `V2` means
`boot-baseline-v2.repo-contract.test.ts`; `HTTP` means
`boot-baseline-sign-in.repo-contract.test.ts`. Every row was executed separately,
with exactly the described production change, then restored before the next
mutation. Refusal assertions are exact, not just a nonempty findings array.

| Check | Production file:line | Named test file:line | Mutation applied | Result before restore | Result after restore |
| --- | --- | --- | --- | --- | --- |
| 2(a), signature over pinned v2 policy | `boot-installation-signer.helper.ts:56` | V2:283, `section8-a refuses a forged root receipt over the pinned v2 policy` | Remove the Ed25519 verification/refusal branch only | `mutation-a-signature exit_code=1`; expected `BOOT_RECEIPT_SIGNATURE_INVALID`, received no finding | `restored-a-signature exit_code=0`, 1 passed |
| 2(a), practice cannot become production authority | `production-boot-policy.loader.ts:228` | V2:257, `refuses a practice root on a non-practice target` | Remove only the practice-findings refusal | `mutation-a-practice-boundary exit_code=1`; expected the two practice refusals, received `BOOT_RECEIPT_WRONG_TARGET` | `restored-a-practice-boundary exit_code=0`, 1 passed |
| 2(b), signed manifest content digest | `boot-runtime-inputs.helper.ts:155` | V2:192, `refuses a different bootstrap digest` | Remove only the baseline digest comparison/refusal | `mutation-b-digest exit_code=1`; received `BOOT_RECEIPT_RECORD_UNAVAILABLE` instead of `BOOT_BASELINE_DIGEST_MISMATCH` | `restored-b-digest exit_code=0`, 1 passed |
| 2(c), no extra operation | `boot-runtime-inputs.helper.ts:157` | V2:300, `section8-c refuses one more operation even when all reviewed declarations match` | Remove only the exact baseline scope/set check | `mutation-c-exact-set exit_code=1`; received `BOOT_RECEIPT_RECORD_UNAVAILABLE` instead of `BOOT_BASELINE_OPERATIONS_NOT_EXACT` | `restored-c-exact-set exit_code=0`, 1 passed |
| 2(c), no missing operation | `manifest-admission.helper.ts:300` | V2:344, `section8-c refuses one fewer operation even with a signed matching policy pin` | Remove only `baselinePrePrincipalFindings` from admission | `mutation-c-missing-member exit_code=1`; received the leftover stream-bound refusal instead of `BASELINE_PRE_PRINCIPAL_MISSING` | `restored-c-missing-member exit_code=0`, 1 passed |
| 2(c), reviewed opaque-response evidence | `profile-evidence-admission.helper.ts:173` | V2:359, `section8-c refuses unproven opaque responses despite a re-pinned reviewed contract` | Remove only the pre-principal response-evidence check from admission | `mutation-c-response-evidence exit_code=1`; received `BOOT_BASELINE_RESPONSE_UNPROVEN` instead of `PRE_PRINCIPAL_RESPONSE_EVIDENCE_INVALID` | `restored-c-response-evidence exit_code=0`, 1 passed |
| 2(d), measured empty-only provider and application population | `boot-baseline-install.helper.ts:67` | V2:440, `non-empty population refuses: provider accounts` and `non-empty population refuses: application accounts` | Remove only the census result refusal; keep the real census query | `mutation-d-empty-census exit_code=1`; both cases received `BOOT_RECEIPT_RECORD_UNAVAILABLE` instead of `NOT_ENABLED` | `restored-d-empty-census exit_code=0`, 2 passed |
| 2(e), ever-enabled target is a no-op, including stopped baselines | `boot-baseline-install.helper.ts:24-51` | V2:155, `refuses a second bootstrap effect while accepting a higher signed boot policy`; V2:503, `a restart never re-enables a suspended bootstrap baseline` | Remove only the ever-enabled branch's return | `mutation-e-ever-enabled exit_code=1`; both restarts returned `BOOT_BASELINE_TARGET_NOT_EMPTY` rather than a successful no-op | `restored-e-ever-enabled exit_code=0`, 2 passed |
| 3, one digest-only audit record | `boot-baseline-install.helper.ts:118-133` | V2:376, `section8-audit writes one digest-only bootstrap record across restarts` | Substitute receipt digest for the audit's policy digest | `mutation-audit-policy-digest exit_code=1`; database rejected installation with `BOOT_RECEIPT_RECORD_UNAVAILABLE` | `restored-audit-policy-digest exit_code=0`, 1 passed |
| Practice empty boot reaches sign-in | `production-boot-policy.loader.ts:142-145` | HTTP:144, `section8-http boots measured-empty practice SQL through tenantless operator sign-in` | Disconnect only `runtime.bootstrap` from the recorder | `mutation-http-bootstrap-disconnected exit_code=1`; expected HTTP 200, received 503 | `restored-http-bootstrap-connected exit_code=0`, 1 passed |

These are sensitivity proofs of each named boundary, not claims that redundant
defences were also removed. In particular, the SQL triggers still refuse the
digest, extra-operation, population and audit mutations. The restart mutation
fails the required no-op contract rather than causing a second enablement.

The extra-operation fixture pins and signs both the enlarged manifest and its
matching reviewed declarations; it reaches the exact-set check instead of
failing only because an unrelated declaration was omitted. The D10-9 bootstrap
set remains limited to the three existing operations. The opaque response
evidence is independently checked. Existing real login-budget, response opacity,
session-idempotency and effect-cardinality proofs were also run in the
preservation battery below; the new HTTP fixture does not prove rate limits by
substituting an admitting budget double.

For each table row the exact command was, from `backend/`:

    nice -n 10 npx jest -c jest.repo-contract.config.js --runTestsByPath src/release-authority/<V2-or-HTTP-file> --maxWorkers=2 --verbose --testNamePattern='<pattern>'

The patterns, in table order, were:

1. `section8-a refuses a forged root receipt`
2. `refuses a practice root on a non-practice target`
3. `refuses a different bootstrap digest`
4. `section8-c refuses one more operation`
5. `section8-c refuses one fewer operation`
6. `section8-c refuses unproven opaque responses`
7. `non-empty population refuses:`
8. `a restart never re-enables a suspended bootstrap baseline|refuses a second bootstrap effect while`
9. `section8-audit writes one digest-only`
10. `section8-http boots measured-empty`

Each command returned 1 under mutation and 0 after restoration. Pattern-filtered
Jest output labels unselected cases "skipped"; no test was deleted or given a
skip/only directive. The final battery runs both complete files unfiltered.

### HTTP layer actually exercised and production defect exposed

The positive proof measures zero provider accounts and zero application profiles
before invoking the real v2 loader and serializable bootstrap recorder. Only
after installation does it insert the named tenant-less operator account fixture.
An HTTP request reaches the shipped `BffWebSessionController`, real BFF lifecycle,
real session cryptography/authenticator/store and original BFF SQL migration.
The response is checked for the keyed opaque subject reference, CSRF token and
secure HttpOnly cookie; the issued handle loads one durable identity-scoped
session belonging to that account.

The global guard sequence exercised is `ReleaseAdmissionGuard` with the real
`ReleaseAuthorityGate`, `ReleaseOperationGuard` with real catalogue/disable-store
reads, `AmbiguousCredentialGuard`, `BffIntakeGate`, and
`CredentialChannelGuard`, followed by validation and the controller. The password
provider and token validator are explicit test doubles, as are the two login
budget dependencies. This is NOT the full AppModule, its stage-two fence
interceptor, a provider-authenticated hosted login, a real first-operator grant
ceremony, or the subsequent MFA/control/provisioning journey. Those are not
claimed by the fixture's HTTP 200.

The negative HTTP proofs are stronger at the boundary they claim: the first real
release guard refuses before the operation guard, credential intake, provider or
session creation. HTTP:181 removes the boot receipt from otherwise generated
practice inputs; HTTP:219 uses a non-practice, production-identified target with
no installed owner policy or receipts. It does not pretend to have a valid
production installation with only the amendment receipt removed, which would
require the separately reserved owner ceremony. The returned lines were:

    SECTION8_HTTP practice_empty_boot=true operator_fixture_sign_in=200 durable_bff_sessions=1 provider=double
    SECTION8_HTTP missing_boot_receipt sign_in=503 code=RELEASE_AUTHORITY_UNAVAILABLE reason=NOT_ENABLED provider_calls=0
    SECTION8_HTTP production_without_owner_receipts sign_in=503 code=RELEASE_AUTHORITY_UNAVAILABLE reason=NOT_ENABLED provider_calls=0

The initial HTTP run exposed a real diagnostic mismatch: both refusal tests
failed with `Expected: "NOT_ENABLED"`, `Received: "BOOT_POLICY_NOT_INSTALLED"`.
The status and registered code were already correct. The only persistent
production edit is `release-authority-decision.helper.ts:63-71`: failed boot
verification for the three exact pre-principal ids now logs `NOT_ENABLED`, as
section 8 requires. Loader diagnostics remain detailed; other operations keep
their prior reason. No authorization predicate was removed or weakened. The
missing-receipt HTTP case also checks refresh/logout for the same refusal before
cookie/CSRF intake. No existing assertion was replaced.

### Registration, verification and limits

Gate [84]'s INV-AUTHZ-130 block at `scripts/ci-local-gates.sh:2650` now explicitly
runs both complete contract files, preserving every floor. The repository-wide
contract discovery also includes the new `.repo-contract.test.ts` file. No new
standalone executable script, migration or registry exemption was required.

New session command results (all Jest commands use `--maxWorkers=2`):

| Command | Exit | Exact evidence |
| --- | --- | --- |
| Initial V2 file run, before correcting new fixture expectations | 1 | `Tests:       2 failed, 30 passed, 32 total` |
| Filtered V2 rerun, before fixing the extra operation's execution id | 1 | `Tests:       1 failed, 27 skipped, 4 passed, 32 total` |
| Initial filtered V2 + HTTP battery, before the production reason correction | 1 | `Tests:       2 failed, 27 skipped, 6 passed, 35 total` |
| HTTP file alone after reason correction | 0 | `section8-http-restored exit_code=0` |
| Twenty mutation/restoration commands above | 1 / 0 | Per-row labels and outputs in the mutation table |
| `nice -n 10 npx jest -c jest.repo-contract.config.js --runTestsByPath src/release-authority/boot-baseline-v2.repo-contract.test.ts src/release-authority/boot-baseline-sign-in.repo-contract.test.ts --maxWorkers=2 --verbose` | 0 | `Tests:       35 passed, 35 total`; `section8-final-contracts exit_code=0` |
| `NODE_OPTIONS=--max-old-space-size=8192 nice -n 10 npx tsc -p tsconfig.build.json --noEmit` | 0 | `section8-final-backend-typecheck exit_code=0` |
| `nice -n 10 npx jest --runTestsByPath src/release-authority/release-auth-ac-006-007.gate.spec.ts src/release-authority/release-authority-gate.service.cov.spec.ts src/release-authority/adr007-preprincipal-ingress-baseline-only.spec.ts src/auth/adr007-preprincipal-effect-cardinality.spec.ts src/auth/bff-web-session.http.spec.ts --maxWorkers=2` | 0 | `Tests:       139 passed, 139 total` |
| Initial ESLint on changed TypeScript | 1 | `3 problems (3 errors, 0 warnings)`; new fixture callbacks unnecessarily used async |
| Prettier write then ESLint on the four changed TypeScript paths | 0 | `section8-final-format-eslint exit_code=0` |
| `node scripts/check-spec-traceability.mjs` | 0 | `spec traceability: 461 clauses, 107 gates, 446 mechanical, 13 PROCESS, 0 UNENFORCED, 459 falsifiable / 0 not, 459 justified` |
| `node scripts/check-tenancy-invariants.mjs` | 0 | `node scripts/check-tenancy-invariants.mjs exit_code=0` |
| `node scripts/check-behavioural-proofs.mjs` | 0 | `node scripts/check-behavioural-proofs.mjs exit_code=0` |
| `node scripts/check-ratchet-maintenance-policy.mjs` | 0 | `PASS: 31 maintenance/proposal paths are registered and shrink-only` |
| `node scripts/check-gate-floors.mjs` | 0 | `PASS: all 107 gates parsed and 462 active gate sources scanned (370 JS, 42 Python, 21 shell, 28 workflows, 12 hooks); every tree walk has a non-empty per-root floor` |
| `node --test --test-concurrency=2 scripts/r122-verification-wiring.test.mjs` | 0 | `section8-verification-wiring exit_code=0`, 48 passed |
| `node scripts/check-openapi-breaking.mjs` | 0 | `PASS: openapi backward compatible (1407 released paths, 1740 operations, 869 reviewed exception(s))` |
| `node scripts/check-openapi-response-schemas.mjs` | 0 | `PASS: 3197 operations / 3148 success responses; 1360 schema omissions (exact baseline sealed)` |
| `NODE_OPTIONS=--max-old-space-size=8192 nice -n 10 node scripts/check-openapi-freshness.mjs` | 0 | `PASS: backend/openapi.json exactly matches a fresh deterministic export` |
| `bash -n scripts/ci-local-gates.sh` | 0 | `section8-shell-syntax exit_code=0` |
| ESLint with backend config on the shell and Markdown files | 0 | `section8-non-typescript-eslint exit_code=0`; both paths are ignored by ESLint (not lint coverage) |
| `gitleaks detect --log-opts="origin/dev..HEAD" --redact --no-banner` before commit | 0 | `section8-precommit-gitleaks exit_code=0` |
| `gitleaks protect --staged --redact --no-banner` | 0 | `section8-staged-gitleaks exit_code=0` |
| Git diff against the six temporary mutation targets | 0 | `section8-all-temporary-mutations-restored exit_code=0` |
| Staged prohibited-addition check plus `git diff --cached --check` | 0 | `SECTION8_SELF_CHECK staged_prohibited_added_lines=0`; `section8-staged-self-check exit_code=0` |

The self-check ran. A full-output Git-diff parser measured
`SECTION8_SELF_CHECK scope=task prohibited_added_lines=0` and
`SECTION8_SELF_CHECK scope=inherited prohibited_added_lines=48`. The inherited
branch additions are outside this proof change; they were not silently repaired
or declared clean. No controller/DTO/generated contract or service-size cap was
changed. The same-shape repair covers all three pre-principal ids; general gate
and BFF preservation cases above passed. Existing PGlite teardown diagnostics
include `Postgres idle client error: Connection terminated unexpectedly`; passing
exit codes are not a warning-free claim.

DECISIONS TAKEN: register the new HTTP suite under the existing release-authority
gate; preserve empty-only census, exact set and all redundant refusals; fix only
the observed pre-principal denial-reason mismatch; use explicit provider/budget
doubles and state their boundary instead of claiming hosted success. The
stage-two fence and real owner/provider/grant ceremonies are NOT PROVEN here.
Full backend/portal/Flutter suites, canonical coverage, CI-wide convergence,
deployment and operational migrations are NOT RUN (orchestrator/owner).

OPEN QUESTIONS FOR THE CTO: none for the bounded section-8 checks. Real owner
signature/custody and complete hosted journey evidence remain independent release
prerequisites, not authority this proof task can invent.
