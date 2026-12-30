# PG-migrations — bounded local PostgreSQL evidence

Task: roadmap item 16, G4.7 / G6.3 migration axis only. Source base:
`744c0648c6eae4f773729a9765290713aed15eec` on
`feature/p100-pg-migrations-20261207`, initially clean. This is component
evidence, not a preflight-row disposition, canonical backend receipt, release
approval, production migration or live-system assertion.

## Contract and premise reconciliation

- Authority: `PREFLIGHT_CHECKLIST.md:119-121,155-157`, `INV-DATA-001`,
  `INV-DATA-005`, `INV-DATA-012`, `INV-VERIFY-001/002`, and the assigned plan's
  sections 3 and 7. No new normative clause or lifecycle/register edit is
  needed.
- Already present: `scripts/check-migration-replay.sh` has empty Supabase
  replay, seed execution checks, Prisma introspection, catalog-backed structural
  comparison, and planted-drift checks.
  `scripts/check-migration-replay.test.mjs` already tests fail-closed replay
  behavior; `whole_chain_prisma_parity.test.mjs` is PGlite evidence.
- Missing premise: that runner owns the shared Supabase lifecycle; it is not the
  task-authorized disposable plain PostgreSQL runner. The new `--postgres` tier
  dispatches before any legacy stack handling. The legacy gate and all its
  assertions remain; its nonempty diagnostic directories are retained instead of
  recursively deleted.
- The actual schema disproved a fixture assumption: the predecessor still
  enforces `students_tenant_id_admission_number_key`. Learner fixtures use
  distinct legacy numbers, rather than changing that production constraint or
  claiming a scoped numbering migration this task did not implement.
- A plain PG bootstrap is not the provider Auth schema. This tier checks every
  public Prisma model/column and public structural fact, explicitly excluding
  provider-owned `auth` facts and `auth` reverse exceptions from this tier only.
  The original full Supabase comparator and both exception files are unchanged.
  An initial new-wrapper error treated 18 absent provider Auth exceptions as
  stale; the public-only result projection was corrected, not the canonical
  allowlists.

## Implemented proof boundary

`check-migration-replay.sh --postgres` owns one unique `bp-job-*` PG17
container, with a random `127.0.0.1` port, synthetic password/data, no supplied
database URL, and CPU/memory/PID limits. It reuses
`supabase/migrations/tests/fixtures/r124_finance_postgres_writer_bootstrap.sql`
for the provider substrate, not hand-built application tables.

The adapter refuses nonempty catalogs, wrong engines,
malformed/duplicate/out-of-order migration names, and corpora below the existing
200-file PG floor. Every filename is replayed without rewriting committed SQL.
The proof-only `bp_replay` schema records the exact ordered names and SHA-256
source digests. `seed.sql` executes and its demo tenant is checked. Prisma
introspection runs from an isolated scratch config with a minimal environment;
canonical checked-in schemas are not rewritten. The structural comparator reads
real `pg_constraint` referential actions and column-list nulling evidence and
uses the unchanged shrink-only allowlists.

The nine database cases use real prefix-replayed checkpoint copies immediately
before these two existing migrations:

- `20261123210000_students_minimum_learner_data.sql`: additive nullable expand,
  old-client recorded-value preservation, new-client unknowns, unsafe rollback
  refusal, disconnect rollback of partial DDL/data, and whole-tail forward
  upgrade.
- `20261204090000_batch_operations_organization_scope.sql`: populated backfill,
  partial nontransactional DDL recovery, committed replay after the recovering
  actor receives no receipt, sibling-scope preservation, and whole-tail upgrade.

Fixtures contain two tenants and two sibling schools in tenant A. Eight batch
rows distinguish local starters, missing school, cross-tenant organization,
foreign starter, no starter, and a foreign starter whose organization is local.
The last case independently challenges the profile-tenant predicate rather than
allowing the organization predicate to mask its removal. RLS flags, policies and
ACLs are compared before/after the representative expand/backfill cases.

Concurrency is not inferred from timing: the recovery connection's backend PID
must appear waiting for a lock actually held by the independent writer, as
reported by `pg_stat_activity` and `pg_blocking_pids`. After the profile change
commits, the retry must preserve the previously established sibling-school fact.
The response-loss case deliberately discards the migration receipt after a real
commit and reconnects; it is not a wire-fault/proxy or application HTTP proof.

## Retained execution and source binding

Raw final local output: `docs/evidence/pg-migrations-20261208.log`. Its SHA-256
is `2380f9644597efa366776208cf56aea662fd0ed06f21d0d85e40ae71adb2784b`. The log
is intentionally retained as evidence despite the repository's general log
ignore rule. Scratch introspection diagnostics contain synthetic configuration
only and are not copied into the repository.

Exact command (from the repository root):

