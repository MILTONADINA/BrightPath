# B38: skip-ratchet and wire-contract ratchet follow the maintenance policy

Problem: `node scripts/check-ratchet-maintenance-policy.mjs` failed with
"unregistered maintenance or proposal path" for `scripts/check-skip-ratchet.mjs`
and `scripts/check-wire-contract-roundtrip.mjs`. Both updated their baselines
with private code.

Change (commit c34927f4e7)
- `check-skip-ratchet.mjs --update` now calls `updateShrinkOnlyRatchet`; the debt
  is identities (`skips:<file>`, `unmarked:<file>`, `surface-skips:<s>`,
  `surface-unmarked:<s>`) compared with `compareIdentityDebt`. The private
  `raised` refusal is no longer on the update path (`lower()` stays as the
  serializer). The `--init` writer was removed: it was a direct baseline writer
  the policy rejects, and it already refused when the baseline existed.
- `check-wire-contract-roundtrip.mjs` mode `--update-baseline` is renamed
  `--update` (the policy's FLAG_MODES spelling); it had no other caller. It calls
  `updateShrinkOnlyRatchet` with `compareWireContract` (shared
  `compareIdentityDebt` for unmapped and known mismatches, plus a floor-fell
  check). A missing baseline is no longer created by `--update`.
- Both registered in REGISTRY: `strategy: 'shared'`, helper
  `updateShrinkOnlyRatchet`, modes `['--update']`, `proof:` their own test files
  (already wired in `scripts/ci-local-gates.sh` by `node_test_floor`, unchanged).
- Tests added: `--update` lowers; refuses growth, a new per-file entry, a
  re-added unmapped field, a known mismatch, a fallen floor; refuses a missing or
  malformed baseline; a hand-edited larger baseline fails the check.
- No baseline value changed (`--update` on the real tree reports "unchanged").
- `MIN_REGISTERED_RATCHETS` (23) is a floor, not a pinned count, and the policy
  has no test file pinning the count; left as is.
- `scripts/ci-local-gates.sh` untouched. No wire-shape change.

Verification (this session)
- node scripts/check-ratchet-maintenance-policy.mjs | tail -2
  PASS: 29 maintenance/proposal paths are registered and shrink-only
- node --test (policy glob, both test files, shrink-only-ratchet*.test.mjs): pass 63, fail 0
- node scripts/check-skip-ratchet.mjs | tail -1: PASS
- node scripts/check-wire-contract-roundtrip.mjs | tail -1:
  PASS: wire-contract inventory 480 fields (198 Decimal, 282 Date), 28 mapped, 452 unmapped (baseline 452), 22 known mismatches
- bash -n scripts/ci-local-gates.sh: ok
- node scripts/check-spec-traceability.mjs | tail -1: PASS
- Mutation: wire comparator returning no regressions -> 4 failing wire tests; restored -> 21 pass, 0 fail.

Note: under host load (~75) the policy check's python analyzer times out and the
check fails closed listing .py files; the run above passed once the load allowed.
