# Provider session r7 — backend refresh-consumption completion

Scope: latest CTO 01:55 continuation. Starting HEAD `043a854fd2` is preserved;
the SEC-061 draft was inherited, read, completed and verified. This is local
implementation evidence, not deployment, canonical backend verification or
release admission. No hosted setting, shared stack or production system was
changed. Counted live proofs on the rebuilt production-mode stack are outside
this job, not an OWED-LIVE task attempted by this worker.

## Decision and sibling-path sweep

SEC-061 now has a durable backend fence (INV-SEC-235), superseding the earlier
blanket accepted-residual disposition for NestJS-mediated refresh. The existing
row can hold family state, so no new table is introduced:

- `backend/prisma/schema.prisma:8304`: existing `bff_sessions` model;
  `backend/src/auth/bff-session.store.ts:202`: existing PostgreSQL-backed claim.
- `backend/src/auth/bff-session-lifecycle.helper.ts:197,225`: the sole product
  NestJS refresh-grant orchestration. `bff-provider-exchange.helper.ts:108`
  sends the provider refresh grant; its other product consumers use password
  or MFA ceremonies, not refresh grants. `bff-web-session.response.ts:114`
  calls the BFF lifecycle. No raw refresh-token input route is added.
- `bff-session-crypto.helper.ts:165`: domain-separated HMAC receipts bound to
  principal and BFF family, compared across retained key versions; generation
  changes cannot make a consumed token new. Only keyed digests reach SQL.
- `bff-refresh-family.helper.ts:49`: consume before provider I/O, fail closed
  on lost/malformed acknowledgement. Reuse revokes the BrightPath row and exact
  provider session plus refresh descendants through the existing revocation
  function/event. Supplementary JWT-bound local provider sign-out is wired by
  `bff-web-session.runtime.ts:107` and asserted at the HTTP boundary in its spec.
  Expired-JWT sign-out failure cannot undo the committed provider-row deletion.
- `bff-session-lifecycle.helper.ts:221`: clear cookies on the typed ended-family
  refusal from claimRefresh, but never revoke a concurrent claim's winner.
- Native has two provider-direct paths, not NestJS refresh paths:
  `apps/flutter/lib/core/api/native_session_refresh.dart:94` uses
  GoTrueClient.refreshSession; lines 137-139 POST the raw provider refresh grant.
  They remain outside this backend fence and do not establish provider parent
  refusal. Native activation remains governed by its existing release profile.
- Existing-store fixtures updated: store unit spec; ADR-007 effect-cardinality;
  FR-012 terminal fence; FR-015 durable revocation; US-42.6 one-chain model;
  external-PostgreSQL fixture installs the additive receipt migration. These
  legacy models acknowledge fresh-token consumption; the new replay regression
  independently executes the actual receipt SQL, not those models.

The migration extends the existing RLS-protected server-managed identity-session
row. It adds no anon/authenticated policy, no new audit-fact writer and no audit
chain-lock call site. The existing typed REVOKED security event contains only
identity/session/event/time fields. Receipts share the family's absolute expiry
and deletion lifecycle; old HMAC key versions must remain for unexpired families.
The PGlite regression checks receipt content, count, no plaintext, event columns,
key/process rotation, sibling survival, refresh descendant deletion, RLS/ACLs
and cascade cleanup. It is not a live provider or multi-process locking proof.

## SEC-061 base failure, pass and mutation

All heavy commands below were preceded by:

    python3 "$HOME/Library/Application Support/BrightPath/tools/workers/mem-guard.py" --wait 600

All reported tests ran after root `pnpm install --frozen-lockfile --prefer-offline`.
The install was repeated after disposable standalone dependency copies were
removed; final production typecheck and module runs used the workspace install.