```sh
set -o pipefail; { TMPDIR=/Users/milto/.hermes/cache/scratch bash scripts/check-migration-replay.sh --postgres --selftest && TMPDIR=/Users/milto/.hermes/cache/scratch bash scripts/check-migration-replay.sh --postgres; rc=$?; printf 'PG-MIGRATIONS FINAL-LOCAL exit=%s\n' "$rc"; exit "$rc"; } | tee docs/evidence/pg-migrations-20261208.log
```

Observed exit: 0. Exact retained lines:

```text
SOURCE: HEAD=744c0648c6eae4f773729a9765290713aed15eec migration_manifest_sha256=e0c4e7aee935c576576c9344c2c91d7bcfb2f9ef0bf431d21ac5690a875b6196 proof_inputs_sha256=9ab596d93aec7c2a1ed338d10d73566d2dc1c88e37c90204f5881d5a07e4e0e1
ENGINE: postgres:17-alpine sha256:f9cf3e1f0066f0eb0c48707d864f0ac5941e9ff454a072077d97a4d278d07d73
PASS: real PG empty replay (708/708 migrations; exact ordered SHA-256 ledger; seed.sql executed)
PASS: real PG public Prisma comparison (1294 models, 16222 columns, 0 mismatches; provider auth excluded)
PASS: real PG public Prisma structural comparison (3745 catalog FK actions; canonical shrink-only allowlists)
PASS: real PG migration classes (9/9; two tenants, sibling schools, concurrent recovery, upgrade, rollback refusal, retry and planted drift)
CLEANUP: removed owned container bp-job-pg-migrations-358c15d5fc7abdc7
PG-MIGRATIONS FINAL-LOCAL exit=0
```

The preceding selftest emitted `# tests 8`, `# pass 8`, `# fail 0`, with no
skipped, cancelled or todo tests. The database suite emitted `# tests 9`,
`# pass 9`, `# fail 0`, also with no skipped/cancelled/todo tests. The
intentionally dropped visitor table produces `blocking=25 stale_allow=4` inside
the negative selftest; that is the expected rejection, not tolerated drift in
the baseline replay.

The source line binds the working implementation on the named base commit, not
an assertion that uncommitted worker changes were already in that commit.
`proof_inputs_sha256` binds the driver, both proof files, adapters, reused
parsers, allowlists, Prisma schema, seed and provider bootstrap; the migration
manifest binds every ordered SQL name/content. The evidence files are not proof
inputs.

## Test-first and mutation record

First command, before implementation:
`node --test --test-concurrency=1 --test-reporter=tap scripts/migration-replay-postgres.test.mjs`.
It exited 1 with `ERR_MODULE_NOT_FOUND` for the not-yet-created PostgreSQL
adapter; the session wrapper printed `PG-MIGRATIONS RED exit=1`. This
demonstrated absent proof infrastructure, not a pre-existing production data
corruption.

During implementation the first actual run rejected the invalid learner-number
fixture (three database cases failed), and the cleanup diagnostic had a Docker
error-casing mismatch. Both were corrected without touching migrations. The
subsequent public structural projection error is described above. Restored runs
then executed the complete database suite, not a filtered subset.

Each following mutation was applied alone, exercised, and restored. All listed
exit codes are expected failures (1), never reported as passing gate runs.
`U(pattern)` below means the exact command family
`node --test --test-concurrency=1 --test-name-pattern='<pattern>' scripts/migration-replay-postgres.test.mjs`.
`PG` means
`TMPDIR=/Users/milto/.hermes/cache/scratch bash scripts/check-migration-replay.sh --postgres`.
Session commands captured `$?` and printed the quoted mutation marker.

| Removed guard                               | Command                                | Exit | Exact session output line                              |
| ------------------------------------------- | -------------------------------------- | ---- | ------------------------------------------------------ |
| Empty catalog rejection                     | U(migration replay refuses a nonempty) | 1    | `MUTATION EMPTY-GUARD exit=1 expected=1`               |
| Ordered name/checksum ledger equality       | U(migration replay requires the exact) | 1    | `MUTATION LEDGER-GUARD exit=1 expected=1`              |
| Test process/status/population/result check | U(migration-class result guard)        | 1    | `MUTATION RESULT-GUARD exit=1 expected=1`              |
| Dedicated loopback target admission         | U(connection admission)                | 1    | `MUTATION TARGET-GUARD exit=1 expected=1`              |
| PG17 admission                              | U(engine admission)                    | 1    | `MUTATION ENGINE-GUARD exit=1 expected=1`              |
| Corpus floor                                | U(whole-chain admission)               | 1    | `MUTATION CORPUS-FLOOR exit=1 expected=1`              |
| Filename grammar                            | U(whole-chain admission)               | 1    | `MUTATION FILENAME-GUARD-ISOLATED exit=1 expected=1`   |
| Unique version                              | U(whole-chain admission)               | 1    | `MUTATION UNIQUE-VERSION exit=1 expected=1`            |
| Input order                                 | U(whole-chain admission)               | 1    | `MUTATION ORDER-GUARD exit=1 expected=1`               |
| Structural result rejection                 | U(structural comparison refuses)       | 1    | `MUTATION STRUCTURAL-GUARD exit=1 expected=1`          |
| Scalar mismatch rejection                   | PG                                     | 1    | `MUTATION SCALAR-DRIFT-GUARD exit=1 expected=1`        |
| Starter tenant predicate                    | PG                                     | 1    | `MUTATION STARTER-TENANT-GUARD exit=1 expected=1`      |
| Organization tenant predicate               | PG                                     | 1    | `MUTATION ORGANIZATION-TENANT-GUARD exit=1 expected=1` |
| Preserve already-known scope on retry       | PG                                     | 1    | `MUTATION KNOWN-SCOPE-GUARD exit=1 expected=1`         |

