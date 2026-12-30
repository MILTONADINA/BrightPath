REPAIR list-paging: 1 blockers fixed, 1 should-fix fixed, 1 left (note 4: same-day lot order is digest order, advisory only, no spec names an order); decisions needed: none

- DELIVER: feature/b80-cloud7-repair-list-paging-20261218, fix commit e07483c94 (report commit on top). BASE 56bdbb3fe (= verdict tip).
- The generator COULD run here: I fetched the pinned Dart 3.14.0 SDK (sha256 90f7fd75... matched Google's published .sha256sum)
  into the session scratchpad; Java and OpenAPI Generator 7.20.0 were available. No generated file was hand-edited.

## What changed
1. Blocker 1: `bash packages/dart-sdk/tool/regenerate_contract_apis.sh --write` regenerated 18 legacy SDK files
   (security_api / asset_journeys_api: `page` -> `cursor`; 13 page DTOs + 2 meta DTOs gain `pagination`/`next_cursor`).
2. Should-fix 2: census `release-catalogue-list-paging.census.spec.ts` now (a) follows relative imports across all of backend/src,
   not only the controller's top-level module dir; (b) also flags `page * n`, a Prisma `skip:` other than 0/1 (or a 0/1 ternary),
   and `OFFSET $n`; (c) matches over comment-stripped code. 14 new recognition/closure tests. INV-VERIFY-202 text widened to match.
3. Note 3: new `asj-alerts.retired-page.http.spec.ts` (real controller + production BrightPathValidationPipe): `page=1|2`, `offset`,
   `skip` -> 400 and the service is never called; INV-VERIFY-203 Enforced-by cites it.

## Commands (last line, exit)
- `regenerate_contract_apis.sh --check` (after write) -> `PASS: legacy Dart SDK runtime surface has 192 APIs, 5213 models, and 5416 generated sources for 3203 OpenAPI operations` (exit 0)
- `scripts/mobile-dart-sdk.sh --check` -> `PASS: mobile Dart SDK matches backend/openapi.json (OpenAPI Generator 7.20.0 + build_runner)` (exit 0)
- `node --test packages/dart-sdk/tool/contract_surface.test.mjs packages/dart-sdk/tool/regenerate_contract_apis.test.mjs` -> `# pass 17` `# fail 0` (exit 0; floors 10 and 4 untouched)
- backend jest census + src/assets/journeys + src/security/security-lockouts* -> `Tests: 430 passed, 430 total` (58 suites, exit 0)
- backend tsc `NODE_OPTIONS=--max-old-space-size=10240 tsc --noEmit -p tsconfig.json` -> exit 0 (no output)
- eslint + prettier --check on the 2 changed backend specs -> exit 0
- `check-openapi-freshness.mjs` -> `PASS: backend/openapi.json exactly matches a fresh deterministic export`; `shared-ts-projection.mjs --check` -> `PASS: ... matches backend/openapi.json` (exit codes read through `| tail`, so not claimed)
- `node scripts/check-spec-traceability.mjs` -> `PASS` (exit 0); `bash -n scripts/ci-local-gates.sh` -> exit 0

## Mutation proofs (each restored by copying the saved file back; census 17/17 and HTTP 6/6 green after)
- M1: append `export const m4 = (offset: number) => ({ skip: offset });` to common/bound-list-cursor.helper.ts (outside both modules)
  -> census `1 failed, 16 passed`, flagged `OFFSET_SOURCE backend/src/common/bound-list-cursor.helper.ts` (missed before: wrong dir + form).
- M2: restore the old two-pattern OFFSET_SOURCE -> `5 failed, 12 passed` (skip: page*limit, skip: offset, skip: slice.skip, page*n, OFFSET $3).
- M3: restore the old module-dir closure root -> `1 failed, 16 passed` (closure test).
- M4: add an optional `page` to AssetJourneyAlertsQueryDto -> HTTP spec `3 failed, 3 passed`.
- Blocker 1: before `--write`, `git diff` after regeneration showed the stale `num? page = 1` and no `pagination` (verdict reproduced).

## Left / not run
- Note 4 (ordering): kept; key stays unique and bounded (verdict confirms). Listed only.
- Not run: Docker canonical backend battery + coverage floor, full ci-local-gates.sh, portal (no portal file changed).

## Sweep
- Widened census over all 16+ catalogued list reads: 0 violations. Uncatalogued offset readers (e.g. disciplinary-page.helper.ts:38,
  timetable-entries-pagination.helper.ts:42) are outside INV-VERIFY-202's catalogue scope; listed for the CTO, not changed.

## LESSONS
- anomaly: legacy SDK left stale by an OpenAPI change | instance fix: pinned regenerate --write | tool cause: no Dart on the cloud image,
  so workers skip gate [27] (ci-local-gates.sh:1413,1441 fail closed but are not run) | class check: the pinned SDK is fetchable from
  storage.googleapis.com with a published sha256; RULES.md should give that install line | proof: --check exit 0 after, diff before.
- anomaly: census missed offset forms | instance fix: widened patterns + closure | tool cause: census.spec.ts:30-33 and :84 (old)
  | class check: recognition table tests in the census itself | proof: M1-M3.
- anomaly: RULES.md tsc `--max-old-space-size=6656` OOMs (verdict lesson); I used 10240 -> exit 0 | tool cause: RULES.md install line
  (briefs branch, not mine to edit) | CTO to update.
- anomaly: my own `a && export PATH && nohup ... &` backgrounded the export, so a later node test saw no dart (exit 127) | rerun with
  PATH in the foreground shell -> 17/17 | no repo tool cause.
