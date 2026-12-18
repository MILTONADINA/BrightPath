REPAIR tenancy-p4: 0 blockers fixed, 1 should-fix fixed, 0 left; decisions needed: none (2 pre-existing notes listed for the CTO)

DELIVER feature/b80-cloud7-repair-tenancy-p4-20261218; BASE 487507caa (tip of feature/b80-cloud8-ten-partition-4-20261218).
Head SHA: the commit that adds this file (fix commit 44b2b4f7e).

WHAT CHANGED
- Finding 1 (should-fix): backend/src/alumni/alumni.service.spec.ts adds exact-`where` assertions on alumni_events.update:
  school-scoped scope -> `{ id, tenant_id, AND: [{ users: { is: { staff: { is: { organization_id: { in: ['org-1'] }, deleted_at: null }}}}}] }`;
  tenant-wide scope -> `{ id, tenant_id, AND: [{}] }`. Source unchanged for update.
- Same class, other instance (write repeats only part of the pre-read scope): deleteEvent's alumni_events.deleteMany carried
  id + tenant_id but not the organizer school filter that findEventById applies. It now carries `AND: [eventOrganizerScopeWhere(scope)]`
  (can only narrow; pre-read already applies it, so behaviour-preserving), with an exact-where test for a school scope.
- Sweep of alumni writes: the remaining bare `where: {id}` writes (alumni-employment.helper.ts:42, alumni-event-registration-scope.helper.ts:86,
  alumni-event-version.helper.ts:405) are recorded TENANCY-001 baseline debt owned by other partitions; not touched here.
- Notes 2-7: no repair needed (verdict confirms sound). Baseline, checker, gates and spec unchanged; no clause ids added.

COMMANDS (exit, last line)
- `cd backend && npx jest src/alumni/alumni.service.spec.ts src/alumni/alumni-events.service.spec.ts` -> 0, "Tests: 100 passed, 100 total"
- `npx jest <18 changed specs + 17 importers of the 16 changed sources, 35 suites>` -> 0, "Tests: 645 passed, 645 total"
- `NODE_OPTIONS=--max-old-space-size=11000 ./node_modules/.bin/tsc --noEmit -p tsconfig.json` -> 0 (no output)
- `NODE_OPTIONS=--max-old-space-size=6656 ...tsc` -> 134 (JavaScript heap out of memory; see LESSONS)
- `npx eslint` + `npx prettier --check` on the 2 changed files -> 0, "All matched files use Prettier code style!"
- `node scripts/check-tenancy-invariants.mjs` -> 0, "... 188 current / 188 recorded identities; ... 9269 tenant-scoped calls scanned"
- `node scripts/check-tenancy-invariants.mjs --selftest` -> 0, "selftest OK: 38 probe and ratchet cases hold"
- `bash -n scripts/ci-local-gates.sh` -> 0; `node scripts/check-spec-traceability.mjs` -> 0, "PASS"
- OpenAPI: no controller/DTO changed. No floors touched.

MUTATION PROOFS (cp saved -> mutate -> jest -> cp back, cmp identical)
- Delete `AND: [eventOrganizerScopeWhere(scope)]` from update -> exit 1, "Tests: 2 failed, 98 passed, 100 total" (verdict's mutation now killed).
- Delete the same line from deleteMany -> exit 1, "Tests: 1 failed, 99 passed, 100 total".
- Restored -> exit 0, "Tests: 100 passed, 100 total".

NOT RUN IN CLOUD
- Canonical Docker backend verification (no Docker daemon); full ci-local-gates.sh; full backend jest/coverage.
- `npm ci` in backend not attempted (verdict: lockfile missing readdirp@4.1.2); pnpm-installed node_modules used.

FOR THE CTO (pre-existing, not changed here)
- finance-org-mgmt.service.ts:105 cross-tenant org-group read is gated by a @Roles(PLATFORM_ADMIN) label, not a capability (verdict note 6).
- RULES.md backend typecheck heap 6656 MB OOMs on this tree; 11000 MB passes. RULES text needs updating (on the briefs branch, not mine to push).

LESSONS
- untested narrowing predicate | exact-where tests for scoped + tenant-wide update | worker mutated the whole hunk, so the tenant_id assertion
  masked the AND (tenancy-p4 report "alumni 1/79") | per-predicate mutation, one line at a time, for every added where key | 2 failed / 1 failed above
- tsc OOM at RULES heap | used 11000 MB | RULES.md "Backend typecheck" line (briefs branch) | none added: needs a RULES edit by the coordinator | 134 vs 0 above
