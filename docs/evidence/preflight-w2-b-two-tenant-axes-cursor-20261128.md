# Preflight section B, second wave: G4.2 and G6.3 (2026-11-28)

Tree: batch 37 clone `w-preflight-w2-b-two-tenant-axes-cursor-1128`, base
`ea75b97b69` (Merge dev into batch 37). Local unit-level proofs only: no
deployed build, no HTTP ingress against a running artifact, no canonical
backend receipt, no docker, no real PostgreSQL. Commands ran from `backend/`
after `npx prisma generate` with `NODE_PATH` set to the pnpm tslib directory;
jest capped at `--maxWorkers=2`. This file proposes evidence-cell and gap-list
text; it does not edit `docs/release/V1_PREFLIGHT_EVIDENCE.md` or
`docs/release/V1_PREFLIGHT_GAPS.md`.

Pre-existing, not from this work: `backend/openapi.json` and two
`packages/dart-sdk` models were already modified in the working tree at
start (sync-operation descriptions; left untouched and uncommitted), and
`python3 scripts/code-quality-subgates.py god-files` fails on
`backend/src/sync/sync-operation.controller.ts: 156 lines (limit 150)`, which
is 156 lines at HEAD and not touched here.

Repository checks on the final tree: `npx eslint --max-warnings=0` on the 17
changed backend files exited 0; `prettier --check` clean; backend vacuous-test
ratchet `backend vacuous tests: 27 (baseline 27)` PASS;
`node scripts/check-spec-traceability.mjs | tail -1` printed `PASS`.

## G4.2 / 102

Before: PARTIAL. The four V1 finance lists (GET /finance/fee-items,
/finance/reversals, /finance/settlements/:id/allocations,
/finance/obligation-batches/:id/items) returned a bare last key as
`next_cursor` and seeked on whatever key the client sent (`id > cursor`,
`sequence > cursor`). `g42-finance-list-semantics.spec.ts` carried a test
titled `NOT_PROVEN: cursor integrity binding`. API_DESIGN_SPEC.md lines
131-140 require:

> A cursor is versioned, strictly bounded and either authenticated or looked
> up server-side. Its meaning binds the endpoint, direction, complete sort
> tuple, filter/search digest and authorization partition needed to prevent
> reuse under a different query or scope. [...] The server derives
> tenant/resource authority independently on every page; a cursor never
> grants access. Unknown versions/fields, malformed or oversized encodings,
> failed authentication, changed filters/scope and impossible tuples are
> rejected with a registered error rather than reset to page one.

The spec names "a registered error", not one code; the registered pagination
code is `PAGE.CURSOR.INVALID` (400, `error-codes.ts`, row in
`error-contract-v1-rows.ts`), already used by the feature-37 bound cursor.

Key: the backend's existing HKDF purpose-key derivation
(`backend/src/common/purpose-keys.helper.ts`, root `ENCRYPTION_KEY`, one
`info` label per closed purpose) gained the purpose `LIST_CURSOR`
(`brightpath/digest/LIST_CURSOR/v1`, class TOKEN_SIGNING; also listed in
`ENCRYPTION_KEY_DERIVED_PURPOSES`). No new environment variable.
`page-consistency.helper.ts` (feature 37) was not reused for the MAC: its
binding digest is an unkeyed SHA-256, so it is not authenticated.

Built:

- `backend/src/common/bound-list-cursor.helper.ts`: one helper.
  `encodeListCursor(lastKey, binding)` gives `c1.<payload>.<mac>`; the
  payload holds only the last key (a value the client already received);
  the MAC is HMAC-SHA256 under the `LIST_CURSOR` key over version, endpoint
  id, key kind, canonical filter digest, tenant, sorted school partition (or
  tenant-wide) and payload. `decodeListCursorId` / `decodeListCursorSequence`
  recompute the MAC from the current request and throw `PAGE.CURSOR.INVALID`
  (no key or binding echoed) for another endpoint, filter, tenant, school
  set, key kind or server key, a forged key or MAC, an unknown version, an
  oversize or malformed encoding and a pre-G4.2 bare key. An absent cursor is
  a first page. Each list has one fixed forward order (id asc or sequence
  asc), so direction and sort tuple are fixed by the endpoint id; no
  `before`/sort parameter exists on these lists.
