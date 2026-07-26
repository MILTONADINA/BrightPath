# These files are generated stubs, not a test suite

All 262 `*_test.dart` files in this directory are openapi-generator scaffolding.
Every one has the shape:

```dart
test('test academicControllerCreateCourse', () async {
  // TODO
});
```

Measured 2026-07-26: **262 files, 262 containing `// TODO`, and 0 containing a
single `expect()`**. They assert nothing.

## Why they are not wired into CI

An audit pass flagged "the entire dart-sdk test suite is run by nothing" and
proposed adding a `dart test` job. That would have made things worse, not
better: running 262 assertion-free tests produces a green check that reads as
SDK coverage while verifying nothing at all. The repository has already been
bitten by this exact shape more than once — an unrun Deno suite hiding five red
tests, a `typecheck` script that checks zero files, a DAST workflow that skipped
every step, and ~2,400 assertion-free `try {…} catch (_) {}` blocks inflating the
backend coverage gate (see `scripts/assertion-free-spec-ratchet.sh`).

A green tick that means nothing is worse than a missing one, because it stops
anyone from looking.

## What would make wiring them up correct

Fill in real assertions, then add a job. Until at least one file contains an
`expect()`, there is nothing here for CI to verify. The contract these files
were generated from is already enforced elsewhere:

- `openapi-freshness` (`.github/workflows/code-quality-gates.yml`) fails any PR
  that changes controllers or DTOs without regenerating `backend/openapi.json`,
  which is what this SDK is generated from.
- The backend's own suite (17,000+ tests) covers the behaviour behind those
  endpoints.

So the SDK contract is not unguarded — it is guarded at the source of truth
rather than by these stubs.
