VERDICT: FIX — the witness-grant gate, retention seal, lot-expiry refusal, restore check and stock report are grant-based, tenant+school scoped and nothing is admitted, but the expired-lot quarantine is unreachable while ON_HAND→quarantine transfers of expired lots are now refused, the seal's truncated-history fail-closed branch is untested, and STOCK.LOT.EXPIRED is undocumented.

BRANCH feature/b80-cloud8-draft-890-896-897-898-20261218 @ af6d269b7; BASE 3cb2ce2e9d is an ancestor (`git merge-base --is-ancestor` exit 0); 13 commits, 107 files, +33203/-141 (39 non-spec files read hunk by hunk; spec files sampled and grepped).

## Findings
1. backend/src/assets/asset-stock-ledger.service.ts:37 + asset-stock-quarantine.helper.ts — should-fix. `quarantineExpiredLot` has no controller route (`grep -rn quarantineExpiredLot src | grep -v spec` → only the service line; no openapi path, AssetStockExpiredLotQuarantineDto absent from openapi.json). Meanwhile asset-stock-expiry.helper.ts (f36c8b7ca) refuses every non-DISPOSAL ON_HAND withdrawal from an expired lot, including TRANSFER_OUT (asset-stock-expiry.helper.spec.ts:82 asserts this). Net effect over BASE: an expired ON_HAND lot can no longer be moved to QUARANTINED through any HTTP path, only disposed; the helper docstring ("so expired stock can still be written off or quarantined") is false at the HTTP layer. Either add the route (new catalogued, withheld operation) or exempt a TRANSFER_OUT whose paired destination is QUARANTINED.
2. backend/src/disciplinary/conduct/conduct-retention-seal.helper.ts:68 — should-fix. The fail-closed rule for a truncated run history (`return !complete && decided.size < COPIES.length`) has no test: mutating it to `return false` leaves all 691 conduct tests green (M3b below). This is the branch that stops a 100-run page from hiding an older seal.
3. backend/src/assets/asset-stock-ledger.controller.ts:58-62, asset-stock-reservation and legacy stores routes — should-fix. The new 422 STOCK.LOT.EXPIRED is thrown on three routes but documented on none (`grep -c STOCK.LOT.EXPIRED backend/openapi.json` → 0). Clients cannot tell it from the documented 422s.
4. backend/src/assets/journeys/asj-reports.controller.ts:112-125 — note. #897 turns the stock report from a 422 dependency denial into a live ledger read. It stays WITHHELD: asj-admission.guard.ts ASSET_JOURNEY_ADMITTED_OPERATIONS is an empty set; every read uses scopeWhere = {tenant_id, organization_id}; capability `asset.report.view`. Release catalogue, operation-catalogue.json and profile files are untouched by the range (`git diff --name-only BASE..BRANCH | grep -i 'catalogue|profile|release'` → empty). CTO decision, not a defect.
5. backend/src/disciplinary/disciplinary-witness-disclosure.helper.ts — note (positive). Witness fields are withheld unless the caller holds a current `witness` purpose grant (conduct_purpose_grants, tenant-scoped) for the learner's school leaf; no role label decides; unresolvable leaf withholds. Sweep: `grep -rln "behavior_incidents\|disciplinary_hearings" backend/src | grep -v spec | grep -v src/disciplinary/` → only a capability file, so no other module returns these rows. Stats reads now `omit: { witnesses: true }`. Pre-existing: route entry is still DISCIPLINE_READ_ROLES (role-based) on BASE; not worsened.
6. conduct-retention-seal.helper.ts:86 — note. Seal read predicates tenant_id + organization_id, bounded take 100; malformed outcomes fail closed (sealed).
7. asset-stock-quarantine.helper.ts — note. Both legs, projection refresh and audit are inside one prisma.$transaction under lockStockItem; replay by intent_id + digest; unique-race replays winner. Atomicity holds by construction; the jest fake cannot prove rollback (needs a real DB).
8. asset-disposal-restore-check.helper.ts — note. Read-only, tenant+school predicates, keyset paging, 10 000-row and 100-mismatch ceilings reported via `complete`.
9. Specs — note. 118 added `as unknown as` casts, all in spec fakes (0 in product code; BASE specs already hold 3290); no skip/only/todo, ts-ignore, eslint-disable or `|| true` added. 4 deleted `expect(` lines are the old denyStockReport 422 assertions, replaced by asj-reports-stock.spec.ts / asj-fr-010.spec.ts for the new behaviour. New graph-* specs import real services (8–24 relative imports each, ≤1 jest.mock) and fill spec paths features/anchors/BPA-LIBRARY.json, BPA-BOARDING.json, BPB-CONDUCT-DUE-PROCESS.json already named at BASE.

