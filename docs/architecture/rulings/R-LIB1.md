# R-LIB1 — library mutation proof wiring and the r23 migration case

Status: decided (CTO ruling R-LIB1, 2026-10-23 08:30). Owner clause:
`INV-VERIFY-013` in `docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md`.

## Question

Round-38 verification failed two checks: `INV-VERIFY-013` cites
`scripts/library-mutation-proof.mjs`, yet no gate, workflow or hook ran it; and
one case of `supabase/migrations/tests/r23_bpa_library.test.mjs` failed.

## Decision

1. `scripts/library-mutation-proof.mjs --no-write` is registered under gate
   `[62]` in `scripts/ci-local-gates.sh`, and the clause cites that gate (a gate
   without a clause is not allowed). The citation is never deleted to satisfy
   the check. The proof must fail when a mutant survives; gate `[62]` also runs
   the negative canary `scripts/check-library-mutation-gate.test.mjs`.
2. The failing r23 migration case is fixed in the migration or the test to
   match the clause, never skipped. The follow-up migration
   `supabase/migrations/20261027001000_library_legacy_hold_school_shape.sql`
   carries the `library_reservations_shape_check` change (earlier migrations
   stay immutable).

## Verification named by the ruling

- `node scripts/check-spec-traceability.mjs`
- `node --test supabase/migrations/tests/r23_bpa_library.test.mjs`