- Wired into the four lists and into GET /finance/credits (the same
  `listAdjustments` helper, separate endpoint id): `listFeeItems` binds
  organization_id/academic_year_id/status and the filtered school set;
  `listAdjustments` binds kind/status and the scope partition;
  `listSettlementAllocations` binds the settlement id and the scope and is
  refused before its transaction; `listBatchItems` binds the batch id,
  outcome and the batch school. Tenant and school predicates are still
  derived from the request on every page.
- DTOs: `cursor` is a bounded string (`MaxLength 220`, pattern = the opaque
  form or the pre-G4.2 bare key, so an old client reaches the decoder and
  gets the typed refusal rather than a generic validation error). The batch
  items cursor changes from number to string and its `next_cursor` from
  `number | null` to `string | null`. Money code unchanged: amounts still
  `toFixed(2)` strings.
- Tests: `bound-list-cursor.helper.spec.ts` (11 tests, 100% line/branch on
  the helper); `g42-finance-list-semantics.spec.ts` now 29 tests (11 new
  binding cases: opaque form, wrong endpoint x2, wrong filter x2, wrong
  tenant/school, allocations wrong settlement/tenant, batch items wrong
  batch/school/outcome, forged key and MAC, old bare keys, DTO acceptance and
  unknown version); the `NOT_PROVEN` test now proves a validly bound cursor
  still cannot widen scope. Existing specs moved to the opaque form
  (`ledger-adjustment.helper.spec.ts`, `finance-fee-item-list.spec.ts`,
  `finance-dto.transform.spec.ts`: the batch cursor is no longer coerced to
  a number).

Commands and result lines:

    npx tsc --noEmit -p tsconfig.build.json      (NODE_OPTIONS=--max-old-space-size=8192)
    TSC_EXIT=0
    npx jest <8 specs: helper, g42, adjustment, fee-item list, batch read cov, fr-005, secret-inventory, feature-80> --maxWorkers=2
    Tests:       86 passed, 86 total
    npx jest <10 related finance-collection specs incl. finance-dto.transform, us-19-3 resume, fr-002 contracts> --maxWorkers=2
    Tests:       232 passed, 232 total
    npx jest src/finance-collection/g42-finance-list-semantics.spec.ts --maxWorkers=2
    Tests:       29 passed, 29 total
    npx jest src/common/bound-list-cursor.helper.spec.ts --coverage ...
    bound-list-cursor.helper.ts |     100 |      100 |     100 |     100 |
    Tests:       11 passed, 11 total

Mutation proof (M8: endpoint, filter digest, tenant and school partition
removed from the MAC input, then restored byte-identically):

    Tests:       11 failed, 70 passed, 81 total   (mutated; G6.3 + g42 + helper specs)
    Tests:       129 passed, 129 total            (restored; 10 touched specs)

The 11 failures are every binding case (wrong endpoint x2, wrong filter x2,
wrong tenant/school, allocations, batch items, the helper's binding and
no-echo cases, its signer control, and the G6.3 old-client axis).