## Commands (last lines)
- jest, 67 changed specs + 54 specs naming a changed file (121 suites): `Tests: 1911 passed, 1911 total` exit 0
- vitest BoardingDashboard.test.tsx: `Tests 3 passed (3)` exit 0
- eslint --max-warnings=0, 33 changed backend product files: exit 0; 4 portal files: exit 0
- check-openapi-breaking.mjs --selftest: `PASS: openapi-breaking selftest (110 cases)`; plain: `PASS: openapi backward compatible (1407 released paths, 1740 operations, 872 reviewed exception(s))`
- check-openapi-response-schemas.mjs: `PASS: 3203 operations / 3155 success responses; 1360 schema omissions (exact baseline sealed)`
- shared-ts-projection.mjs --check: `PASS: packages/shared/src/api/generated/operations.ts matches backend/openapi.json`
- check-spec-traceability.mjs: `PASS`; bash -n scripts/ci-local-gates.sh: exit 0
- God-file caps: largest touched service disciplinary-hearings.service.ts 200 lines (cap 200), controller asj-reports.controller.ts 138 (cap 150), BoardingDashboard.tsx 166 (cap 300)
- Backend typecheck (coordinator re-run, serial, alone on the host, `NODE_OPTIONS=--max-old-space-size=11000 ./node_modules/.bin/tsc --noEmit -p tsconfig.json`): branch `exit=0`, BASE `exit=0`, 0 `error TS`. At the RULES heap of 6656 MB it is OOM-killed on BASE too.

## Mutation proofs (mine; restored by cp from a saved copy; git status clean after)
- M1 witness gate returns rows unchanged: 6 failed/27 → restored 27 passed
- M2 sealed outcome ignored: 4 failed/8 → 8 passed
- M3/M3b truncated-history fail-closed → `return false`: 8/8 and 691/691 still PASS (SURVIVOR, finding 2)
- M4 named expired lot accepted: 3 failed/8 → 8 passed
- M6 quarantine replay check removed: 1 failed/6 → 6 passed
- M7 stats `omit: { witnesses }` removed: 1 failed/13 → 13 passed
- M8 stock report drops organization_id predicate: 1 failed/8 → 8 passed

## Floors, gates, clause collisions
- Range touches no scripts/, spec, gate, baseline or features/ file: no floor, ratchet or clause id to compare; no collisions possible.

## Not run here
- check-openapi-freshness.mjs (needs a 12 GB build, skipped under shared memory); Docker canonical verification; semgrep ratchet; full ci-local-gates.sh.

## LESSONS
- backend `npm ci --workspaces=false` fails at BASE: "Missing: chokidar@4.0.3 from lock file" | installed with root `pnpm install --frozen-lockfile` (exit 0, ran prisma generate) | RULES.md install line names npm ci | class check proposed: a gate running `npm ci --dry-run` in backend | not built (verifier makes no gate changes).
- tsc at 6656 MB OOMs (137/134) on BASE and branch when run alongside other jobs | not fixed | RULES.md typecheck heap vs check-openapi-freshness.mjs 12288 MB | proposed one shared heap constant | not built.
