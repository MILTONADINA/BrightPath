# PG-auth-effects: bounded PostgreSQL response-loss and restart proof

Local implementation/proof evidence only. This does not mark any preflight,
register, requirement, applicability or release row MET. It is not a canonical
backend receipt, a release approval, a provider/browser rehearsal or live proof.

## Source, authority and corrected premises

Task: PG-auth-effects, roadmap items 16/11, R2 AC-004/005/G-4 and BFF
loss/concurrency. The worker prompt supplies CTO-PLAN100-RULINGS-001: one
session per declared sign-in attempt; distinct intentional attempts remain
distinct. The declaration exercised here is the existing private server-issued
`bff_login_attempts.id`, not an invented browser-supplied retry key.

Source baseline and branch, from commands run in this session:

    git rev-parse HEAD
    744c0648c6eae4f773729a9765290713aed15eec

    git branch --show-current
    feature/p100-pg-auth-effects-20261207

    date -u '+EVIDENCE_UTC=%Y-%m-%dT%H:%M:%SZ'
    EVIDENCE_UTC=2026-12-08T06:34:41Z

The baseline already contains the production guards and substantial real-PG
proof. No production guard implementation was missing in the admitted store
boundary, so no production source or migration was changed:

- `supabase/migrations/20260906020000_durable_bff_sessions.sql:88-101` locks the
  principal and consumes a current, unexpired attempt once before writing the
  session/history/CREATED event in the same statement transaction.
- `backend/src/auth/bff-session.store.ts:173-177` already revokes a generated
  handle after ambiguous creation acknowledgement.
- `backend/src/auth/bff-session-lifecycle.helper.ts:243-254` already fences
  failed refresh and revokes through the old historical handle after ambiguous
  finalization.
- Existing real-PG tests in `bff-session-store.integration.spec.ts:615` and
  `:645` already force both creation/global-logout orders and all four
  refresh/logout order/kind combinations, using independent backend PIDs and
  `pg_blocking_pids`. They are included in every full run reported below.
- The existing tests now at `:959` and `:989` already execute real SQL and then
  throw at the Prisma acknowledgement seam. They did not physically withhold
  PostgreSQL protocol responses or kill/restart a writer process.

The remaining work was stronger independent transport/process evidence and an
explicit distinction between one declared attempt and distinct ceremonies.
Existing assertions were preserved. The old model test title at
`adr007-preprincipal-effect-cardinality.spec.ts:355` was clarified from "two
concurrent identical sign-ins ... NOT a single-effect guarantee" to "distinct
password ceremonies declare distinct attempts ... (not transport retry
deduplication)". Its two-session/two-CREATED assertions remain, with a
two-attempt assertion added. A separate same-attempt completion test was added
at `:368`. The model remains explicitly labelled NOT PostgreSQL.

Traceability: accepted ADR-005; BFF_SESSION_STORAGE_SPEC.md durable authority,
ambiguous exchange and recovery sections; INV-CONTRACT-012 / INV-CONC-001;
BP-RELEASE-PRE-PRINCIPAL-RESPONSE-001 and BP-GLOBAL-AC-004/005. This evidence
provides database observations for the R2 review, not the competent review or
signature itself. The falsifiers below remove actual database guards.

## Owned environment and driver boundary

`node scripts/run-p100-pg-auth-effects.mjs` is a bounded companion to the
existing `run-r124-finance-postgres-regression.sh` design. It starts only its
own uniquely named `bp-job-pg-auth-*` PostgreSQL container, with a random
loopback-only port, synthetic fixture credentials and no shared stack, hosted
service or external provider. It explicitly supplies the migrations directory
and selects exactly the two named Jest files with `--runTestsByPath` and
`--maxWorkers=3`.

The existing BFF test bootstrap supplies minimal `auth.users`/`tenants` fixtures
and executes the repository's actual durable BFF migration. It creates a new
random database per suite and uses service_role connections. This is the BFF
migration slice, not a whole-chain migration/Prisma convergence proof. The suite
asserts PostgreSQL major version 17 and independent backend PIDs.

