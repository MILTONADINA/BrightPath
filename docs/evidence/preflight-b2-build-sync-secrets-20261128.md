# Preflight section B, part 2 — G2.2, G3.6, G3.2 (engineering half)

Date: 2026-11-28. Clone: `w-preflight-b2-build-sync-secrets-1128`, branch
`feature/batch34-preflight-a-gap2-gate56-20261128`, base `0b8568a74a`.
Commits: `57a9c1612e` (G2.2), `e1e0d557d0` (G3.6), `f3b45ca06c` (G3.2), plus
this record. The evidence table and the gap list are NOT edited here; the
replacement text for both is below.

Gate 2 rows stay unclaimed under INV-AUTHZ-028: PARTIAL records a proven
slice, not a claim of the item.

## G2.2 / 57 — production build rejects missing/duplicate/orphan operations and emits hashed catalogue

### Before (re-measured on the base)

- `git show 0b8568a74a:backend/package.json` → the build was
  `nest build && node scripts/verify-build-artifact.js`: no catalogue check,
  no catalogue digest in `dist/`. The gap is still open on this tree.
- Gate [6] still passes: `node --test scripts/operation-catalogue.test.mjs` →
  `ℹ pass 23` / `ℹ fail 0`.
- Real defect found by the new check on its first run against the base
  catalogue (`node scripts/verify-build-catalogue.js`, exit 1):
  `missing: built route backend:POST /api/v1/emergency/incidents/:id/acknowledge (CommEmergencyController.acknowledge) is not in the catalogue`
  (and five more: confirm, exception, escalate, cancel, close). A cap split
  (e182e692d9) hid their `@Post` inside the `EmergencyStep` composite
  decorator, which the static generator cannot read;
  `git show 0b8568a74a:backend/operation-catalogue.json | grep -c "emergency/incidents/:id/"` → `0`.

### Built

- `backend/scripts/verify-build-catalogue.js`, run as the last step of
  `npm run build` (so both Vercel's `npm run build` and the self-hosted
  `Dockerfile.selfhost` build stage run it). It reads only `backend/` (the
  self-hosted build context), needs no new file, setting or environment
  variable, and:
  - checks the committed catalogue's digest is the content address of its
    operations, its count and id sort, and rejects a duplicate id;
  - derives every (method, path) the BUILT AppModule graph registers
    (`dist/release-artifact/release-artifact.entry.js`, Nest preview, Nest
    decorator metadata) and fails on a route missing from the catalogue, a
    catalogued backend-http operation with no compiled handler (orphan), a
    scheduled job with no built GET route, and a duplicate built binding;
  - records compiled controllers that the build environment leaves
    unregistered (DEPARTMENTS_CONTROLLERS, BFF ceremony routes) as
    `withheld_by_runtime`, not as failures;
  - on success writes `dist/operation-catalogue.build.json` (catalogue digest,
    sha256 of the catalogue bytes, built-route digest, withheld list).
- Emergency handlers carry `@Post(...)` directly; catalogue regenerated
  (3296 → 3302 operations).
- `scripts/backend-build-catalogue.test.mjs` (9 tests), registered in gate [6]
  with `node_test_floor ... 9`; `backend-build-artifact.test.mjs` pins the new
  build command.

### Commands and result lines (final HEAD `f3b45ca06c`)

- `npm run build` (backend) →
  `PASS: operation catalogue matches the built artifact (sha256:7a4bcbede43e74b0624ea9454df3e0904f2f25f08bd66ad186f2096c5b7b82b2 count=3302 built_routes=3193 withheld=25); receipt dist/operation-catalogue.build.json`
- `node --test scripts/backend-build-catalogue.test.mjs` → `ℹ pass 9` / `ℹ fail 0`
- `node --test scripts/backend-build-artifact.test.mjs` → `ℹ pass 7`;
  `node --test scripts/release-artifact-build.test.mjs` → `ℹ pass 6`
- `node scripts/generate-operation-catalogue.mjs --check` →
  `sha256:7a4bcbede43e74b0624ea9454df3e0904f2f25f08bd66ad186f2096c5b7b82b2 count=3302 unclassified=67 check`
- `node scripts/check-release-catalogue.mjs` → `release-catalogue: entries=96 failures=0 ...`
- Mutation proofs (each guard removed alone, then restored): missing →
  `✖ G2.2 missing: a built route absent from the catalogue fails the build and writes no receipt`;
  orphan → `✖ G2.2 orphan: a catalogued operation with no compiled handler fails the build`;
  duplicate → `✖ G2.2 duplicate: a repeated catalogue id fails the build`
  (each run `ℹ fail 1`). Restored: `ℹ pass 9`.

### Proposed evidence cell (status PARTIAL)