The filename mutant was first caught by diagnostic mismatch, then the hostile
fixture was sorted to independently isolate the filename guard and rerun; this
is one distinct mutation, not two. The last three mutants changed the adapter's
in-memory SQL read only, never an existing migration file. Starter/organization
mutants each failed five database cases; the known-scope mutant failed the
actual contended recovery case. The scalar mutant failed the real planted-table
case. The restored selftest and actual run above cover all guard restorations
together.

## Other checks executed in this session

| Command                                                                                                                                                                                 | Exit | Evidence line                                                                                                           |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---- | ----------------------------------------------------------------------------------------------------------------------- |
| `node --test --test-concurrency=1 --test-reporter=tap scripts/check-migration-replay.test.mjs scripts/prisma-schema-drift-attrs.test.mjs scripts/migration-replay-known-lists.test.mjs` | 0    | `# pass 82`; wrapper `REPLAY-PRESERVATION exit=0`                                                                       |
| `node scripts/check-migration-order.mjs --base 744c0648c6`                                                                                                                              | 0    | `check-migration-order: PASS (708 migrations at HEAD, 0 added vs merge base, base newest 20261204090000)`               |
| `node scripts/check-migration-rls.mjs --selftest && node scripts/check-migration-rls.mjs`                                                                                               | 0    | `PASS: migration RLS lint — 1458 public tables in 708 migrations, 122 control-plane exemptions, 0 baselined violations` |
| `node scripts/check-spec-traceability.mjs`                                                                                                                                              | 0    | `SPEC-TRACEABILITY exit=0`                                                                                              |
| `node scripts/check-tenancy-invariants.mjs`                                                                                                                                             | 0    | `TENANCY-INVARIANTS exit=0` (existing ratcheted findings are not a zero-findings claim)                                 |
| `node scripts/check-openapi-breaking.mjs`                                                                                                                                               | 0    | `OPENAPI-BREAKING exit=0`                                                                                               |
| `node scripts/check-openapi-freshness.mjs`                                                                                                                                              | 0    | `PASS: backend/openapi.json exactly matches a fresh deterministic export`                                               |
| `node scripts/check-openapi-response-schemas.mjs`                                                                                                                                       | 0    | `OPENAPI-RESPONSE-SCHEMAS exit=0` (existing sealed schema-omission baseline unchanged)                                  |

The first freshness invocation timed out at 300 seconds (exit 124). A separate
background invocation with a 1200-second tool budget completed with exit 0; its
raw log is
`/Users/milto/.hermes/cache/scratch/p100-pg-migrations-openapi-freshness.log`.

Prettier was run with `--write` before lint, then `--check` passed. ESLint's
installed `@eslint/js` recommended configuration with Node globals linted the
five new JavaScript files:
`PASS: ESLint recommended (5 migration-proof JavaScript files; 0 errors, 0 warnings)`.
No repository-root script ESLint configuration exists; the backend typechecked
TypeScript config was not weakened or applied to these non-backend files.
`bash -n`, `node --check` for every new JavaScript file, Prettier and
`git diff --check` completed with `PG-MIGRATIONS SYNTAX-FORMAT-DIFF exit=0`. No
backend/portal/native production source changed; no backend whole-suite,
production build, coverage or canonical receipt is claimed.

## Integration and explicit non-proofs

The integrator must wire `--postgres --selftest` followed by `--postgres` into
the shared gate flow; `scripts/ci-local-gates.sh` is deliberately not edited
here. This tier complements, not replaces, the original full Supabase structural
gate. No existing migration, canonical schema, allowlist, generated client,
operation catalogue, OpenAPI artifact or preflight/register/lifecycle status was
edited.

This establishes empty replay, representative populated migration classes,
public Prisma parity, independent-session contended recovery, rollback refusal,
retry and forward upgrade for the bound local corpus. It does not establish
every historical migration's populated-data matrix, provider
Auth/Storage/Realtime behavior, non-bypass role/RLS coverage, all client
journeys, full G4.7/G6.3 closure, production topology restore, release
readiness, staging acceptance or live status. Those remain with the appropriate
workers, canonical integration battery and competent owner; this record grants
none of their approvals.
