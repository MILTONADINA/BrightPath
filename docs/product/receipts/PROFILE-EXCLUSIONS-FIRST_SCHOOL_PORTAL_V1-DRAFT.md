# PROFILE-EXCLUSIONS receipt draft: FIRST_SCHOOL_PORTAL_V1 (file, signed-URL and export exclusions)

Status: DRAFT — NOT SIGNED
Signer (if signed): Milton Adina (accountable owner, OWNER-FILE-001 and OWNER-EXPORT-001)
Signature: none. This draft approves nothing and enables nothing. It exists so the owner can decide the exclusions below. The owner makes the decision in an owner-authored signed commit or PR approval.
Closes: preflight G4.5 and G4.6 `to_close` items in `docs/evidence/preflight-v1-rows-20261129.json` only after the owner signs and the probes in section 5 run on staging. Today both rows stay PARTIAL.
Base: dev 62479e1f99. Drafted 2026-11-30 by a worker session.

## 1. Exclusions the V1 profile relies on

Each row: what is off, why (decision), the check that enforces it today, and what would turn it on. Enforcement cites file:line in this repo at the base commit. Items marked GAP are not enforced and need an owner decision.

E1. Browser uploads and private file operations (BP-FILE-RESERVE-001, -CONFIRM-001, -SCAN-001, -READ-001, -ATTACH-001, -CLEANUP-001, -TRANSFER-001; roster CSV upload).
- Why: K14 record decides "No private file operations in release 1" (docs/product/owner-decisions/OWNER_DECISIONS_2026-10-07.K14-EXTRACT.md:311). Profile row C (docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1.md:162) and limits (:318). OWNER-FILE-001.md:7 still reads "Status | OPEN" (conflict, see section 4).
- Enforced by: backend file issuance admits no operation (backend/src/files/file-issuance-admission.guard.ts:29-40, empty set, 404 RELEASE.OPERATION.DISABLED); global ReleaseAdmissionGuard refuses disabled operations first (backend/src/common/guards/release-admission.guard.ts:86-93, app.module.ts:421). Portal: PORTAL_FILE_UPLOADS_RELEASE_STATE = "ABSENT" (apps/portal/src/lib/files/portal-upload-gate.ts:15, 20-25). Tests: backend/src/files/g45-attach-requires-usable.spec.ts, g45-server-chosen-path.spec.ts, g45-upload-path-census.spec.ts; apps/portal/src/tests/routes/g45-upload-components-unreachable.test.tsx (the census walks the import graph from main.tsx).
- Turn on: OWNER-FILE-001 option C (roster CSV) needs the onboarding row, D3-FILE ingestion and a named scanner policy, as a later profile (K14:311; OWNER-FILE-001.md:32).

E2. Private signed-URL minting (POST /storage/signed-url).
- Why: K14 record: exports, files and downloads stay disabled (K14:311); signed URLs are only allowed under bounded exposure (PREFLIGHT_CHECKLIST.md:115-118). Preflight G4.6 requires any enabled signed URL to have explicit exposure acceptance (preflight-v1-rows-20261129.json, G4.6 to_close).
- Enforced by: route is in the storage controller (backend/src/storage/storage.controller.ts:110). In a deployed or restricted runtime the global ReleaseAdmissionGuard refuses it (backend/src/common/guards/release-admission.guard.ts:95 returns true only for explicit development/test; :127 throws the authority-unavailable refusal; app.module.ts:421). Service allows only bucket shared-resources (backend/src/storage/storage.service.ts:13) and caps TTL at 3600 s (:16). Test: backend/src/storage/g46-storage-exposure-policy.spec.ts:386-403 (service rejects every catalogued bucket except shared-resources), :419-424 (minter census), :362-384 (read paths refused).
- GAP-A: in dev/test the route is not refused (release-admission.guard.ts:95). In deployed runtimes the only stop for shared-resources signing is that guard; no test checks the bucket-level exposure itself. Portal caller: apps/portal/src/lib/api/storage.ts:61; the only caller found, apps/portal/src/pages/ResourceLibrary.tsx:48, 83, is imported by no route (grep, this session).
- Turn on: owner exposure acceptance for a bounded signed-URL window, the G-23 eTag check and the AC-008 suite (K14:470 and :398 for export bytes).