> 2026-11-28 (b2, `f3b45ca06c`): PARTIAL (INV-AUTHZ-028). Proven: `npm run build`
> now ends with `backend/scripts/verify-build-catalogue.js`, which reads only
> `backend/` and fails the build on a missing route, orphan operation/job,
> duplicate id or duplicate built binding against the BUILT AppModule graph,
> verifies the catalogue digest is its content address and writes
> `dist/operation-catalogue.build.json` (local run: `PASS: operation catalogue
> matches the built artifact (sha256:7a4bcbe… count=3302 built_routes=3193
> withheld=25)`); `scripts/backend-build-catalogue.test.mjs` `ℹ pass 9`, with
> missing/orphan/duplicate mutation failures and restored passes. Its first
> run found six uncatalogued emergency step routes (fixed). Not proven: the
> build does not verify Edge Function or control-plane rows (not present in
> the self-hosted build context; gate [6] `--check` covers them); no receipt
> from the real hosted (Vercel or self-hosted image) build of a release
> candidate.

Remaining: ENG — decide whether Edge Function/control-plane rows need a
build-time check of their own; CANDIDATE/OWNER — retain the build receipt from
the chosen host's real build (LB-28 open).

Gap list: replace the G2.2 line with
`- G2.2 (PARTIAL) — the build now rejects missing/duplicate/orphan backend operations and writes dist/operation-catalogue.build.json; Edge Function/control-plane rows are checked only by gate [6], and no hosted-build receipt exists. Closer: ENG (edge/control-plane scope), plus OWNER (host, LB-28) for the hosted receipt.`

## G3.6 / 87 — keyed sync `:table`/`:id` params (DTO slice only)

### Before

- `git show 0b8568a74a:backend/src/common/validation/G3.6.release-route-validation-census.spec.ts`
  → line 188 `it('NOT_PROVEN: keyed string params validated only inside the service, not at the boundary'`
  listing seven params, e.g. `'GET /api/v1/sync/conflicts/:table/:id param:table'`.
  The gap was open on this tree.
- `node scripts/check-endpoint-dto-binding.mjs` → `OK: 0 unvalidated binding(s) (baseline 0)`
  (unchanged after the fix).

### Built

- `backend/src/sync/dto/sync-params.dto.ts`: `SyncTableParamsDto`
  (`table` @IsIn ALLOWED_SYNC_TABLES), `SyncRowParamsDto` (+ `id` @IsUUID),
  `SyncConflictRowParamsDto` (`table` @IsIn attendance_records|grades,
  `id` @IsUUID). Every keyed table's id is `@db.Uuid`.
- `SyncRecordController` (POST/PATCH/DELETE) and
  `SyncConflictReadController.read` bind the whole `@Param()` object; the
  service checks stay as defence in depth.
- Published path-parameter schema unchanged (no generated client moves):
  built-artifact OpenAPI vs committed `openapi.json` →
  `keyed sync operations with identical path parameters: 4; differing: 0`.
- Census NOT_PROVEN list now asserted `[]`;
  `backend/src/sync/dto/sync-params.dto.spec.ts` (8 tests): real global pipe
  refuses hostile table names and non-UUID ids, and censuses every path param
  on the ten sync controllers.

### Commands and result lines

- `npx jest src/common/validation/G3.6.release-route-validation-census.spec.ts` → `Tests: 7 passed, 7 total`
- `npx jest src/sync/dto/sync-params.dto.spec.ts` plus eight touched/adjacent sync and
  release specs → `Tests: 159 passed, 159 total`
- `node scripts/check-dto-column-bounds.mjs` → `PASS: 94 DTO->column bounds ...`
- Mutation: raw `@Param('table')`/`@Param('id')` restored on the conflict read →
  both suites fail (`Tests: 2 failed, 13 passed, 15 total`, received
  `"GET /api/v1/sync/conflicts/:table/:id param:table"`); `@IsIn` replaced by
  `@IsString` → `Tests: 2 failed, 6 passed, 8 total`. Restored: passes above.

### Proposed evidence cell (status PARTIAL)

Replace the sentence "Not MET: `NOT_PROVEN` lists 24 list A rows with no own
catalogue binding, and keyed sync `:table`/`:id` params are checked only in
services." with:

> Not MET: `NOT_PROVEN` lists 24 list A rows with no own catalogue binding.
> 2026-11-28 (b2, `e1e0d557d0`): the keyed sync `:table`/`:id` params are
> bound to `src/sync/dto/sync-params.dto.ts` (closed @IsIn table lists,
> @IsUUID ids); the census keyed-param list is now asserted empty and
> `sync-params.dto.spec.ts` (8 tests, mutation-proven) refuses hostile values
> through the global pipe; the published parameter schema is unchanged.

