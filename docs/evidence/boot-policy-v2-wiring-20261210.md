# P1 — signed v2 boot and once-per-target baseline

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
