VERDICT: FIX — the backend change is sound and well tested, but the branch changes the OpenAPI contract and leaves the generated legacy Dart SDK stale, so gate [27] would fail.

Branch under review: feature/b80-cloud3-list-paging-20261217 @ 56bdbb3fe (1 commit over BASE eb5efa4b2b; BASE is an ancestor; 45 files, +1211/-93).
Verifier: independent cloud verifier, 2026-12-18. No product, test, gate or spec file was changed.

## Findings
1. packages/dart-sdk/lib/src/api/security_api.dart:1996-2039 and asset_journeys_api.dart:492-540 — BLOCKER.
   backend/openapi.json now replaces the `page` query of GET /security/lockouts and GET /assets/stores/alerts with `cursor`,
   and adds required `pagination` and `next_cursor` fields to 13 response DTOs. The committed legacy Dart SDK still sends
   `page` (num, default 1), and security_lockouts_page_dto.dart / asset_journey_alerts_page_dto.dart have no `pagination`
   field (`grep -l pagination` on both: no match). `regenerate_contract_apis.sh --check` (ci-local-gates.sh:1441, gate [27]) runs
   the generator over the whole openapi.json, so it must fail. `git diff --stat BASE..BRANCH -- packages apps` = empty.
   This also breaks RULES.md "server contract changes update every client in the same commit".
   Repair: `bash packages/dart-sdk/tool/regenerate_contract_apis.sh --write` (needs Dart 3.14.0), then `--check` and commit.
   No portal, selfhost or Flutter app code calls either endpoint (grep over apps/ packages/shared deploy/: only generated operations.ts).
2. backend/src/release-catalogue/release-catalogue-list-paging.census.spec.ts:30-33 — should-fix (census gap).
   OFFSET_SOURCE matches only `(…page…- 1) *` and SQL `OFFSET ${`. It misses `skip: page * limit`, `skip: offset`, and offset
   arithmetic in a helper outside the controller's top-level module directory (moduleSources:84-101). Mutation M4 below shows
   that the covered form is caught. INV-VERIFY-202 states the general shape, so widen the pattern or narrow the clause text.
3. backend/src/assets/journeys/asj-alerts.keyset.spec.ts — note. The clause's "retired page refused" is proved over HTTP only for
   lockouts (SEC-092.http.spec). For alerts it relies on the global forbidNonWhitelisted pipe (app-setup.spec.ts:96).
   That is sound, but the alerts endpoint has no HTTP `?page=2` → 400 test.
4. backend/src/assets/journeys/asj-alerts-page.helper.ts:68-75 — note. Ordering of same-day lots of one item changes from
   `lot ASC NULLS FIRST` (service.ts:175) to the order of the unit+lot digest. The key is unique (expiry,item,digest of [unit,lot]):
   63 chars ≤ 64 cursor key limit. The whole set is recomputed per page and bounded by ALERT_SCAN_CAP=2000 (unchanged).
5. Security review — no defect found. Lockouts: each page re-applies the `details.tenant_id = tenant` predicate. The cursor is
   MAC-bound to endpoint and tenant. The table is append-only (trigger in 20261110124414_08_cohort_profiles.sql), so the seek row
   persists. The order ends in unique `id`. Alerts: the tenant and organization predicates are bound in both raw queries, and the
   cursor is bound to tenant and school (the cross-school cursor is refused in the spec). Input is bounded: the cursor is at most
   220 characters and must match a pattern; limit is at most 100.
   No secrets or personal data reach the logs. Reads only: no idempotency surface.
6. Hygiene — clean. No baseline, floor or ratchet is touched. ci-local-gates.sh is unchanged. No suppressions were added (grep of
   added lines for eslint-disable, ts-ignore, as any, skip, only and `|| true`: none). The removed `page:1001→skip 99900` assertion
   is re-homed as `not.toHaveProperty('skip')`. Changed services and controllers are within caps (largest: 197 lines, service cap 200).

## Commands (last line)
- jest, 56 suites (all changed specs plus every spec naming a changed file): `Tests: 490 passed, 490 total` (exit 0)
- `NODE_OPTIONS=--max-old-space-size=10240 tsc --noEmit -p tsconfig.json`: exit 0 (no output)
- `node scripts/check-spec-traceability.mjs`: `PASS` (exit 0); `bash -n scripts/ci-local-gates.sh`: exit 0
- `node scripts/check-openapi-freshness.mjs`: `PASS: backend/openapi.json exactly matches a fresh deterministic export`
- `node scripts/check-openapi-breaking.mjs`: `PASS: openapi backward compatible (1407 released paths, 1740 operations, 872 reviewed exception(s))`
- `node scripts/check-openapi-response-schemas.mjs`: `PASS: 3203 operations / 3154 success responses; 1360 schema omissions (exact baseline sealed)`
- `node scripts/shared-ts-projection.mjs --check`: `PASS: packages/shared/src/api/generated/operations.ts matches backend/openapi.json`
- `node --test packages/dart-sdk/tool/contract_surface.test.mjs`: `# pass 13` `# fail 0`

## My mutation proofs (each restored by copying the saved file back; the 3 specs were re-run after restore: 7 passed, 7 total)
- M1: drop `{ id: 'desc' }` tiebreaker in security-lockouts.service.ts → lockouts.keyset.spec `1 failed, 1 passed`.
- M2: drop the tenant `details` predicate in security-lockouts.service.ts → lockouts.keyset.spec `2 failed, 2 total`.
- M3: drop the unit+lot digest from alertKey → alerts.keyset.spec `1 failed, 1 passed`.
- M4: append `(page - 1) * take` to asj-alerts.service.ts → census `OFFSET_SOURCE backend/src/assets/journeys/asj-alerts.service.ts`, 1 failed.
- M5: remove `pagination` from SecurityLockoutsPageDto.required in openapi.json → census `GET /api/v1/security/lockouts: NO_MODE`, 1 failed.
- Floors: the branch sets no floors. Census non-vacuity: at least 45 GET bindings and at least 16 list reads, asserted by the spec, which passes.

## Collisions
INV-VERIFY-202 and INV-VERIFY-203: no collision on feature/first-school-integration-20261215 (highest is INV-VERIFY-173) or on
any of the 70 other origin/feature/b80-* heads that were fetched and grepped. The branch adds no gate number.

## Not run in this environment
- Gate [27] Dart freshness (`regenerate_contract_apis.sh --check`, `mobile-dart-sdk.sh --check`): no dart or flutter on PATH.
  Finding 1 is from static evidence.
- Canonical backend verification (Docker) and the coverage floor: not run.
- Full `scripts/ci-local-gates.sh`: not run.

## Lessons
- `cd backend && npm ci --workspaces=false` fails at BASE as well: `Missing: chokidar@4.0.3 from lock file`, because backend/package-lock.json
  is out of sync. Root `pnpm install --frozen-lockfile` worked (exit 0). The RULES.md install line is the tool cause.
- tsc with `--max-old-space-size=6656` (RULES.md) aborted with an OOM (exit 134) on 15 GiB. With 10240 it passed.
