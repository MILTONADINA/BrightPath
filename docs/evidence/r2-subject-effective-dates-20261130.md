# R2 section 8 item 2: subject effective dates, rows 16 and 17 (BP-GLOBAL-AC-006), 2026-11-30

Owner decision (2026-11-30 19:47 CST): "Build subject effective dates". Base: dev 62479e1f99,
branch feat/r2-subject-effective-dates-20261130.

Status: built and tested here. Nothing in this file signs a cell. PRODUCT_REQUIREMENT_REGISTER
still reads PENDING for BP-GLOBAL-AC-006 on rows 16 and 17 (not edited). Two release gates are
red until backend/openapi.json is regenerated (see Blocked).

## What was wrong

1. Subject versions had no effective date. Level structures had `effective_from`/`effective_to`;
   subject versions had only `created_at`, so "the version in force on date D" could not be
   answered for a subject (features/feature-24-locale-policy.md:242, backend/prisma/schema.prisma
   model academic_subject_versions).
2. No production read answered "the version in force today" for either row. The level structure
   GET returned stored dates and no school-date decision; the subject list had no date at all.
3. Any "today" had to come from the school's calendar, not the server's. The only school-calendar
   helper that existed (`resolveTenantLocalDate`) was not used by either read.

## What changed

- Migration supabase/migrations/20261130200500_academic_subject_version_effective_dates.sql
  (new; no existing migration edited). Adds `effective_from` (NOT NULL after backfill) and
  `effective_to` to academic_subject_versions, backfills from created_at in the tenant timezone,
  and replaces the append-only guard function so the one transition an active version may take
  is closing to superseded/archived with an end date. RLS unchanged (already enabled).
- Prisma model: the two columns on academic_subject_versions.
- tenant-timezone.util.ts: `tenantCalendarDate(tz, at)` is the single school-calendar day
  function; `resolveTenantLocalDate` now delegates to it.
- Subject create and supersede take `effective_from` (YYYY-MM-DD, school calendar). Supersede
  closes the prior version at the new `effective_from` (strict: must be after the prior start).
  Archive takes an optional `effective_to`; absent, it is the school date of the request.
- Reads: GET /academic/level-structures/in-force (one version or null) and
  GET /academic/subject-versions/in-force (keyset, max 100). Both are tenant and school
  predicated, and the date is derived from `now` in the tenant timezone.
- Portal: subject create form takes the effective date and the table shows it and whether each
  version is in force today; both screens show the school-date line. The saved message still
  waits for the server answer.
- Release catalogue: two `NONE`-effect read entries, `academic.level_structure.in_force` and
  `academic.subject.in_force`, placed outside the rows 15-22 effect block.
- backend/operation-catalogue.json regenerated with scripts/generate-operation-catalogue.mjs
  (3310 -> 3312 operations; digest sha256:cd6b86b8... -> sha256:4e0b79daa...).

## Decisions taken (with basis)

- School timezone = `tenants.timezone` through `resolveTenantTimezone`. `organizations` has no
  timezone column (backend/src/maintenance/maintenance-asset-binding.helper.ts:51). The
  tenant-timezone.util.ts doc comment that says organizations.timezone is stale; not changed.
- Window semantics copy the level structure rule exactly: in force on D when
  effective_from <= D and (effective_to IS NULL or effective_to > D).
- The DB CHECK is `effective_to >= effective_from` (not strict) so the backfill can record a
  zero-length window for archived legacy rows. The application refuses an end on or before the
  start for every new archive, so new windows are strictly positive.
- Archived legacy rows (no recorded archive date in the row): effective_to = effective_from, i.e.
  in force on no date. Superseded legacy rows: effective_to = successor effective_from.
- Archive end default = the school date of the request (no client date needed for "archive now").
- The two new read handlers use @ProjectedResponse (the FR-006 ratchet requires it for a new
  route). The subject in-force route is in its own controller, listed first in the module, because
  the versioned subject controller already declares `:id`, and adding the route to it would take
  that controller past its 150-line cap (it is 145 lines).