Actual runner output:

    OWNED_POSTGRES=postgres:17-alpine image=sha256:f9cf3e1f0066f0eb0c48707d864f0ac5941e9ff454a072077d97a4d278d07d73 loopback=true

The TCP fault driver is `backend/test/support/bff-response-loss.spec-helper.ts`.
It forwards the real client query, withholds all response frames for the
selected routine, waits for ReadyForQuery with idle transaction status, and asks
an independent connection to assert committed rows/events before destroying that
connection. It returns no fabricated query results. Reconnect/cleanup uses a
normal connection. A missing fault, non-idle transaction or failed witness
rejects the proof.

`backend/test/support/bff-restart-process.spec-helper.ts` starts fresh Node
processes with fresh Prisma pools and the same synthetic fixture keys. Terminal
handle probes require both load and refresh-claim to refuse, plus an exact
message and successful child exit. The crash case starts a separate writer,
observes its committed creation before any reply is forwarded, sends SIGKILL
only to that recorded child, requires its SIGKILL exit with no success message,
then starts another writer PID and requires the same attempt to be refused.

The crash case deliberately leaves one undisclosed ACTIVE session, not zero
rows: a killed process cannot run cleanup. This is the residual custody case
already described by BFF_SESSION_STORAGE_SPEC.md:115-119. No handle was
published; restarting cannot create another session for that consumed attempt.
This is not a claim that all abandoned custody is immediately erased.

## Behavioral observations

Full PostgreSQL suite: 40 cases, including the existing admission-only case. The
in-process cardinality suite: 13 cases. The runner floors each file
independently and rejects missing/duplicate suites, skipped/todo/non-passing
assertions, runtime errors, nonzero process status and invented summary counts.

New database cases in `backend/src/auth/bff-session-store.integration.spec.ts`:

| Location | Observation                                                                                                                                                                                    |
| -------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| :1113    | One declared attempt, two blocked independent completions: one session and one CREATED event; loser refused.                                                                                   |
| :1133    | Distinct explicitly begun attempts for the same identity: distinct session IDs and two CREATED events.                                                                                         |
| :1150    | Reservation response physically lost after commit: one attempt, no session or event; no retry.                                                                                                 |
| :1173    | Creation response lost after commit: undisclosed session revoked, credentials erased, same-attempt replay refused; terminal state checked in a fresh process.                                  |
| :1206    | Refresh-claim response lost after commit: durable REFRESHING remains non-authenticating; zero provider refresh calls; a fresh process cannot load or reclaim it.                               |
| :1239    | Finalization response lost after commit: witness sees generation one before loss, then lifecycle revokes through the historical handle; one provider call and one event of each declared kind. |
| :1289    | Logout response lost after commit: revoked row and erased credentials persist; fresh-process reads refuse; another revoke adds no event.                                                       |
| :1309    | Writer killed after committed creation before reply: restarted writer refuses the consumed attempt; one retained session and one CREATED event.                                                |

Provider exchange and principal validation are controlled fixtures; the
database, Prisma adapters, custody crypto, BFF store/lifecycle and TCP loss are
real.

## Test first, then implementation

Initial command, with a transparent transport bootstrap (no response
withholding):

    node scripts/run-p100-pg-auth-effects.mjs

Exit 1. Actual output from that run:

    Tests:       5 failed, 47 passed, 52 total
    JEST_EXIT=1 mutation=none
    SUITE_RESULT backend/src/auth/bff-session-store.integration.spec.ts 34/39 passed
    CLEANUP: owned PostgreSQL container removed and absence verified; exit 0

The failures included "Received promise resolved instead of rejected" for the
loss cases. The claim case timed out because the transparent bootstrap never
produced a loss witness; that failed run also reported worker teardown leakage.
Those are retained failures, not passes. The driver was then implemented to
withhold real frames, independently witness commit, close the socket and bound a
missing-witness failure. The first implemented driver run returned:

    Tests:       52 passed, 52 total
    PASS: PG-auth-effects 52/52 tests; 0 skipped; exit 0; mutation=none

A killed-writer/restarted-writer case was subsequently added and the new runner
floor increased from 39 to 40 database-suite cases. No existing floor changed.

## Mutation proofs on the final code inputs