Status stays PARTIAL. Remaining: REVIEW — sanitizer review receipt and
parser-differential test; OWNER-DECISION — V1 rich-text applicability; ENG —
24 uncatalogued list A rows.

Gap list: replace the G3.6 line with
`- G3.6 (PARTIAL) — two hand-rolled sanitizers with no review or parser-differential test; 24 uncatalogued rows (keyed sync params are now DTO-validated, e1e0d557d0). Closer: ENG, plus REVIEW, plus OWNER-DECISION on V1 rich text.`

## G3.2 / 76 — provider-owned identity/MFA; no parallel password/TOTP/backup authority

### Before

- No census existed. Re-measuring the operation catalogue for factor routes
  found a real gap: `git show 0b8568a74a:backend/src/security/security-mfa-methods.controller.ts`
  → `44:@UseGuards(SupabaseGuard, RolesGuard)`. `POST /security/mfa/methods/:mfaId/verify`
  stamped `user_mfa.verified_at` on a quarantined BrightPath factor row with no
  code, and `DELETE /security/mfa/methods/:mfaId` reached it, while the sibling
  `/security/2fa/*` and `/security/mfa/:userId/*` controllers were already
  denied by `LegacyCredentialWriteGuard` (FR-012).

### Built

- `LegacyCredentialWriteGuard` runs first on `SecurityMfaMethodsController`
  (catalogue regenerated: both routes now record the guard). Impact: the
  portal's `sessions-mfa.helper.ts` verify/remove calls now get
  RELEASE.OPERATION.DISABLED, like every other legacy factor write.
- `backend/src/auth-ceremonies/G3.2.secret-authority-census.spec.ts`
  (10 tests, closed-world):
  1. every identity-secret-bearing Prisma column is classified:
     PROVIDER_OWNED only `auth.auth_users.encrypted_password`; QUARANTINED
     exactly equals the FR-012 `QUARANTINED_CREDENTIAL_COLUMNS` present in the
     schema; retired passkey public material (O-05-1); or not a factor secret
     (each with its reason). A self-test proves an added `totp_seed` column or
     a new factor model fails;
  2. no production source names `encrypted_password`;
  3. all 14 catalogued `/api/v1/security/(2fa|mfa)` routes carry
     `LegacyCredentialWriteGuard`, it is first on all four legacy controllers,
     and it denies POST/PUT/PATCH/DELETE while passing safe reads;
  4. writers of quarantined material, `otplib|speakeasy|bcrypt|argon2`
     importers and password/factor DTO fields are each pinned to an exact,
     classified set (provider passthrough, legacy denied route, not identity).

### Commands and result lines

- `npx jest src/auth-ceremonies/G3.2.secret-authority-census.spec.ts src/security/security-mfa-methods.controller.spec.ts src/security/security-request-identity.controllers.spec.ts src/security/mfa-enrolment-reachability.spec.ts src/auth-ceremonies`
  → `Tests: 468 passed, 468 total`
- Mutation: guard removed from `SecurityMfaMethodsController` and the pre-fix
  catalogue restored → `Tests: 2 failed, 8 passed, 10 total`, with
  `Expected: "SecurityMfaMethodsController:true"` /
  `Received: "SecurityMfaMethodsController:false"`. Restored: passes above.

### Proposed evidence cell (status PARTIAL)

> 2026-11-28 (b2, `f3b45ca06c`): `src/auth-ceremonies/G3.2.secret-authority-census.spec.ts`
> (10 tests, mutation-proven) proves, closed-world, that the only password
> material is provider-owned (`auth.auth_users.encrypted_password`, named by
> no production source), that BrightPath-held TOTP/backup material is exactly
> the FR-012 quarantine list, that all 14 legacy `/security/(2fa|mfa)` routes
> are denied by `LegacyCredentialWriteGuard` (the `/security/mfa/methods/:mfaId`
> pair was not, until this change), and that quarantined-material writers,
> factor libraries and password/factor DTO fields are pinned and classified.
> Not proven: the quarantined columns still exist (physical removal needs the
> restore rehearsal and owner decision recorded in
> `credential-material-inventory.helper.ts`); contact-verification one-time
> codes (`/auth/otp/*`, `/onboarding/otp/*`, `/guardians/verify/otp*`, Edge
> `send-email-otp`/`verify-email-otp`) are outside this census; no
> enrolled-factor rehearsal receipt.

Remaining: OWNER-DEVICE — enrolled-factor rehearsal; OWNER — decision to
physically remove the quarantined columns (after restore rehearsal); REVIEW —
classify the contact-verification OTP flows (are they an authentication
authority?).

Gap list: replace the G3.2 line with
`- G3.2 (PARTIAL) — secret-authority census in place (f3b45ca06c); quarantined legacy factor columns still exist, contact-verification OTP flows are unclassified, and there is no enrolled-factor rehearsal. Closer: OWNER-DEVICE for the factor rehearsal, plus OWNER (column removal), plus REVIEW (OTP flows).`

