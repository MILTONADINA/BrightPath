VERDICT: ACCEPT — 28a19035f repairs all three prior should-fix findings: the expired-lot quarantine now has a catalogued, release-withheld HTTP route that an HTTP test reaches (and fails when the route is removed), the truncated-history seal rule is tested (mutant now fails), and STOCK.LOT.EXPIRED is documented on all three throwing routes with a test.

Reviewed: origin/feature/b80-cloud7-repair-draft-890-stack-20261218 @ 88bf141ce; BASE 3cb2ce2e9 (merge-base with origin/dev). Prior verdict draft-890-stack.md (FIX, @af6d269b7). Repair range af6d269b7..88bf141ce: 2 commits, 40 files (+3113/-26); product code changes are 5 backend files plus generated openapi.json, operation-catalogue.json, shared operations.ts and Dart SDK.

## Prior findings
1. should-fix (quarantineExpiredLot unreachable): REPAIRED. asset-stock-ledger.controller.ts:71-92 adds `POST /assets/stores/lots/quarantine-expired` (SupabaseGuard+RolesGuard at class level, @ProjectResponseOnto result DTO); service resolves `asset.stock.movement.append` capability scope first (asset-stock-ledger.service.ts:37-47), then the already-reviewed atomic helper (tenant + locked item scope, intent replay). release-catalogue.entries.ts adds typed entry `asset.stock.lot.quarantine_expired` (TENANT_SCHOOL_RESOURCE, INTENT_ID, manifest-admission), not admitted by any profile (no profile/features file in BASE..head). The TRANSFER_OUT refusal is kept; the docstring now names the paired route (no longer false). asset-stock-quarantine.http.spec.ts: expired TRANSFER_OUT → 422 STOCK.LOT.EXPIRED, then quarantine → 201 with exact wire keys, balance moved; unexpired lot → 422 STOCK.LOT.NOT_EXPIRED; body with `quantity` → 400 with no rows written.
2. should-fix (seal truncated-history rule untested): REPAIRED. conduct-retention-seal.spec.ts adds a 100-run page that leaves `export` undecided with an older seal (must deny disclose and custody read, asserts take:100) and the converse (all copies decided → discloses).
3. should-fix (STOCK.LOT.EXPIRED undocumented): REPAIRED on appendMovement, reservations and legacy POST stores/transactions (new ApiStoreTransactionCreated helper); asset-stock-expiry.openapi.spec.ts asserts each.
4–9. Notes unchanged (stock report stays WITHHELD; witness gate positive; seal predicates; atomicity needs a real DB; restore-check bounds; spec-fake casts).

## New findings
1. backend/src/assets/asset-stock-quarantine.http.spec.ts — note. Has no out-of-scope (other school / other tenant item) case for the new route; scoping comes from the shared lockStockItem (asset-stock-item.helper.ts:48-54), which the quarantine helper calls first. Mutant MG (drop `${storeWriteScopeSql(scope)}` from that lock) fails 3 existing asset specs: `Tests: 3 failed, 1037 passed, 1040 total`. So the predicate is proven, but only through sibling routes.
2. Route entry is role-labelled (@Roles ADMIN, STORE_KEEPER) like every sibling route on the controller; authority comes from the capability resolution. Pre-existing pattern, note only.
3. Census counts raised to match the one new route (COMPILED_BINDINGS 3239→3240, TYPED_CATALOGUE_BINDINGS 150→151, CATALOGUED_TENANT_ROUTES 106→107, preflight G3.4 operations 157→158, tables 307→308 for stock_reservations, handlersWithResponseDto 847→848). Each is an exact count increase for the added binding, not a lowered floor. note.

## Commands (exit read directly; output to file, then tailed)
- `CI=true pnpm install --frozen-lockfile --prefer-offline`: rc=0 `Done in 45.9s`; `npx prisma generate`: rc=0.
- jest: new/changed specs + census specs + release-catalogue + src/assets/asset-stock* (53 suites): rc=0 `Tests: 583 passed, 583 total`.
- `node scripts/check-openapi-breaking.mjs`: rc=0 `PASS: openapi backward compatible (1407 released paths, 1740 operations, 872 reviewed exception(s))`.
- `node scripts/check-openapi-response-schemas.mjs`: rc=0 `PASS: 3204 operations / 3156 success responses; 1360 schema omissions (exact baseline sealed)`.
- `node scripts/shared-ts-projection.mjs --check`: rc=0 `PASS: packages/shared/src/api/generated/operations.ts matches backend/openapi.json`.
- `node scripts/check-spec-traceability.mjs`: rc=0 `PASS`.
- God-file caps: asset-stock-ledger.controller.ts 133 (≤150), assets-stores.controller.ts 150 (=150 cap), asset-stock-ledger.service.ts 130 (≤200).
- Added-line hygiene over BASE..head (eslint-disable, ts-ignore, .skip(, .only(, `|| true`, continue-on-error): 0 hits. Range touches no spec clause, gate, baseline or features file.

## Mutation proofs (mine; file saved with cp, exact single-occurrence replace, restored with cp, `cmp` equal; `git status --short` 0 lines after)
- MA route path renamed (`lots/quarantine-expired` → `-x`): http spec rc=1 `Tests: 2 failed, 2 total`.
- MB seal rule `return !complete && decided.size < COPIES.length` → `return false`: rc=1 `1 failed, 9 passed, 10 total` (was the prior survivor).
- MB2 same → `return !complete`: rc=1 `1 failed, 9 passed, 10 total` (the converse test pins the decided-copies half).
- MC STOCK.LOT.EXPIRED removed from appendMovement 422: rc=1 `1 failed, 3 passed, 4 total`.
- MD removed from legacy stores/transactions 422: rc=1 `1 failed, 3 passed, 4 total`.
- ME removed from reservations 422: rc=1 `1 failed, 3 passed, 4 total`.

## Clause-id / gate collisions
None possible: the range adds no clause id and no gate.

## Not run here
- Backend full tsc (prior run needed ~11 GB heap; skipped under the time box); check-openapi-freshness.mjs (12 GB build); Docker canonical verification; semgrep ratchet; full ci-local-gates.sh; Dart SDK analyze (no Dart toolchain). Nothing reaching hosted Supabase/Vercel; no .env read.