- Read entries are excluded from the rows 15-22 effect census (`effect_class !== 'NONE'`) and
  proven by their own assertion. Their requirement_id is the row they serve.

## Evidence per cell

Row 16, BP-ACADEMIC-LEVEL-001, AC-006 (school-local date):

| Claim | Test (file:line) | Result line | Proves |
| --- | --- | --- | --- |
| UTC+3 school at 22:30 UTC is on the next school day; that day's version is in force | backend/src/locale-policy/locale-policy.AC-006.school-date.spec.ts:56 | `Tests:       7 passed, 7 total` (command: `npx jest --runInBand src/locale-policy/locale-policy.AC-006.school-date.spec.ts`) | on_date is 2027-01-02 and the query uses effective_from <= 2027-01-02 for the tenant TENANT |
| UTC-5 school at 03:00 UTC is still on the previous school day; the next-day version is not in force | backend/src/locale-policy/locale-policy.AC-006.school-date.spec.ts:86 | same line | on_date is 2027-01-01 and the query uses effective_from <= 2027-01-01 |
| Read is tenant and school predicated; zone comes from the tenant | same spec, lines 56-84 | same line | where carries tenant_id, organization_id; tenants.findUnique is keyed on the tenant |
| Subject window schema refuses an end before the start and a missing start (the level table uses a strict check; subjects use >= for the backfill) | supabase/migrations/tests/BP-ACADEMIC-SUBJECT-001.effective-dates.test.mjs:158 | `# pass 6` (command: `node --test --test-reporter=tap supabase/migrations/tests/BP-ACADEMIC-SUBJECT-001.effective-dates.test.mjs`) | schema-level window |
| Level in-force read is in the portal and states the server's date | apps/portal/src/pages/settings/locale-policy/BP-GLOBAL-AC-006.school-date.test.tsx:94 and :107 | `      Tests  5 passed (5)` (command: `npx vitest run src/pages/settings/locale-policy/BP-GLOBAL-AC-006.school-date.test.tsx --maxWorkers=3`) | shows "In force on <server date> (school date)" or the none-in-force line |

Row 17, BP-ACADEMIC-SUBJECT-001, AC-006 (school-local date):