E3. Public URLs for any object (public assets, public-URL ingress).
- Why: buckets are catalogued private (FILE_BUCKET_POLICIES, backend/src/files/file-bucket-policy.helper.ts:11-14, every isPublic false). No owner decision for public assets was found in the files read; the profile does not name one.
- Enforced by: g46-storage-exposure-policy.spec.ts:335-343 (every bucket private), :345-349 (pins every getPublicUrl caller), :351-358 (every public-URL ingress refused). Legacy upload is always refused: backend/src/storage/storage.controller.ts:63-66 (403 STORAGE.TRANSFER.LEGACY_UPLOAD_DISABLED).
- Turn on: a new owner decision and a public-asset policy. None is in this profile.

E4. Server exports and export retrieval (BP-EXPORT-GENERATE-001, BP-EXPORT-RETRIEVE-001, BP-FIN-EXPORT-001, BP-EXPORT-DOWNLOAD-001; report cards, both issue and reissue).
- Why: OWNER-EXPORT-001.md:29 (option A, no exports at launch); :40 ("Export generation and retrieval stay disabled"); profile rows at FIRST_SCHOOL_PORTAL_V1.md:153-154.
- Enforced by: global ReleaseAdmissionGuard (app.module.ts:421) on the cohort export controller (backend/src/export/api-cohort-export.controller.ts:58-59, @Controller('exports') and guards, no per-route release decorator found) and the lifecycle GET /exports/:id/content (backend/src/export/api-cohort-export-lifecycle.controller.ts:114). Test: g46-storage-exposure-policy.spec.ts:406-416 (refused with RELEASE_AUTHORITY_UNAVAILABLE in a release runtime). Same caveat as E2: the refusal applies only to deployed or restricted runtimes.
- Turn on: OWNER-EXPORT-001 option B or C, with row, limit, expiry and audit decisions; or the F12 increment (K14:390, 470), with its own LB-06 cells and PROFILE receipt.

E5. Client-side spreadsheet export of loaded rows (attendance and financial report downloads). GAP-B.
- Why: OWNER-EXPORT-001.md:8 lists "CSV or spreadsheet exports" as downloadable artifacts; the decision is no exports (E4).
- Current behaviour: exportToExcel (apps/portal/src/lib/excel-utils.ts:43-57) builds and downloads a workbook in the browser unless VITE_FF_COHORT_EXPORTS is exactly "true" (apps/portal/src/lib/cohort-exports/flag.ts:13-16). A repo-wide grep (excluding tests, node_modules and build output) found no tracked config that sets that flag. Environment files were excluded from the search and not read (secrets rule), so the deployed value is unverified. Reachable path: /reports (apps/portal/src/routes/shared.routes.tsx:118) renders FinancialReportCard (apps/portal/src/components/reports/FinancialReportCard.tsx:121) and AttendanceReportCard (:104). /reports is not in PORTAL_RELEASE_PROFILE_ROUTES, so portalRouteInBuild keeps it (apps/portal/src/routes/release-profile-routes.ts:121-130). AttendanceReportsTab (apps/portal/src/components/attendance/AttendanceReportsTab.tsx:83) is imported by pages/Attendance.tsx; that page's routing was not confirmed.
- Enforced by: no release-profile test found for this path. The server refusal (E4) does not cover a browser-built file.
- Turn on or close: owner decides either to route /reports and the attendance report path to ABSENT, or to accept browser-built exports for named data classes. This is not closed by this draft.

E6. Unrouted modules that call export or signed-URL code. GAP-C.
- apps/portal/src/pages/CSVManagement.tsx (CSVExportButton, excel export) and apps/portal/src/pages/ResourceLibrary.tsx (signed URLs for shared-resources) are imported by no route (grep, this session). They are not checked by the release-bundle walk; that walk covers upload components only (g45-upload-components-unreachable.test.tsx).
- Turn on: nothing to turn on. A test or ABSENT entry is needed if either module is ever routed.

