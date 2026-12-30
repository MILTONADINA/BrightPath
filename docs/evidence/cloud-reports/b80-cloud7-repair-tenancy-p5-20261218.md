REPAIR tenancy-p5: 0 blockers fixed, 2 should-fix fixed, 0 left; decisions needed: none

DELIVER feature/b80-cloud7-repair-tenancy-p5-20261218, BASE c7e63f61f (tip of feature/b80-cloud8-ten-partition-5-20261218). Head SHA: see the branch tip (this file's commit).

## What changed
- F2 (should-fix) audit-search-snapshot.service.ts: create now `.catch(rethrowIntentReused)` (new helper in audit-snapshot-query.helper.ts), so a cross-scope intent reuse that hits the global @@unique(principal_id,intent_id) is the typed IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST 409, never a raw P2002. Service 199 lines (cap 200).
- F1 (should-fix) every surviving predicate now has a killing test:
  - audit fixture (audit-search-fixture.helper.ts) honours the tenant_id unique-where filter and the global unique key; new test in us-37-3-pagination-truth.spec.ts (cross-tenant reuse + exact findUnique where).
  - report-card-email.service.spec.ts: exact where on sent and failed log updates.
  - dunning-dispatch.helper.spec.ts: exact where list [outcome failed, retry reservation, outcome sent].
  - tvet-logbook.service.spec.ts, university-research-reminders.service.spec.ts (tenant + organization), grade-upsert-one.helper.spec.ts (proxy-recorded update where), finance-helper-defenses-b.coverage-r124.spec.ts (M-Pesa CAS where).
- Note 4: security-preferences.service.spec.ts asserts getPreferences('') never reaches profiles (the guard now lives in tenantOf).
- Notes 3, 5, 6, 7: accepted by the verdict; no change.
- Sweep: I also mutated the fixed sites the verdict did not list (communication-settings, guardians:134, secondary-university:169, library x2, ip-whitelist:73 and :103). Each is killed.

## Commands (last lines)
- `node scripts/check-tenancy-invariants.mjs` → exit 0; 505 findings; 183 current / 183 recorded identities; 9268 calls scanned
- `node scripts/check-tenancy-invariants.mjs --selftest` → selftest OK: 38 probe and ratchet cases hold
- `bash -n scripts/ci-local-gates.sh` → exit 0; `node scripts/check-spec-traceability.mjs` → PASS (exit 0)
- `npx jest src/audit/ src/finance/mpesa src/finance/finance-helper-defenses-b src/finance/payment-gateway src/settings src/grades/ src/notifications/ src/tvet/ src/university/ src/subscriptions/ src/security/` → exit 0; Test Suites: 834 passed; Tests: 8636 passed, 8636 total
- `npx eslint <changed files>` → exit 0; `prettier --check` clean
- `tsc --noEmit -p tsconfig.json` at 6656 MB → V8 heap OOM (exit 134); at 10240 MB → exit 0, no output
- No gate, floor, baseline, spec clause or ci-local-gates.sh line changed; no clause ids used.

## Mutation proofs (predicate removed → spec run → restored → spec run)
- audit findUnique tenant_id → 1 failed / 9 passed; P2002 mapping removed → 1 failed / 9 passed
- report-card :144 → 1 failed/24; :157 → 1 failed/24 (restored 24 passed)
- dunning :92 retry → 1 failed/4; :168 success outcome alone → 1 failed/4 (restored 4 passed)
- tvet :153 → 1 failed/22; university tenant → 1 failed/11; university organization → 1 failed/11
- grades :78 → 1 failed/9; mpesa :148 → 1 failed/16
- security tenantOf empty-id guard → 1 failed/8
- Sweep (module dirs): communication 1 failed/2332; library resourceId 1/816; library existing.id 1/816; ip-whitelist :73 1/586, :103 1/586; guardians:134 2/222; secondary-university:169 5/1051
- Every mutant was restored from a saved copy; `git status` clean before each commit.

## Not run in the cloud
- Canonical Docker backend verification and the coverage gate (no Docker daemon).
- Real-Postgres behaviour of the scoped findUnique / P2002 path (unit fixtures only).

## Decisions needed from the CTO
- None.

## LESSONS
- `npm ci` in backend fails (lock out of sync: chokidar@4.0.3, readdirp@4.1.2) | used the workspace `pnpm install --frozen-lockfile`, whose backend postinstall ran prisma generate | RULES.md backend install line vs backend/package-lock.json | none added (needs a reserved clause id); suggest a gate that runs `npm ci --dry-run` in backend | npm exit 1 → pnpm exit 0
- The failed `npm ci` left `npx prisma generate` free to fetch prisma@8.0.0-rc.45 | it wrote nothing (tree clean); the pnpm postinstall regenerated with the pinned prisma | the RULES install line chains with `&&` but my wrapper used `;` | my own tooling: chain with `&&` | n/a
- tsc OOMs at the RULES heap (6656) | ran at 10240 → exit 0 | RULES.md typecheck line; the project outgrew 6656 MB | none; suggest raising the documented heap | 6656 exit 134, 10240 exit 0
- The audit in-memory fixture ignored extra unique-where keys, which is why the snapshot predicate mutant survived | the fixture now applies them through `matches`, and create enforces the global unique key | audit-search-fixture.helper.ts findUnique (BASE) | the new us-37-3 test kills both the predicate and the P2002 mutants | proofs above
- Prettier drift in two edited files: edits made through scripts bypass the PostToolUse lint-on-edit hook | reformatted the edited files only | .claude/hooks lint-on-edit runs only on Edit/Write | ran eslint on every changed file before the final commit: exit 1 → fixed → exit 0 | eslint log
