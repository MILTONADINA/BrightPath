REPAIR draft-890-stack: 0 blockers fixed, 3 should-fix fixed, 0 left; decisions needed: (a) admit or keep withholding the new asset.stock.lot.quarantine_expired route; (b) whether its authority stays on the transitional role-row grant source (OWNER-GRANT-001) or moves behind a journey admission guard

- BASE: feature/b80-cloud8-draft-890-896-897-898-20261218 @ af6d269b7 (matches the verdict).
- DELIVER: feature/b80-cloud7-repair-draft-890-stack-20261218; fix commit 28a19035f, this report on top of it.

## What changed
1. F1 (should-fix): added POST /api/v1/assets/stores/lots/quarantine-expired (AssetStockLedgerController.quarantineExpiredLot).
   It reuses the atomic quarantineExpiredLotAtomic with the movements route's guards and roles, and @ProjectResponseOnto
   a new AssetStockExpiredLotQuarantineResultDto. The typed catalogue entry asset.stock.lot.quarantine_expired
   (BP-BLUEPRINT-0764-001/AC-001, ZERO_OR_ONE, INTENT_ID) is not admitted; manifest-admission still decides.
   asset-stock-quarantine.http.spec.ts drives the real controller, BrightPathValidationPipe, ResponseInterceptor,
   service and helpers over a ledger fake. A TRANSFER_OUT of the expired lot gets 422 STOCK.LOT.EXPIRED. The paired route
   then returns 201 with the exact wire keys {in,out,quantity,replayed}, and the balance reads on_hand 5, quarantined 5.
   An unexpired lot gets 422 NOT_EXPIRED, and a caller quantity gets 400.
   Census pins moved to measured values: G5.5 compiled 3239->3240 and typed 150->151; G3.3 routes 106->107 with a new
   AssetCapabilityHandler decider; G3.3 first half 63->64, ending at finance.waiver.request; SoD and FR-007 list the id.
   G3.4 is 157/307 -> 158/308 via `preflight-g3-4-census.mjs --write`; the added table is the existing stock_reservations.
   No baseline, ceiling or floor was loosened. The FR-006 unprojected ceiling stays 3151 because the route is projected.
2. F2 (should-fix): conduct-retention-seal.spec.ts has 2 new cases: a full 100-run page leaving a copy undecided fails closed
   (the 101st, oldest run seals export), and a full page with all copies decided discloses.
3. F3 (should-fix): the 422 STOCK.LOT.EXPIRED is now documented on movements, reservations and legacy stores/transactions.
   The legacy route uses composite ApiStoreTransactionCreated (asset-stock-api-responses.helper.ts) because its controller
   is at the 150-line cap. asset-stock-expiry.openapi.spec.ts pins all three. Sweep: these 3 routes are the only callers
   of assertNotIssuingExpiredStock (via appendStockMovementAtomic, applyStockReservation, createStoreTransactionAtomic).
- Notes 4-9: no change needed; expiry helper docstring now names the quarantine route. Regenerated: openapi.json, operation-catalogue.json, shared operations.ts, the legacy Dart SDK (12 missing and 6 stale
  files, most from this stack's earlier commits) and wire-contract-inventory.json (stale at tip: a serializer line moved).

## Commands (last lines, exit 0 unless stated)
- jest src/release-catalogue src/common src/assets src/disciplinary: `Tests: 1 failed, 11463 passed, 11464 total`. The only
  failure is SEC-F18 linear-time (665 ms vs < 250). It also fails at the untouched tip af6d269b7 (854 ms) and on another branch: pre-existing timing.
- node scripts/check-openapi-freshness.mjs: `PASS: backend/openapi.json exactly matches a fresh deterministic export`
- tsc --noEmit (backend, 11000 MB): `tsc exit=0`
- check-openapi-breaking: `PASS: openapi backward compatible (1407 released paths, 1740 operations, 872 reviewed exception(s))`
- check-openapi-response-schemas: `PASS: 3204 operations / 3156 success responses; 1360 schema omissions (exact baseline sealed)`
- check-release-catalogue: `entries=158 failures=0 ... unmapped_new=0`; operation-catalogue --check: `count=3325`; shared-ts --check: `PASS`
- check-wire-contract-roundtrip: `PASS: ... 450 unmapped (baseline 450)`
- check-controller-dto-bindings / check-endpoint-dto-binding / check-dto-column-bounds / scan-query-contract-drift: PASS/OK
- preflight-g3-4-census.mjs --check: `PASS: G3.4 census pins operations=158 tables=308 files=2 mode=--check`
- node --test preflight_g3_4_identity_platform.test.mjs (PGlite): `# pass 206` `# fail 0`, incl. stock_reservations RLS
- mobile-dart-sdk.sh --check: `PASS: mobile Dart SDK matches backend/openapi.json`; regenerate_contract_apis.sh --selftest: 17/17
- regenerate_contract_apis.sh --check after --write: `PASS: legacy Dart SDK runtime surface has 192 APIs, 5225 models, and 5428 generated sources for 3204 OpenAPI operations`
- eslint --max-warnings=0 on the 17 changed backend TS files: exit 0; check-spec-traceability: `PASS`; bash -n ci-local-gates.sh: exit 0

## Mutation proofs (restored by cp, verified with cmp)
- Route decorator removed (BASE reachability): http spec 2 failed and catalogue spec 1 failed. Restored: pass.
- @ProjectResponseOnto removed: FR-006 ceiling (3152 > 3151) and catalogue spec fail.
- STOCK.LOT.EXPIRED removed from movements / reservations / legacy 422: 1 failed each (named route).
- Seal `return false`: "fails closed when a full page..." fails; `return !complete`: "discloses past a full page..." fails.

## Not run in the cloud
- Docker canonical verification, real-Postgres G3.4 runner, full ci-local-gates.sh, coverage, semgrep; rollback atomicity (note 7) needs a real DB.

## LESSONS
- Generated outputs stale at tip | anomaly: the legacy Dart SDK and wire-contract inventory were stale on the verified branch |
  fix: regenerated with the pinned tools | tool cause: the verdict skipped the gates (no Dart, freshness skipped under
  memory) | class check: the existing gates `regenerate_contract_apis.sh --check` and `check-wire-contract-roundtrip.mjs`
  catch it, proven failing before and passing after | proposal: cloud briefs should provide Dart 3.14.0
  (checksum-verified zip from dart-archive), or the verdict must list these checks as NOT RUN.
- SEC-F18 linear-time test fails on a 4-core cloud VM, also at the untouched tip | not fixed (no threshold change allowed) | tool
  cause: an absolute 250 ms wall-clock bound in SEC-F18.run-anchored-pattern.spec.ts | proposal: a ratio-based bound, CTO call.