At the beginning of this continuation, omit the new consume call in
BffSessionStore.claimRefresh and run the inherited regression (exit 1):

    nice -n 10 env TS_NODE_PROJECT=backend/tsconfig.json node backend/src/auth/sec061-refresh-family.pglite-runner.cjs

    SEC-061 normal_single_refresh=accepted provider_exchanges=1
    AssertionError [ERR_ASSERTION]: Missing expected rejection: consumed provider refresh token must be refused

After completing assertions, the final regression was also copied to a disposable
`git archive HEAD` backend snapshot at `docs/evidence/sec061-base`. This independently
checks the unchanged starting backend, not merely a hand-written reproduction.
The additive migration is available as fixture schema in that snapshot, but the
base backend has no consumption fence. Base replay command (exit 1):

    nice -n 10 env TS_NODE_PROJECT=docs/evidence/sec061-base/backend/tsconfig.json node docs/evidence/sec061-base/backend/src/auth/sec061-refresh-family.pglite-runner.cjs

    SEC-061 normal_single_refresh=accepted provider_exchanges=1
    AssertionError [ERR_ASSERTION]: Missing expected rejection: consumed provider refresh token must be refused

With the completed fix (exit 0):

    nice -n 10 env TS_NODE_PROJECT=backend/tsconfig.json node backend/src/auth/sec061-refresh-family.pglite-runner.cjs

    SEC-061 normal_single_refresh=accepted provider_exchanges=1
    SEC-061 consumed_replay=401 bff_family=REVOKED provider_family=gone sibling=LIVE audit=REVOKED plaintext_receipts=0
    SEC-061 migration_replay=PASS existing_row_receipts=PASS RLS=enabled client_receipt_access=denied RPC=service_role_only cleanup=cascade

Mutation removes only the SQL receipt-intersection guard in the test's in-memory
migration copy; it never edits an existing migration. Expected exit 1:

    nice -n 10 env TS_NODE_PROJECT=backend/tsconfig.json BP_SEC061_MUTATION=reuse-check node backend/src/auth/sec061-refresh-family.pglite-runner.cjs

    AssertionError [ERR_ASSERTION]: Missing expected rejection: consumed provider refresh token must be refused

The normal command above passes again without that test-only mutation input.
The cookie regression also failed before its lifecycle fix:

    nice -n 10 pnpm --dir backend exec jest src/auth/bff-session-lifecycle.helper.spec.ts --maxWorkers=3 --no-cache

    Expected number of calls: 1
    Received number of calls: 0
    Tests:       1 failed, 30 passed, 31 total

The restored focused unit/store/runtime/fixture run passed:

    nice -n 10 pnpm --dir backend exec jest src/auth/bff-refresh-family.helper.spec.ts src/auth/bff-session-lifecycle.helper.spec.ts src/auth/bff-session-crypto.helper.spec.ts src/auth/bff-session.store.spec.ts src/auth/bff-web-session.runtime.spec.ts src/auth/web-credentials/us-42-6-refresh-one-chain.spec.ts src/auth/web-credentials/fr-012-refresh-cas-terminal-fence.spec.ts src/auth/web-credentials/fr-015-durable-bff-revocation.spec.ts src/auth/adr007-preprincipal-effect-cardinality.spec.ts --maxWorkers=3 --no-cache

    Test Suites: 9 passed, 9 total
    Tests:       192 passed, 192 total

## SEC-059 / SEC-064 backend proof, NOT REPRODUCED on the base

No invented source fix: default production provider-session liveness and backend
MFA/elevation fences already exist on `da1a4e4af1`. The next request whose provider
read starts after logout is refused without a positive cross-request cache;
each read has a 1000 ms application wait bound. This is not a total HTTP latency
promise or cancellation of in-flight work. The existing liveness spec exercises
that exact bound with fake timers and an unanswered provider query.

Initial unchanged-source command, also rerun after mutation restoration:

    nice -n 10 pnpm --dir backend exec jest src/auth/web-credentials/provider-edge-liveness.spec.ts src/auth/web-credentials/sec064-provider-assurance.spec.ts src/auth/mfa-policy.guard.spec.ts --maxWorkers=3 --no-cache

    Test Suites: 3 passed, 3 total
    Tests:       37 passed, 37 total