Each invocation below exits 1, as expected. Mutations replace exactly one
reviewed SQL predicate in memory before creating functions in the owned random
database. They do not edit any migration file or production TypeScript. An
unknown or non-unique mutation target fails setup. Each container/database is
removed after its run; the restored run starts from the unmodified migration.

| Command                                                                  | Exit | Verbatim result lines                                                                  | Falsified observation                                                                                     |
| ------------------------------------------------------------------------ | ---- | -------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| `node scripts/run-p100-pg-auth-effects.mjs --mutation login-consumption` | 1    | `Tests:       4 failed, 49 passed, 53 total`; `JEST_EXIT=1 mutation=login-consumption` | Removing consumed_at IS NULL admits duplicate creation, including the restarted writer.                   |
| `node scripts/run-p100-pg-auth-effects.mjs --mutation refresh-owner`     | 1    | `Tests:       5 failed, 48 passed, 53 total`; `JEST_EXIT=1 mutation=refresh-owner`     | Admitting REFRESHING as a claim source permits multiple owners and reclaims a fenced attempt.             |
| `node scripts/run-p100-pg-auth-effects.mjs --mutation historical-logout` | 1    | `Tests:       4 failed, 49 passed, 53 total`; `JEST_EXIT=1 mutation=historical-logout` | Requiring the current hash in the historical locator strands committed generation-one custody after loss. |
| `node scripts/run-p100-pg-auth-effects.mjs --mutation login-epoch`       | 1    | `Tests:       3 failed, 50 passed, 53 total`; `JEST_EXIT=1 mutation=login-epoch`       | Removing current-epoch binding permits creation from attempts fenced by global logout.                    |

All four final mutation invocations also printed:

    CLEANUP: owned PostgreSQL container removed and absence verified; exit 0

Earlier mutation runs before the killed-writer case used 52 cases and are not
substituted for the final 53-case counts above. These are four targeted guard
mutants, not an exhaustive mutation-score claim.

Final restored command:

    node scripts/run-p100-pg-auth-effects.mjs; rc=$?; printf 'RESTORED_DRIVER_EXIT=%s\n' "$rc"; exit "$rc"

Exit 0. Verbatim output:

    SOURCE_COMMIT=744c0648c6eae4f773729a9765290713aed15eec
    PROCESS_CRASH_PROOF: writer killed after commit before reply; restarted writer refused the same attempt
    Test Suites: 2 passed, 2 total
    Tests:       53 passed, 53 total
    JEST_EXIT=0 mutation=none
    SUITE_RESULT backend/src/auth/adr007-preprincipal-effect-cardinality.spec.ts 13/13 passed
    SUITE_RESULT backend/src/auth/bff-session-store.integration.spec.ts 40/40 passed
    PASS: PG-auth-effects 53/53 tests; 0 skipped; exit 0; mutation=none
    CLEANUP: owned PostgreSQL container removed and absence verified; exit 0
    RESTORED_DRIVER_EXIT=0

Runner selftests were rerun after the floor increase:

    node --test scripts/p100-pg-auth-effects-runner.test.mjs
    ℹ tests 14
    ℹ pass 14
    ℹ fail 0
    ℹ skipped 0
    RUNNER_SELFTEST_EXIT=0

There are 13 hostile report cases plus the complete passing fixture. These
fixtures test evidence rejection, not application behavior.

## Other verification actually run

Commands are from the repository root unless explicitly prefixed with backend/.
Every exit listed below is the observed command exit, not inferred from text.

