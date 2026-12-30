# W2-01a R6 — cleanup custody fence

## Authority and outcome

The job's CTO ruling requires the persisted create receipt, a durable exclusive
cleanup claim before the first destructive provider call, attachment exclusion
against the same attempt row, and a claim recheck before every ban/delete.
Missing/unsupported cleanup schema versions remain unresolved for an operator.
The governing clause is INV-TENANCY-001. This is a bounded repository correction,
not canonical backend closure, code convergence, release approval or live proof.

## Correction

- `provisioning-attempt-cleanup.helper.ts` rejects missing/unsupported versions
  rather than bypassing verification.
- `provisioning-custody-fence.helper.ts` acquires a random, non-expiring claim
  with a tenant/attempt/metadata-bound compare-and-set. It cannot reuse or steal
  an existing claim, including after a lost persistence acknowledgement.
- The worker checks the claim immediately before ban, each domain phase and Auth
  deletion. Foreground compensation acquires/checks the same claim after
  `cleanup_pending` persistence and before rollback; refusal remains pending.
- The staff attachment transaction competes against its tenant's attempt rows.
  Database triggers independently protect every `profiles`/public `users`
  INSERT/UPDATE, including cross-tenant writers, by comparing against the same
  identity-global attempt rows. An identity advisory transaction lock closes the
  empty-row insertion window. Lock-order deadlock losers abort; errors never
  authorize a provider effect.
- The additive migration stores claim/attachment custody separately from JSON
  metadata, so ordinary saga transitions cannot erase the fence. Claims cannot
  be cleared, stolen, retargeted, deleted or truncated. Resolved claims remain
  tombstones. Existing occupied identities cannot acquire cleanup claims.

## Retained diagnostic evidence

Commands below ran in the assigned clone. Jest commands ran from `backend/`
with `--runTestsByPath` and `--maxWorkers=3`.

Initial persistent regressions, before production edits:

    npx jest --runTestsByPath src/staff/staff-identity-custody.r6.spec.ts --maxWorkers=3
    Tests:       5 failed, 5 total
    R6_REGRESSIONS_BEFORE_FIX rc=1

Preservation run including R5, R6, staff creation, saga, workers and guardians:

    Tests:       100 passed, 100 total
    R6_PRESERVATION rc=0

Expanded preservation, additionally exercising quota sinks, employment audits,
hire-without-grants and seat reservations:

    Tests:       149 passed, 149 total
    R6_FINAL_FOCUSED_TESTS rc=0

Restored R6 run after application mutations:

    Tests:       11 passed, 11 total
    R6_RESTORED_REGRESSIONS rc=0

Migration proof (root):

    node --test --test-concurrency=1 supabase/migrations/tests/provisioning_identity_custody_fence.test.mjs
    ℹ pass 8
    R6_RESTORED_MIGRATION_TESTS rc=0

Expected failing mutation runs (each production edit restored):

- Remove version admission from both application guards; test selector
  `R6 legacy empty`: `R6_MUTATION_SCHEMA_GUARD rc=1 expected=1`.
- Remove staff attachment fencing; selector `R6 delayed ban|R6 preban:`:
  `R6_MUTATION_ATTACHMENT_FENCE rc=1 expected=1`.
- Remove the immediate preban recheck; selector `R6 lost preban claim`:
  `R6_MUTATION_PREBAN_RECHECK rc=1 expected=1`.
- Remove the immediate predelete recheck; selector `R6 lost final claim`:
  `R6_MUTATION_DELETE_RECHECK rc=1 expected=1`.
- Remove foreground claim acquisition/check; selector `R6 foreground:`:
  `R6_MUTATION_FOREGROUND_FENCE rc=1 expected=1`.
- Bypass the database attachment trigger; node-test selector `cleanup-first`:
  `R6_MUTATION_DATABASE_ATTACHMENT_FENCE rc=1 expected=1`.
- Remove the post-ban domain-phase recheck; selector `R6 lost delayed claim`:
  `R6_MUTATION_DOMAIN_RECHECK rc=1 expected=1`.

Additional checks (zero exit codes observed in this session):

    R6_FORMAT_AND_ESLINT_FINAL rc=0
    R6_BACKEND_TYPECHECK_COMPLETE rc=0 log=/Users/milto/.hermes/cache/scratch/w2-01a-r6-tsc-complete.log
    R6_SPEC_TRACEABILITY_FINAL rc=0
    R6_TENANCY_SCOPED_FINAL rc=0
    R6_TENANCY_SELFTEST rc=0
    R6_check-openapi-breaking rc=0
    R6_check-openapi-response-schemas rc=0
    R6_OPENAPI_FRESHNESS rc=0 log=/Users/milto/.hermes/cache/scratch/w2-01a-r6-openapi-freshness.log

The freshness log contains:

    PASS: backend/openapi.json exactly matches a fresh deterministic export

## Existing test adjustments

Fixture-only additions supply audit delegates, supported metadata, held-claim
receipts and collision-safe INSERT delegates required by the custody guards.
No insecure-outcome assertion was retained
or substituted, and no assertion was deleted. Two observation helpers now ignore
claim-only updates rather than dereferencing absent metadata:

- `common/provisioning-saga.helper.spec.ts`: collect metadata-bearing stage
  transitions, preserving the exact expected stage sequence; compare rollback
  order against the final update rather than the old fixed call index.
- `staff/staff-core.service.spec.ts`: locate `cleanup_pending` using optional
  metadata access, retaining the exact original stage-CAS assertion.

The tenancy triage change only relocates the cleanup worker's existing citation
and repins its digest. Its identities, classes and count are unchanged; no debt
allowance or floor is raised. The pinned W2 attack-test citation is preserved.

## Operational and evidence boundary

No shared Supabase stack, live provider, migration-apply command, deploy or push
is part of this proof. Provider/application races use stateful doubles. Migration
predicates, triggers and retention execute in PGlite, including complete-chain
replay, not a live Supabase or independent PostgreSQL-session concurrency run.

Quiesce unfenced old workers/foreground requests before rollout; ship the
additive migration before code requiring its columns/triggers. A crash,
ambiguous provider acknowledgement or failed effect after claim acquisition
retains the claim and unresolved attempt; automatic retry cannot steal it.
Operators must establish the original execution/provider outcome under a
separately authorized recovery procedure. There is deliberately no TTL or public
claim-release interface. Removing these fences is not a safe rollback while a
provider request may remain in flight.