E7. Admin exchange exports (/reports/exchange, apps/portal/src/routes/admin.routes.tsx:260; apps/portal/src/pages/exchange/ExportsAndSubmissions.tsx). Not in the profile table, so it stays in the build. Its server calls were not traced in this draft. Open question (section 4).

## 2. What the owner would be accepting (plain lines)

1. No browser file upload and no file download in V1. The roster enters by typed or pasted entry (BP-LEARNER-ONBOARD-001 and -BATCH-001), with no file.
2. Deployed runtimes refuse signed-URL minting, export generation and export retrieval. Local development and test runtimes do not.
3. If a signed URL is ever enabled, it lives up to 3600 seconds, and bytes already downloaded cannot be revoked.
4. Code can still sign shared-resources objects; in deployed runtimes only the global guard stops it.
5. Spreadsheets built in the browser from loaded rows (/reports) are NOT stopped by this exclusion until GAP-B is closed.
6. No live bucket, public-URL or disabled-path probe has run, so G4.5 and G4.6 stay PARTIAL.
7. Exit return and deletion by export are not in V1; the agreement promises outcomes only (K14:470).
8. Turning any row on needs its own review and profile increment; nothing here is pre-authorized.

## 3. File hashes (sha256, base commit 62479e1f99, working tree clean at drafting)

1661e8e9acd0cbc1003ce580a7100bf51bd12424a767b466f44e1a82fb072d37  docs/architecture/PREFLIGHT_CHECKLIST.md
6a2414bf76c694faa8c95978d259c6d25b576bf264ac00f1b58fba2ae01dfc76  docs/evidence/preflight-v1-rows-20261129.json
13083608e88536ef6215a465401a6d8e87776095a6f16d914d023b5b87bbf786  docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1.md
73485cff4369457714751da7c4163d3f87a46fb1e23fc473b62b1290e17380ab  docs/product/owner-decisions/OWNER-FILE-001.md
265673de85d5074448b40db9f219a977a7cdfb96f42aa197668c884ec019ed41  docs/product/owner-decisions/OWNER-EXPORT-001.md
9e2b0a75345ba516d0f2fda6485ceebc72b207c862d2e044edf6e260c12851bb  docs/product/owner-decisions/OWNER_DECISIONS_2026-10-07.K14-EXTRACT.md
1b67e1ae421c577c2795d9f84ae3c9702951728e29878f7a86f05f051f51cdb3  backend/src/storage/storage.service.ts
f8687e6482180f33b960fcf5c0526419a91d1c18fb05b5d06d212b336abb53d5  backend/src/storage/storage.controller.ts
551fc3e171adafc06f22a50bee26b0530e089950419cacd719fa7826e186e236  backend/src/storage/g46-storage-exposure-policy.spec.ts
1df40d28dd1f653a34ba816c6973ee2e6836e4e3f90b10d6cd743cf162cab234  backend/src/files/g45-attach-requires-usable.spec.ts
5f13df3942a4e19c5841967a5af0f2e97e6ef6083b4a2e372437452035a85c80  backend/src/files/g45-server-chosen-path.spec.ts
fb8d362e485b6ef2a0f8ce08e15e76a8fc43eb8f985a2b0ce375e904c1b936d0  backend/src/files/g45-upload-path-census.spec.ts
d86c8bad16e32bd887ffeee3796084cdcec1d2ed6f5aece34ec79f5a76a0735a  backend/src/files/file-bucket-policy.helper.ts
b1d966b081c451b382342c50d4a8d345be82ffb19b20b39bad47fd33fe6f425a  backend/src/files/file-issuance-admission.guard.ts
fe9f803d598d9fa2ee6907d50550b5def0a475638cb33c0778822bd065390a98  backend/src/common/guards/release-admission.guard.ts
659b32e527bd59ed7d519823b6fa3766e6a2fb23eee4278db95af1c3b05765f8  backend/src/app.module.ts
7146e8d7cd0f5473311281321ae641230c667dfd550588b4e4314c93b1dd0d2c  backend/src/export/api-cohort-export.controller.ts
b5d27beace9c49fb4413908651fcf2af337534b4d1ee583dc974301e91b2bed1  apps/portal/src/lib/files/portal-upload-gate.ts
1c6d00cb921eb6be5596302bca73cb047b9f891408a9bfa027cae5025a35a274  apps/portal/src/tests/routes/g45-upload-components-unreachable.test.tsx
414c814d073afd0fd7e5dca08913b3ec1266db7ba46eb6dd467a99805905dc0b  apps/portal/src/lib/excel-utils.ts
59b7985eed0076ec9a39036130e3f74846cfba25ffa9e67a9f433d025e1276e9  apps/portal/src/lib/cohort-exports/flag.ts
dc2f0d6c12012d8d8c5672b4bd6aadaf0ea2e8e2eb57dd212e672139200245bd  apps/portal/src/routes/release-profile-routes.ts
41af4875e93763ee996188913c5c81ae53c3738da895ae31613de3743176c201  apps/portal/src/components/attendance/AttendanceReportsTab.tsx