| Command                                                                                                 | Exit | Verbatim output line                                                                                                                                                                                           |
| ------------------------------------------------------------------------------------------------------- | ---- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `node scripts/check-spec-traceability.mjs`                                                              | 0    | `spec traceability: 413 clauses, 104 gates, 398 mechanical, 13 PROCESS, 0 UNENFORCED, 411 falsifiable / 0 not, 411 justified`                                                                                  |
| `node scripts/check-tenancy-invariants.mjs`                                                             | 0    | `tenancy invariants: 537 findings (TENANCY-001=530, TENANCY-002=7); 210 current / 210 recorded identities; 11 sanctioned IDENTITY_LIFECYCLE decisions; 316 triaged BASELINE; 9237 tenant-scoped calls scanned` |
| `node scripts/check-openapi-breaking.mjs`                                                               | 0    | `PASS: openapi backward compatible (1407 released paths, 1740 operations, 869 reviewed exception(s))`                                                                                                          |
| `node scripts/check-openapi-response-schemas.mjs`                                                       | 0    | `PASS: 3196 operations / 3146 success responses; 1361 schema omissions (exact baseline sealed)`                                                                                                                |
| `NODE_PATH="$PWD/node_modules/.pnpm/tslib@2.8.1/node_modules" node scripts/check-openapi-freshness.mjs` | 0    | `PASS: backend/openapi.json exactly matches a fresh deterministic export`                                                                                                                                      |
| `node scripts/check-backend-jest-mount-scope.mjs`                                                       | 0    | `PASS: 6689 backend jest specs read only inside backend/ (INV-VERIFY-097)`                                                                                                                                     |
| `cd backend && NODE_OPTIONS=--max-old-space-size=8192 npx tsc -p tsconfig.build.json --noEmit`          | 0    | `BACKEND_TYPECHECK_EXIT=0` (wrapper marker after the background command)                                                                                                                                       |
| `git diff --check`                                                                                      | 0    | No whitespace diagnostics.                                                                                                                                                                                     |

Freshness and production typecheck ran in the background with 1200-second tool
timeouts and retained logs. Their output markers were respectively
`OPENAPI_FRESHNESS_EXIT=0` and `BACKEND_TYPECHECK_EXIT=0`. Freshness builds an
isolated deterministic artifact; no canonical full-backend suite was run.

Final formatting/lint command, run from backend/, exit 0:

    npx prettier --write src/auth/bff-session-store.integration.spec.ts src/auth/adr007-preprincipal-effect-cardinality.spec.ts test/support/bff-response-loss.spec-helper.ts test/support/bff-restart-process.spec-helper.ts ../scripts/run-p100-pg-auth-effects.mjs ../scripts/p100-pg-auth-effects-runner.test.mjs && npx eslint src/auth/bff-session-store.integration.spec.ts src/auth/adr007-preprincipal-effect-cardinality.spec.ts test/support/bff-response-loss.spec-helper.ts test/support/bff-restart-process.spec-helper.ts --max-warnings=0
    FORMAT_LINT_EXIT=0

### Extra spec-type diagnostic, not a full spec typecheck pass

An additional inline TypeScript compiler-API check explicitly included both
specs and both new helpers (the production tsconfig excludes specs). It exited
1, with historical model/fixture type errors plus two newly exposed issues. The
new shared scope literal and optional Node IPC disconnect were corrected. The
additional full-spec check is NOT reported as passing.

A separate final compiler-API comparison then checked the final four roots
against the same roots with the two existing specs supplied by
`git show HEAD:backend/<path>` (HEAD was the baseline above). It compares
complete normalized diagnostics including file, code, message and offending
source line; no diagnostic is suppressed and no persistent baseline/tsconfig is
changed. Actual output, exit 0:

    SPEC_DIAGNOSTICS current=27 baseline=27 new=0
    PASS: changed BFF specs/drivers introduce zero diagnostics versus HEAD; existing spec type debt is not a full typecheck pass
    SPEC_TYPE_DIFF_EXIT=0

For example, the historical model passes Prisma.Sql unknown values to its
string-keyed Maps. The earlier diagnostic included:

    error TS2345: Argument of type 'unknown' is not assignable to parameter of type 'string'.

The executed comparison invocation, from backend/ (output redirection omitted
here only for readability), was:

