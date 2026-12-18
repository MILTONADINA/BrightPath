VERDICT: ACCEPT — every finding from verdict tenancy-p5 is repaired: each of the 12 predicates that had survived mutation is now killed by its own test, the cross-scope intent reuse is pinned and mapped to the typed conflict, and the repair range adds no cast, skip or deleted assertion and does not grow any baseline.

Branch feature/b80-cloud7-repair-tenancy-p5-20261218 @ 092f07d60. BASE 3cb2ce2e9d is the merge-base with origin/dev and an ancestor of the branch.
Repair range c7e63f61f..092f07d60: 5 commits, 12 files.
The earlier verdict covered BASE..c7e63f61f: docs/evidence/verdicts/tenancy-p5.md on origin/feature/b80-cloud3-verdict-tenancy-p5-20261217.
Verifier: independent cloud worker, 2026-12-18. I changed no product, test, gate or spec file.

## Old findings → status
1. Surviving predicates (old finding 1): REPAIRED. Each site was mutated by itself and the module's specs were re-run (table below). Every mutant fails exactly 1 test.
2. audit-search-snapshot cross-scope reuse (old finding 2): REPAIRED.
   - audit-search-snapshot.service.ts:119 adds `.catch(rethrowIntentReused)`, defined at audit-snapshot-query.helper.ts:87.
   - P2002 is now mapped to intentReused(). This mapping is sound because @@unique(principal_id,intent_id) is the table's only unique besides the PK (schema.prisma, model audit_search_snapshots, line 22 of the model).
   - us-37-3-pagination-truth.spec.ts:171 pins the scoped findUnique `where`, the null result and the typed code IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST.
   - The in-memory fixture now enforces the global unique key (audit-search-fixture.helper.ts:122).
3. Note 4, the security-preferences empty-id guard: now pinned. security-preferences.service.spec.ts:41 asserts that profiles.findUnique is not called.
4. Notes 3, 5, 6 and 7 needed no change and none was made.

## New findings
1. note — audit-search-snapshot.service.ts:97: a cross-scope reuse still runs audit_logs.count before the create fails. This costs work but leaks nothing: the outcome is the same typed 409 and the count is never returned. Optional: check the global key first.
2. note — finance-helper-defenses-b.coverage-r124.spec.ts adds one `prisma as never`. That file already used the same idiom 27 times. It is not a forbidden cast (`as any` / `as unknown as`).

## Mutation proofs
Method: copy the file to a save directory, delete only the predicate (sed), run jest on the module, copy the saved file back, `cmp` (all identical). `git status --porcelain` was empty afterwards.
| site (tip line) | mutation | specs run | result |
|---|---|---|---|
| audit-search-snapshot.service.ts:84 | drop tenant_id in prior findUnique | src/audit/ | 1 failed, 544 passed, 545 total |
| audit-search-snapshot.service.ts:119 | drop .catch(rethrowIntentReused) | src/audit/ | 1 failed, 544 passed, 545 total |
| mpesa-canonical-settings.helper.ts:148 | drop CAS tenant_id | src/finance/{mpesa,payment-gateway,finance-helper-defenses} src/settings | 1 failed, 724 passed, 725 total |
| grade-upsert-one.helper.ts:78 | drop tenant_id | src/grades/ | 1 failed, 1926 passed, 1927 total |
| report-card-email.service.ts:144 | drop tenant_id (sent) | src/notifications/ | 1 failed, 443 passed, 444 total |
| report-card-email.service.ts:157 | drop tenant_id (failed) | src/notifications/ | 1 failed, 443 passed, 444 total |
| tvet-logbook.service.ts:153 | drop tenant_id | src/tvet/ | 1 failed, 1672 passed, 1673 total |
| university-research-reminders.service.ts:177 | drop tenant_id | src/university/ | 1 failed, 2421 passed, 2422 total |
| university-research-reminders.service.ts:178 | drop organization_id | src/university/ | 1 failed, 2421 passed, 2422 total |
| dunning-dispatch.helper.ts:92 | drop retry-reservation tenant_id | src/subscriptions/ | 1 failed, 250 passed, 251 total |
| dunning-dispatch.helper.ts:168 | drop success-path tenant_id ALONE | src/subscriptions/ | 1 failed, 250 passed, 251 total |
| dunning-dispatch.helper.ts:187 | drop failure-path tenant_id | src/subscriptions/ | 1 failed, 250 passed, 251 total |
| security-preferences.service.ts:66 | drop `if (!userId) return null` | security-preferences spec | 1 failed, 9 passed, 10 total |

## Hygiene (repair range)
- `git diff c7e63f61f..HEAD` added lines grep for `as any|as unknown as|ts-ignore|ts-expect|eslint-disable|.skip|.only|.todo|xit(|\|\| true` → no match (grep exit 1)
- Removed lines containing `expect`/`it(` → 0; no test or assertion was deleted.
- No file under scripts/, docs/architecture/, .semgrep-baseline or backend/openapi.json changed in the repair range. Over the whole BASE..tip range, scripts/tenancy-invariants-baseline.json is 0 added / 24 removed, so it shrank.
- No controller or DTO was changed in the repair, so OpenAPI is unaffected.

## Commands (worktree at 092f07d60)
- `CI=true pnpm install --frozen-lockfile --prefer-offline` → Done in 1m 36.6s. Backend `npm ci --workspaces=false` fails with EUSAGE (lock out of sync: chokidar@4.0.3). That failure predates this branch, which does not touch the lockfile.
- `npx jest` on the 9 changed or related specs → Test Suites: 9 passed, 9 total; Tests: 107 passed, 107 total
- `node scripts/check-tenancy-invariants.mjs` → exit 0; 505 findings; 183 current / 183 recorded identities; 9268 calls scanned
- `node scripts/check-spec-traceability.mjs` → PASS (exit 0)
- `bash -n scripts/ci-local-gates.sh` → exit 0
- `npx prettier --check` on the 9 changed backend files → All matched files use Prettier code style!
- `npx eslint` on the same files → exit 0
- tsc with --max-old-space-size=6656 → V8 heap OOM (exit 134), the same as in the earlier verdict. The run with 10240 → exit 0, no diagnostics

## Clause-id / gate collisions
The repair adds no clause id and no gate.

## Not checked
- Canonical Docker backend verification and the coverage gate: no Docker daemon in this environment.
- Full backend jest run: only the touched modules were run.
- Real-Postgres behaviour of the extended unique-where and of the P2002 mapping: unit/in-memory specs only.
- The original 16 defence-in-depth sites were not re-reviewed. I relied on the earlier verdict for them, and the repair range does not touch their product code.