| Claim | Test (file:line) | Result line | Proves |
| --- | --- | --- | --- |
| UTC+3 22:30 UTC midnight case: subject version starting the next school day is in force | backend/src/locale-policy/locale-policy.AC-006.school-date.spec.ts:113 | `Tests:       7 passed, 7 total` (same command as above) | on_date 2027-01-02; version returned; query lte 2027-01-02 |
| UTC-5 03:00 UTC midnight case: next-day version not yet in force | backend/src/locale-policy/locale-policy.AC-006.school-date.spec.ts:143 | same line | on_date 2027-01-01 |
| Supersede closes the prior version at the new school date (no gap, no overlap) | backend/src/locale-policy/locale-policy.AC-006.school-date.spec.ts:171 | same line | updateMany sets status superseded and effective_to 2027-01-02; create sets effective_from 2027-01-02 |
| Archive with no end date ends the version on the school date of the request | backend/src/locale-policy/locale-policy.AC-006.school-date.spec.ts:212 | same line | effective_to 2027-01-01 for a UTC-5 school at 03:00 UTC |
| Archive refuses an end on or before the start, with no write | backend/src/locale-policy/locale-policy.AC-006.school-date.spec.ts:240 | same line | EFFECTIVE_DATE_NOT_AFTER_CURRENT; updateMany not called |
| Backfill uses the tenant timezone, not UTC | supabase/migrations/tests/BP-ACADEMIC-SUBJECT-001.effective-dates.test.mjs:92 | `# pass 6` (same command) | 2026-11-10 22:30Z becomes 2026-11-11 in Nairobi; 2026-11-11 03:00Z becomes 2026-11-10 in Bogota |
| Superseded legacy end = successor start; open version has no end; archived legacy window empty | same file :108 | `# pass 6` | backfill rules |
| Append-only guard: only active-to-closed with an end date passes; start change, close without end, DELETE refused | same file :123 and :138 | `# pass 6` | guard replacement |
| RLS stays enabled on the table | same file :177 | `# pass 6` | "RLS unchanged and still enabled" |
| Subject in-force list in the portal, with the Yes/No marking and the effective date column | apps/portal/src/pages/settings/locale-policy/BP-GLOBAL-AC-006.school-date.test.tsx:120 | `      Tests  5 passed (5)` | shows From and In force today per row |
| Effective date is required and must be YYYY-MM-DD; nothing is sent when it is not | same portal file :147 | `      Tests  5 passed (5)` | client check plus server contract |
| Saved message only after the server answers (AC-005 behaviour kept) | same portal file :169 | `      Tests  5 passed (5)` | no "created" text while pending |
| Subject create/supersede/archive DTO and fixture updates keep their proofs | backend/src/locale-policy/*.spec.ts (FR-002, FR-013, FR-004, US-24.2, cov) | `Test Suites: 62 passed, 62 total` / `Tests:       483 passed, 483 total` (command: `npx jest --runInBand --testPathPatterns 'src/(locale-policy/\|release-catalogue/\|common/guards/release-operation-disabled\|common/tenancy/G3.3\|common/validation/response-projection-route-wide\|common/tenant-timezone)'`) | the locale-policy folder, the release catalogue folder, and the census pins it moves |

Release catalogue (both rows): backend/src/release-catalogue/release-catalogue-rows15-22.spec.ts:298
(new read assertion) and :290 (effect filter). The rows 15-22 contiguity check still passes.
Result: `release-catalogue: entries=104 failures=0 catalogue_unmapped_binding_total=3124 unmapped_new=0`
(command: `node scripts/check-release-catalogue.mjs`). Unmapped baseline unchanged (3124 entries).

## Census pins moved (old -> new), each measured on this tree

| Pin | File | Old -> new | Why |
| --- | --- | --- | --- |
| locale-policy controllers | locale-policy/feature-24-fr-002-endpoint-inputs.spec.ts:166, feature-24-fr-005-release-gate.spec.ts:75 | 4 -> 5 | new subject in-force controller |
| locale-policy routes | feature-24-fr-002-endpoint-inputs.spec.ts:168, feature-24-fr-005-release-gate.spec.ts:107 | 14 -> 16 | two new GET routes |
| FR-002 driven list handlers | feature-24-fr-002-endpoint-inputs.spec.ts:134 | +1 driver | subject in-force list is paged and proved |
| FR-002 dto floor | feature-24-fr-002-endpoint-inputs.spec.ts | unchanged (>= 14) | floor not moved |
| G3.3 tenant routes | common/tenancy/G3.3.catalogue-scope-census.spec.ts:90 | 81 -> 83 | two new tenant routes |
| G3.3 decider | same file :86 | LocalePolicyCapabilityGuard 5 -> 7 | both routes use it |
| G5.5 compiled bindings | common/guards/release-operation-disabled.census.G5.5.spec.ts:46 | 3226 -> 3228 | two new routes |
| G5.5 typed catalogue bindings | same file :48 | 95 -> 97 | two new entries |
| FR-007 PINNED map | release-catalogue/release-catalogue-fr-007.spec.ts:133-135 | +2 ids | immutable id -> binding pins |
| rows15-22 OPEN-2 filter | release-catalogue/release-catalogue-rows15-22.spec.ts:290 | `effect_class !== 'NONE'` | reads are not effect routes |
| release catalogue entries | backend/src/release-catalogue/release-catalogue.entries.ts | 102 -> 104 | two read entries |

## Gates run here (exit code and result line)

- `NODE_OPTIONS=--max-old-space-size=8192 npx prisma generate` (backend) -> `exit=0`; line:
  `✔ Generated Prisma Client (v7.10.0)`.
- `NODE_OPTIONS=--max-old-space-size=8192 npx tsc -p tsconfig.build.json --noEmit` (backend) -> `tsc exit=0` (no output).
- `npx eslint --max-warnings=0` on the 26 changed/new backend .ts files -> `eslint exit=0`.
- Portal: `npx eslint --max-warnings=0` on the changed portal files -> `eslint-portal` exit 0.
- Portal: `NODE_OPTIONS=--max-old-space-size=8192 npx tsc --noEmit -p tsconfig.app.json` -> `portal tsc exit=0`.
- Portal: `npx vitest run src/pages/settings/locale-policy --maxWorkers=3` -> `Test Files  4 passed (4)` / `Tests  38 passed (38)`.
- Jest, census pattern (`--testPathPatterns '(census|openapi|contract|ratchet|invariant|projection|conformance|catalogue|scope-matrix|inventory)[^/]*\.spec\.ts$'`, runInBand): `Test Suites: 2 failed, 181 passed, 183 total` / `Tests:       2 failed, 1997 passed, 1999 total`. The two failing suites are the openapi-blocked gates below.
- `node scripts/check-release-catalogue.mjs` -> exit 0 (104 entries, 0 failures).
- `node scripts/check-tenancy-invariants.mjs` -> exit 0 (`tenancy invariants: 541 findings`; the count is the existing baseline).
- `SCAN_ROOT=backend/src ... sh scripts/portal-vacuous-test-ratchet.sh | tail -1` -> `PASS` (exit 0).
- `python3 -B scripts/masterpiece/ledger_integrity.py --state scripts/masterpiece/state.json --root . | tail -1` -> `PASS: ledger integrity derivation holds (INV-VERIFY-066..075 ledger rules)`.
- `node scripts/check-cross-surface-source-proofs.mjs | tail -1` -> `PASS`.
- `node scripts/check-migration-rls.mjs | tail -1` -> `PASS: migration RLS lint — 1456 public tables in 700 migrations, 121 control-plane exemptions, 0 baselined violations`.
- `node scripts/check-migration-order.mjs --selftest` -> `check-migration-order: SELFTEST PASS 6 hostile and clean repositories classified`; `node scripts/check-migration-order.mjs --base dev` -> `check-migration-order: PASS (699 migrations at HEAD, 485 added vs merge base, base newest 20261018010000)` (reads committed HEAD; re-run after the commit).
- `node scripts/generate-operation-catalogue.mjs --check` -> `sha256:4e0b79daa2cb342be0738fa914edc809d3719dadc486a97de0acba20c4298a49 count=3312 unclassified=67 check`.

## Blocked

1. backend/openapi.json has no `in-force` operation and no schemas for the two new projected DTOs.
   The task forbids regenerating openapi, so this is not fixed here. Two gates are red because of it:
   - backend/src/common/validation/G3.6.release-route-validation-census.spec.ts:93:
     `Expected: 0` / `Received: 2` (the two bindings do not resolve in the OpenAPI document).
   - backend/src/common/validation/openapi-projected-response.spec.ts:77:
     `Received: undefined` (components.schemas has no entry for LocalePolicySubjectInForcePageDto /
     LocalePolicyLevelStructureInForceDto).
   The fix is `pnpm --filter backend swagger:export` (owner-authorised), then re-run both. The
   Dart SDK and packages/shared generated clients also lack the new routes until their pinned
   generation runs.
2. PRODUCT_REQUIREMENT_REGISTER rows 16 and 17 AC-006 stay PENDING. Owner and reviewer sign-off is
   still required; the build decision is not a register signature.
3. AC-005 lost-response handling from the d71191dc42 worktree is not on this branch. The portal
   here keeps the dev behaviour (saved message only after the server answers).
4. Not run: the full backend suite (forbidden), the canonical backend verification runner, any
   supabase start or reset (no lock taken; the migration test runs in-process on PGlite), and any
   mutation proof (CTO).

## Open questions

- Legacy archived subject versions: the archive date was not recorded in the row. Should an
  owner-approved backfill use audit_logs `academic.subject.archived` timestamps instead of the
  zero-length window?
- Archive end default (school date of the request) versus a required client `effective_to`.
  Implemented as optional with the default; the owner can require it.