```sh
NODE_OPTIONS=--max-old-space-size=8192 node -e 'const ts=require("typescript");const cp=require("node:child_process");const path=require("node:path");const config=ts.readConfigFile("tsconfig.json",ts.sys.readFile);const parsed=ts.convertCompilerOptionsFromJson(config.config.compilerOptions,process.cwd());const options={...parsed.options,incremental:false,noEmit:true};const specs=["src/auth/bff-session-store.integration.spec.ts","src/auth/adr007-preprincipal-effect-cardinality.spec.ts"];const roots=[...specs,"test/support/bff-response-loss.spec-helper.ts","test/support/bff-restart-process.spec-helper.ts"];const baseline=new Map(specs.map(p=>[path.resolve(p),cp.execFileSync("git",["show",`HEAD:backend/${p}`],{encoding:"utf8"})]));function check(before){const host=ts.createCompilerHost(options);const original=host.readFile.bind(host);host.readFile=p=>before&&baseline.has(path.resolve(p))?baseline.get(path.resolve(p)):original(p);const program=ts.createProgram(roots,options,host);return [...parsed.errors,...ts.getPreEmitDiagnostics(program)].map(d=>({file:d.file?.fileName,code:d.code,message:ts.flattenDiagnosticMessageText(d.messageText," "),line:d.file&&d.start!==undefined?d.file.text.slice(d.file.text.lastIndexOf("\n",d.start)+1,d.file.text.indexOf("\n",d.start)).trim():""}));}const before=check(true);const current=check(false);const old=new Set(before.map(d=>JSON.stringify(d)));const added=current.filter(d=>!old.has(JSON.stringify(d)));console.log(`SPEC_DIAGNOSTICS current=${current.length} baseline=${before.length} new=${added.length}`);for(const d of added) console.log(JSON.stringify(d));if(added.length) process.exitCode=1;else console.log("PASS: changed BFF specs/drivers introduce zero diagnostics versus HEAD; existing spec type debt is not a full typecheck pass");'
```

This is a diagnostic comparison, not a new gate/floor or a replacement for
canonical typechecking. Existing type debt remains for its owning lane.

## Exact final proof inputs

Command: `shasum -a 256` on the paths below; exit 0. These match the inputs of
the final restored runner (the runner also prints its input digests):

```text
72b57e49710254f0b50a4f02aa26339b97446cc7da1518c04f7f46f136541cb1  backend/src/auth/bff-session-store.integration.spec.ts
451110cc273cf32dd0c0dd69e5a2423429a80db482671128bcd1a952a75a298e  backend/src/auth/adr007-preprincipal-effect-cardinality.spec.ts
05b63200e349ff2aa94870f262e357c148490941f202ad6c59823732e383d382  backend/test/support/bff-response-loss.spec-helper.ts
497b412bd7ae790157b45b0e27493c83913c6c73ecb71454502c47b1698d808c  backend/test/support/bff-restart-process.spec-helper.ts
19305ad1120b81f837223ef88adbd9acbe25da6eb91543d53692d91d2ed57669  scripts/run-p100-pg-auth-effects.mjs
8bd8e8e9fffb76dfb9300a64db47c012120b56a65bf88fa71d8f8b5b9800cd1c  scripts/p100-pg-auth-effects-runner.test.mjs
bbacc298408a0aafc4e493bfcc9975591441dbabeaa2d4ccf83133543aae9b0d  supabase/migrations/20260906020000_durable_bff_sessions.sql
```

## Integration and remaining boundaries

- Shared `scripts/ci-local-gates.sh`, operation catalogue, OpenAPI and generated
  clients are untouched. The new bounded runner is not wired into shared CI;
  that remains an integrator action. The existing shared R124 floor was not
  lowered or edited. No new normative clause or public API was introduced.
- No assertions were removed, weakened or replaced. The model title change is a
  clarification, not a claim that repeated independent HTTP password calls share
  one attempt. Separate passwordLogin calls allocate separate attempts;
  transport retry deduplication across those invocations is not established.
- No full migration replay, database-server crash/restore, production
  AppModule/browser/cookie/CSRF ceremony, real provider exchange, hosted ingress
  loss or device behavior is established here. The actual SIGKILL case is an
  application writer crash against a still-running PostgreSQL server.
- R2 semantic review, profile approval/signature, source-bound final integration
  acceptance and the canonical full-backend receipt remain outside this bounded
  worker proof. This file does not change their lifecycle state.
- Signal/recovery intent: ambiguous failures remain refusals; historical-handle
  logout erases reachable committed custody; a lost claim is not reclaimed;
  killed-writer orphan custody stays undisclosed until expiry/approved cleanup.
  Production telemetry/alert thresholds and operational cleanup approval are not
  manufactured by these tests.
