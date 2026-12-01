# Security audit FR-005 — download purpose revalidation (feature 78)

Date: 2026-11-30. Branch: fix/security-audit-fr005-20261130 (from dev 62479e1f99).
Spec: features/feature-78-security-audit.md, FR-005 (BP-AUDIT-EXPORT-001, BP-EXPORT-DOWNLOAD-001).

## Defect

`GET /audit-logs/exports/:id/download` re-checked the requester, tenant, school scope,
expiry and manifest digest, but never compared the purpose of the snapshot with the
current authority. A support download was authorized by any usable exceptional grant,
whatever its purpose. A manifest whose purpose no longer matched the snapshot, or a
purpose outside the export catalogue, was released. The portal had no confirmation
before a download.

## Change

- `backend/src/audit/audit-export-purpose.helper.ts` (new): `revalidateExportPurpose`
  runs in `openDownload` before any byte is released. It denies when the snapshot purpose
  is not in `SECURITY_AUDIT_EXPORT_PURPOSES` (PURPOSE_NOT_CATALOGUED), when the manifest
  purpose differs (PURPOSE_CHANGED), and for a support principal when the grant is missing
  (AUTHORITY_GRANT_MISSING), has a different purpose (AUTHORITY_PURPOSE_MISMATCH), or is no
  longer usable (AUTHORITY_GRANT_UNUSABLE; approved, not revoked, not expired, two-person
  rule). A denial writes a `DENIED` disclosure receipt (purpose, snapshot id, grant id,
  correlation id; no payload) and throws the existing identity-opaque
  `AUDIT.EXPORT.NOT_AUTHORIZED` (403). The reason code goes to the structured log only.
- `backend/src/audit/audit-export.service.ts`: one call in `openDownload`, after the
  requester/digest check and before the concurrency count and the DOWNLOAD receipt.
- `backend/src/audit/security-audit-fr-005.row-proof.spec.ts` (new, own module): 9 tests
  for the FR-005 purpose, authority and expiry cases, the identity-opaque body, and the
  two positive paths.
- Fixture fixes (no assertion removed): the manifest fixtures in
  `security-audit-fr-005.spec.ts`, `feature-78-audit-export-lifecycle.spec.ts` and
  `bp-audit-export-001-proof-b.spec.ts` lacked the `purpose` field that every real manifest
  carries (`buildAuditExportManifest`), so they were denied by the new check.
- `feature-78-audit-export-lifecycle.spec.ts`: the `NOT_PROVEN` title and header comment
  said retrieval never revalidates purpose; that is no longer true. The title still says
  `NOT_PROVEN` because the portal warning is outside the backend lane.
- Portal: `apps/portal/src/components/security/AuditEvidenceDownloadWarning.tsx` (MUI
  Dialog; shows purpose, scope and `ExportIrreversibilityNotice`; Download is disabled until
  the acknowledgement is ticked; Cancel never confirms), its helpers file and a 4-test
  Vitest file. Not mounted anywhere: no portal audit-export client exists, and `packages/shared`
  cannot be regenerated in this task.

Unchanged on purpose: the OpenAPI document and the Swagger decorators (no route or DTO
change), migrations and the Prisma schema (the DENIED receipt has no reason column; adding
one needs a migration and a catalogue rebind).

## Verification (this session)

Test-first: the new row-proof spec ran red before the helper existed.

- `npx jest --runInBand src/audit/security-audit-fr-005.row-proof.spec.ts` (before the helper): `Tests:       7 failed, 2 passed, 9 total`
- `npx jest --runInBand src/audit/` (after): `Test Suites: 68 passed, 68 total` and `Tests:       434 passed, 434 total`
- `npx jest --runInBand --testPathPatterns "(census|openapi|contract|ratchet|invariant|projection|conformance|catalogue|scope-matrix|inventory)[^/]*\.spec\.ts$"`: `Test Suites: 183 passed, 183 total` and `Tests:       1998 passed, 1998 total`
- `NODE_OPTIONS=--max-old-space-size=8192 npx prisma generate`: exit 0
- `NODE_OPTIONS=--max-old-space-size=8192 npx tsc -p tsconfig.build.json --noEmit`: exit 0
- `eslint --max-warnings=0` on the six changed backend files: exit 0
- `npx vitest run src/components/security/AuditEvidenceDownloadWarning.test.tsx --maxWorkers=3`: `Tests  4 passed (4)`
- `eslint --max-warnings=0` on the three portal files: exit 0
- `node scripts/check-release-catalogue.mjs`: `release-catalogue: entries=102 failures=0 catalogue_unmapped_binding_total=3124 unmapped_new=0 ...`, exit 0
- `node scripts/check-tenancy-invariants.mjs`: exit 0
- Vacuous-test ratchet: `backend vacuous tests: 27 (baseline 27) over 54234 tests in 6578 files`, then `PASS`

Row proof (p5-credit-rows.py, title-based): spec 78 row-proven 12 before, 13 after.
Before was run on a `git archive HEAD` copy (clean tree); the after run is on this tree.
The row for FR-005 is now credited by the own-module describe title. Overall: 1551 -> 1552.

Mutation proof: not run. The task asked for one mutation and also said "No mutation proofs
(the CTO does them)". The CTO's instruction governs; the expected-fail run is left to the CTO.

## Not done / open

- Branch name: `fix/*` is a retired prefix under AGENTS.md (branch topology); the task named it, so the commit stays on it. Needs a rename or PR decision.
- The DENIED receipt carries no reason-code column; the reason code is in the log only. A `reason_code` column needs a new migration and the catalogue rebind (feature 78 STRUCT-CATALOGUE-REBIND).
- The portal warning is unmounted until an audit-export client and route are approved (FR-005 portal wizard, V1 disabled).
- Audit export stays disabled in FIRST_SCHOOL_PORTAL_V1; the global acceptance cells for FR-005 are PENDING in the register, so the row is not approvable.
- Canonical backend battery (`scripts/canonical-backend-verification.mjs`) not run; the checks above are the local ones the task listed.