Not done here (outside this job's lanes `backend/src/**`, `docs/**`):
`backend/openapi.json` is not re-exported and the generated TypeScript/Dart
clients are not regenerated, so the OpenAPI freshness gate will report the
changed cursor schemas until `pnpm --filter backend swagger:export` and the
pinned generators run; the portal's `collection-batch-api.ts` still types the
batch items cursor as `number` (it only echoes `next_cursor`, so runtime is
unaffected, but the type should become `string`).

Proposed evidence cell (status PARTIAL):

> 2026-11-28 (`docs/evidence/preflight-w2-b-two-tenant-axes-cursor-20261128.md`):
> the four V1 finance lists (and GET /finance/credits) now issue one
> versioned, HMAC-authenticated cursor (`backend/src/common/bound-list-cursor.helper.ts`,
> key = HKDF `LIST_CURSOR` purpose of ENCRYPTION_KEY, no new secret) bound to
> endpoint, key kind, canonical filter digest, tenant and school partition;
> another endpoint, filter, tenant, school, a forged key/MAC, an unknown
> version and a pre-G4.2 bare key are refused `PAGE.CURSOR.INVALID` before
> any query (API:131-140). Proven by `g42-finance-list-semantics.spec.ts`
> (29 tests) and `bound-list-cursor.helper.spec.ts` (11), mutation-proved
> (binding removed from the MAC: 11 failures; restored: pass). Earlier
> LIVE_KEYSET, tie, concurrency and scope proofs unchanged. Not covered: the
> other V1 lists (audit search, grants, invitations, attendance, academic
> versions, grade queues, statement/finance views), per-list
> LIVE_KEYSET/SNAPSHOT declarations in responses, query-plan evidence, the
> OpenAPI re-export and client regeneration for the changed cursor schema.

Gap list: replace the G4.2 line with
"G4.2 (PARTIAL) — the four finance lists now use the HMAC-bound cursor
(endpoint/filter/tenant/school; wrong-endpoint/filter/scope and bare cursors
refused); other V1 lists, per-list semantics declarations, query plans and the
OpenAPI/client regeneration remain. Closer: ENG. Next: regenerate
`backend/openapi.json` and the clients, then adopt `bound-list-cursor.helper.ts`
in the remaining V1 lists."

## G6.3 / 155

Before: PARTIAL. `G6.3.two-tenant-sibling-school.spec.ts` had 27 tests
(part 1). Missing per the part-1 record: grant ACCEPT, the attendance bulk
write, invoice and payment service reads, and the concurrency, retry,
failure, old-client and recovery axes.

Harnesses: PGlite/real-PostgreSQL harnesses exist for neighbouring modules
(`src/attendance/G5.4.attendance-db.repo-contract.test.ts`,
`src/identity/identity-invitation-accept-user-mirror.pglite.spec.ts`,
`src/identity/identity-invitation-revoke.g43-unique.pglite.repo-contract.test.ts`,
`src/finance-collection/ledger/ledger-headroom.postgres.integration.spec.ts`).
Following the task, no docker ran and the cases are written against the
harness this spec already uses: real services and helpers over a Prisma
double that APPLIES the real `where`. The double gained `$queryRaw` (records
the parametrised values of the finance raw-SQL preflight), `createMany`, a
create-only `upsert`, and interactive-transaction rollback (rows restored in
place, rows added inside a failed transaction removed), so the failure axis
observes a real rollback of the fake state. It is not PostgreSQL: no
serialization, locks or constraint checks are exercised.

Built: 14 tests added (now 41), each with tenant A (schools A1, sibling A2)
and tenant B (school B1):

- attendance bulk write (`AttendanceBulkService.bulkUpsertEntries`, POST
  /attendance/entries/bulk): an A1 class teacher (who also teaches at B1 in
  tenant B) writes an A1 entry stamped tenant A / A1 (control); a tenant-B
  register or learner id answers `AUTH_TENANT_MISMATCH` with no entry write;
  a sibling A2 register is refused by school scope (no capture grant at A2)
  with no write.
- finance service reads (`InvoicesQueryService.findOne`,
  `findScopedPayment`): A1 rows returned, sibling A2 and tenant-B ids answer
  null; the raw-SQL cohort preflight is parametrised with tenant A and A1 and
  never tenant B or A2.
- grant accept (`acceptIdentityInvitation` with the real
  `roleGrantInvitationPorts`, POST /identity/invitations/accept): the tenant-A
  invitee gets exactly one teacher grant at tenant A / A1 (control); the same
  token from a tenant-B session is refused, invitation pending, no grant; an
  A2 invitation whose inviter administers only A1 (and B1 in tenant B) is
  refused with no grant.
- concurrency: a tenant-B and a tenant-A acceptance of one token race; only
  tenant A wins; exactly one grant at A / A1.
- failure: a tenant-less invitee whose profile now belongs to tenant B loses
  the membership bind inside the transaction; consumption, grant and events
  roll back, the profile stays in tenant B.
- recovery: after the wrong-tenant refusal the rightful tenant-A invitee
  still accepts and lands at A1 only; a replay of the consumed token is
  refused and grants nothing.
- retry: `issueRoleGrant` with one intent id replays its own grant in tenant A
  (`replayed: true`, same id) and issues a separate tenant-B grant at B1 for
  the same intent id in tenant B.
- old client: an A1 fee-items cursor continues only for A1 in tenant A;
  tenant B, sibling A2, the widened A1+A2 set and a pre-G4.2 bare key answer
  `PAGE.CURSOR.INVALID` with no read.

Commands and result lines:

    npx jest src/common/tenancy/G6.3.two-tenant-sibling-school.spec.ts --maxWorkers=2
    Tests:       41 passed, 41 total

Mutation proofs (each source edited, the spec run, the source written back
byte-identically and its SHA-256 checked; one run per predicate):

| Mutation (predicate removed) | Result | New cases that failed |
| --- | --- | --- |
| M1 `tenant_id` in `checkEntryRefsInTenant` register read | 1 failed, 40 passed | attendance tenant-B |
| M2 school filter `captureGrantsAt(..., class school)` | 1 failed, 40 passed | attendance sibling A2 |
| M3 school clause in invoice/payment where-builders and `organizationScopeSql` | 5 failed, 36 passed | invoice read, payment read, raw-SQL preflight (+2 part-1 builder cases) |
| M4 wrong-tenant check in `acceptanceRefusalReason` | 3 failed, 38 passed | accept tenant-B, concurrency, recovery |
| M5 `organization_id` in `liveSchoolRoleGrantRead` | 2 failed, 39 passed | accept sibling A2 (+ part-1 grant issue A2) |
| M6 tenant OR in the acceptance membership bind | 1 failed, 40 passed | failure |
| M7 `tenant_id` in the role-grant intent replay lookup | 1 failed, 40 passed | retry |
| M8 binding removed from the list-cursor MAC | 11 failed, 70 passed (3 specs) | old client (+ G4.2 cases) |

Restored (after the final edits): `Tests: 129 passed, 129 total` over the 10
touched specs (G6.3 spec included). No control case appears in any mutated
run's failure list.

Proposed evidence cell (status PARTIAL):

> 2026-11-28 (`docs/evidence/preflight-w2-b-two-tenant-axes-cursor-20261128.md`):
> `G6.3.two-tenant-sibling-school.spec.ts` now 41 tests. Added over the
> where-applying Prisma double (now with raw-query capture and transaction
> rollback): attendance bulk write (`bulkUpsertEntries`: tenant-B register or
> learner and sibling A2 register refused, no write), invoice and payment
> service reads (`InvoicesQueryService.findOne`, `findScopedPayment`, raw-SQL
> preflight bound to tenant A/A1), grant accept (`acceptIdentityInvitation`
> with role-grant ports: tenant-B session and A2 invitation refused, no
> grant), and the concurrency (tenant-B/tenant-A acceptance race), failure
> (membership bind lost: rollback), recovery (rightful acceptance after
> refusals; replay refused), retry (intent replay is tenant-scoped) and old
> client (bound cursor refused across tenant/school; bare key refused) axes;
> each case mutation-proved on its tenant or school predicate (8 mutations,
> revert-fail/restore-pass). Not covered: the migration axis, real-PostgreSQL
> concurrency/serialization (Gate [17] or the module PGlite harnesses), and
> fresh candidate/environment receipts. Status stays PARTIAL.

Gap list: replace the G6.3 line with
"G6.3 (PARTIAL) — the migration axis, real-PostgreSQL concurrency/retry runs
and fresh candidate/environment receipts are missing (the unit-level
two-tenant/sibling slice now covers grant accept, attendance bulk write,
invoice/payment service reads and the concurrency/retry/failure/old-client/
recovery axes). Closer: ENG (migration and PostgreSQL runs), RELEASE
(candidate receipts). Next: a two-tenant migration-replay case and the
acceptance race against PGlite or Gate [17]."