Mutation: disable productionProviderSessionLiveness's default production adapter;
independently replace `decision.elevated` with `decision` in the purpose verifier.
Expected failing command:

    nice -n 10 pnpm --dir backend exec jest src/auth/web-credentials/provider-edge-liveness.spec.ts src/auth/web-credentials/sec064-provider-assurance.spec.ts --maxWorkers=3 --no-cache

    Received promise resolved instead of rejected
    Expected: false
    Received: true
    Test Suites: 2 failed, 2 total
    Tests:       15 failed, 15 total

Restoration verified against the supplied batch base:

    git diff --exit-code da1a4e4af1 -- backend/src/auth/web-credentials/provider-session-liveness.helper.ts backend/src/auth/web-credentials/purpose-elevation.helper.ts backend/src/auth/mfa-policy.guard.ts && printf 'SEC-059 SEC-064 production fences unchanged from da1a4e4af1; mutations restored\n'

    SEC-059 SEC-064 production fences unchanged from da1a4e4af1; mutations restored

SEC-064's claim is backend-only: provider aal2/TOTP AMR cannot create operation
authority without the exact current server purpose/principal/session/generation/
factor proof. Provider same-code TOTP anti-replay is not established or fixed.
SEC-065 remains NOT REPRODUCED in the inherited provider attempt, preserved in
`sec061-parent-reuse-20261213.md`; its 422/200 password results are historical,
not a live run claimed by this continuation. No password-policy code change.

## Lint, typecheck, migrations and security checks

    nice -n 10 pnpm --dir backend exec eslint src/auth/bff-refresh-family.helper.ts src/auth/bff-refresh-family.helper.spec.ts src/auth/bff-session-crypto.helper.ts src/auth/bff-session-crypto.helper.spec.ts src/auth/bff-session-lifecycle.helper.ts src/auth/bff-session-lifecycle.helper.spec.ts src/auth/bff-session.store.ts src/auth/bff-session.store.spec.ts src/auth/bff-web-session.runtime.ts src/auth/bff-web-session.runtime.spec.ts src/auth/sec061-refresh-family.spec.ts src/auth/bff-session-store.integration.spec.ts src/auth/adr007-preprincipal-effect-cardinality.spec.ts src/auth/web-credentials/fr-012-refresh-cas-terminal-fence.spec.ts src/auth/web-credentials/fr-015-durable-bff-revocation.spec.ts src/auth/web-credentials/us-42-6-refresh-one-chain.spec.ts --max-warnings=0
    ESLINT all 16 changed backend TypeScript files PASS

    nice -n 10 backend/node_modules/.bin/eslint --no-config-lookup --config scripts/agent-tool-eslint.config.mjs backend/src/auth/sec061-refresh-family.pglite-runner.cjs --global require --global __dirname --global process --global Buffer --global console --global Response --max-warnings=0
    ESLINT SEC-061 PostgreSQL runner PASS

    nice -n 10 env NODE_OPTIONS=--max-old-space-size=16384 pnpm --dir backend exec tsc -p tsconfig.build.json --noEmit
    TYPECHECK tsc -p tsconfig.build.json --noEmit PASS