## 4. Open questions for the owner

- OWNER-FILE-001.md says "Status | OPEN"; the K14 record says "DECIDED, AMENDED by J-C09". Which is the owner's current status?
- GAP-B (E5): close with a route change or an explicit acceptance of browser-built exports?
- GAP-A (E2): accept shared-resources signing behind the deployed-runtime guard, or require a bucket-level refusal and test?
- E7: what do the /reports/exchange server calls do in a deployed runtime? Not traced.

## 5. Probes G4.5 and G4.6 still require on a staging stack (NOT RUN)

Nothing below was run. Set the variables from the staging environment yourself, from your own secret store. Do not paste tokens into this file or into logs. Use a fresh `mktemp -d` directory for any output.

Bucket policy: every bucket must be private.
  curl -sS "$STAGING_SUPABASE_URL/storage/v1/bucket" -H "Authorization: Bearer $STAGING_OPERATOR_TOKEN" | jq '.[] | {name, public}'
  Expect: public false for every name in backend/src/files/file-bucket-policy.helper.ts (grep -o "name: '[^']*'" to list them).

Public URL: a private bucket object must not be fetched anonymously.
  for b in $(grep -o "name: '[^']*'" backend/src/files/file-bucket-policy.helper.ts | sed "s/name: '//;s/'//"); do curl -sS -o /dev/null -w "$b %{http_code}\n" "$STAGING_SUPABASE_URL/storage/v1/object/public/$b/probe-object"; done
  Expect: no 200 for any bucket.

Disabled upload path: legacy upload and upload issuance refused.
  curl -sS -w "\n%{http_code}\n" -X POST "$STAGING_API_BASE/storage/upload" -H "Authorization: Bearer $STAGING_TEST_TOKEN"
  Expect: 403 STORAGE.TRANSFER.LEGACY_UPLOAD_DISABLED.

Disabled signed-URL path: minting refused in a deployed runtime.
  curl -sS -w "\n%{http_code}\n" -X POST "$STAGING_API_BASE/storage/signed-url" -H "Authorization: Bearer $STAGING_TEST_TOKEN" -H "Content-Type: application/json" -d '{"bucket":"shared-resources","path":"probe-object"}'
  Expect: refusal, never 200. Record the error code.

Disabled export path: export content refused.
  curl -sS -w "\n%{http_code}\n" "$STAGING_API_BASE/exports/probe-id/content" -H "Authorization: Bearer $STAGING_TEST_TOKEN"
  Expect: refusal, never 200.

Disabled file-read path: file content refused.
  curl -sS -w "\n%{http_code}\n" "$STAGING_API_BASE/files/probe-id/content" -H "Authorization: Bearer $STAGING_TEST_TOKEN"
  Expect: refusal, never 200.

## 6. Owner block (blank)

Owner decision per exclusion (E1 to E7): ____________________________
Accepted GAP-A / GAP-B / GAP-C (circle one each): accept / close
Owner name: ____________________________
Signature (owner-authored signed commit or PR approval): ____________________________
Date (UTC): ____________________________