## G2.2 follow-up — the six explicit emergency step routes publish a schema and a projection

Clone `w-preflight-b2-emergency-routes-followup-1128`, on top of `825572b38d`.

### Defect (found at integration)

`57a9c1612e` moved `@Post(...)` out of the `EmergencyStep` composite onto each
handler. Before that, the six handlers (`confirm`, `exception`, `escalate`,
`acknowledge`, `cancel`, `close`) were six separate methods, each carrying only
`@EmergencyStep(':id/<step>', summary)`, whose `applyDecorators` held
`Post(path)`, `HttpCode(200)`, `ApiOperation`, `ApiOkResponse({ type:
CommEmergencyStepResponseDto })` and `ApiConflictResponse`. There was no loop
and no dynamic handler. The runtime Swagger 200 schema existed, and was not
lost. No route was ever projected (`ProjectResponseOnto`/`ProjectedResponse`).
Because no HTTP-verb identifier sat on the methods, both static scanners
(`src/common/testing/controller-route-scan.ts` and the route-wide FR-006 scan)
skipped all six. So `controller-contract-baseline.json` held no emergency
entry and the 3151 ceiling never counted them. Once the verb was explicit,
the FR-001 scan found six `RESPONSE_SCHEMA_MISSING` entries (the composite's
name did not match `Api…(Ok|Created|Paginated|Success|Json)…`). The FR-006
count also rose to 3157, against a ceiling of 3151.

### Built

- `comm-emergency.controller.swagger.ts`: the composite is renamed
  `ApiEmergencyStepOk(summary)` with the same decorators (200, operation
  summary, `ApiOkResponse({ type: CommEmergencyStepResponseDto })`, 409). The
  OpenAPI document is unchanged and `backend/openapi.json` was not
  regenerated.
- `comm-emergency.controller.ts`: each of the six handlers now carries
  `@ProjectResponseOnto(CommEmergencyStepResponseDto)`, the same pattern as
  `auth/roles.controller.ts` (`@ApiOkResponse` plus `@ProjectResponseOnto`). The
  response DTO already matches the mapper `toStepResponse`
  (`id, incident_id, seq, kind, state, created_at`; `created_at` is a
  timestamptz and serialises as an ISO string). The bodies are the existing
  validated DTOs. `:id` uses `ParseUUIDPipe`. Guards, the throttle, the status
  codes and the bodies are unchanged. The controller is 149 lines (cap 150).
- `comm-emergency.controller.response-shape.spec.ts`: drives all six routes
  through the controller and the real service against a whole-row Prisma
  double (`selectHonouringPrisma`). It checks that each serialised body has
  exactly `CommEmergencyStepResponseDto`'s keys (`routeResponseMismatches`),
  and that each handler publishes that DTO and binds it as its projection.
- No baseline, ceiling or floor file was edited. Route metadata that the
  catalogue reads did not change, so the catalogue was not regenerated.

### Commands and result lines

- `npx jest src/common/validation/controller-response-schema-invariant.spec.ts src/common/validation/response-projection-route-wide.spec.ts --maxWorkers=3` →
  `Tests:       9 passed, 9 total`
- Mutation: with `@ProjectResponseOnto` removed from `confirm`, the route-wide
  spec fails with `Received:    3152` (against `Expected: <= 3151`). After
  restoring it, the run above passes.
- `npx jest src/common/validation src/common/security-content/fr-005-endpoint-conformance.spec.ts src/communication/emergency --maxWorkers=3` →
  `Tests:       397 passed, 397 total`
- `node scripts/generate-operation-catalogue.mjs --check` →
  `sha256:7a4bcbede43e74b0624ea9454df3e0904f2f25f08bd66ad186f2096c5b7b82b2 count=3302 unclassified=67 check`
- `node --test scripts/operation-catalogue.test.mjs` → `ℹ pass 23` / `ℹ fail 0`
- `npx tsc --noEmit -p tsconfig.build.json` → exit 0. The first run hit the
  default heap limit, so it was re-run with `NODE_OPTIONS=--max-old-space-size=8192`.

## Checks run for this record

- `npx tsc --noEmit -p tsconfig.build.json` → `tsc-exit=0`
- Prettier `--check` and `npx eslint --max-warnings=0` on every changed
  backend file → clean. Controller sizes: sync-record 149, sync-conflict-read
  123, comm-emergency 141, security-mfa-methods 75 (cap 150).
- Observed, pre-existing and unrelated to these files:
  `scripts/r122-verification-wiring.test.mjs` fails on the migration test-file
  count (`actual: 170`, `expected: 166`).