Full repository in-process migration replay used replayChain, expectedColumns,
actualColumns and compare from scripts/lib/pglite-whole-chain-replay.mjs, asserting
empty failures/mismatches (not merely the new migration's existence):

    SEC-061 repository_migration_replay=PASS migrations=729 replay_failures=0 prisma_mismatches=0

    nice -n 10 node scripts/check-migration-review.mjs
    PASS: migration review - 953 reviewed tables, 0 baselined findings, 42 named FR-015 history debt tables, 17 pinned STATE classifications, 1 pinned reviewed dynamic blocks

    node scripts/check-migration-rls.mjs
    PASS: migration RLS lint — 1464 public tables in 729 migrations, 122 control-plane exemptions, 0 baselined violations

    node scripts/check-tenancy-invariants.mjs --selftest
    selftest OK: 38 probe and ratchet cases hold

    node scripts/check-tenancy-invariants.mjs
    tenancy invariants: 529 findings (TENANCY-001=522, TENANCY-002=7); 207 current / 207 recorded identities; 12 sanctioned IDENTITY_LIFECYCLE decisions; 310 triaged BASELINE; 9253 tenant-scoped calls scanned

    node scripts/security-inventories.mjs --check
    security inventories: current

No baseline/floor/threshold/exclusion was edited. No root scripts were changed.
No endpoint/DTO/catalogue changed, hence no OpenAPI/client regeneration or census
pin move is requested. Prisma generation is the existing install lifecycle.

## Module coverage: base and final production source

Base command in the disposable archive's backend directory (absolute Jest binary
from the workspace; NODE_PATH points to the workspace's pinned tslib):

    nice -n 10 env NODE_OPTIONS=--max-old-space-size=16384 NODE_PATH=/Users/milto/Projects/BrightPath-runtime/work/w-fb-psess-1212/node_modules/.pnpm/tslib@2.8.1/node_modules node /Users/milto/Projects/BrightPath-runtime/work/w-fb-psess-1212/backend/node_modules/jest/bin/jest.js src/auth --maxWorkers=3 --no-cache --coverage --coverageDirectory=../../sec061-base-coverage --coverageReporters=json --coverageReporters=text-summary --collectCoverageFrom='auth/**/*.ts' --collectCoverageFrom='!**/*.spec.ts' --collectCoverageFrom='!**/*.spec-helper.ts' --collectCoverageFrom='!**/*.d.ts' --coverageThreshold='{}'

    Statements   : 94.04% ( 8857/9418 )
    Branches     : 90.41% ( 4931/5454 )
    Functions    : 91.34% ( 1394/1526 )
    Lines        : 94.54% ( 8133/8602 )
    Test Suites: 418 passed, 418 total
    Tests:       4911 passed, 4911 total

Head command from repository root:

    nice -n 10 env NODE_OPTIONS=--max-old-space-size=16384 NODE_PATH=/Users/milto/Projects/BrightPath-runtime/work/w-fb-psess-1212/node_modules/.pnpm/tslib@2.8.1/node_modules pnpm --dir backend exec jest src/auth --maxWorkers=3 --no-cache --coverage --coverageDirectory=../docs/evidence/sec061-head-coverage --coverageReporters=json --coverageReporters=text-summary --collectCoverageFrom='auth/**/*.ts' --collectCoverageFrom='!**/*.spec.ts' --collectCoverageFrom='!**/*.spec-helper.ts' --collectCoverageFrom='!**/*.d.ts' --coverageThreshold='{}'

    Statements   : 94.07% ( 8902/9463 )
    Branches     : 90.42% ( 4956/5481 )
    Functions    : 91.4% ( 1403/1535 )
    Lines        : 94.57% ( 8176/8645 )
    Test Suites: 420 passed, 420 total
    Tests:       4935 passed, 4935 total

Both commands exited 0. Statement coverage increased; all added statements and
functions are behavior-covered. The JSON maps were checked against every changed
non-test source line (including untracked new source), not just rounded totals:

    COVERAGE uncovered_changed_statements_and_functions=none

The compact result and exact coverage-audit command are retained in
`provider-session-r7-coverage-20261213.json`; disposable maps/snapshot are removed.
Earlier discarded attempts failed on a mismatched standalone Prisma install or
missing files in the initial archive. A typecheck run while the snapshot was
under backend/docs included that scratch tree and failed; moving it out and
rerunning produced the passing production typecheck above. These failed attempts
are not claimed as passing checks. The final auth-module commands above include
all suites, not an exclusion/filter workaround. Whole-backend 99/99/99/81 and
full CI remain the canonical runner's responsibility, not this module diagnostic.
