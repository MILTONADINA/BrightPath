# SEC-014 round 3 — persistent promoted-only storage reads

Scope: INV-AUTHZ-055, INV-VERIFY-013, API-FILE-AC-003 and feature 26 FR-014.
This is local implementation/diagnostic evidence, not canonical finding closure,
graph admission, release activation or a live-system receipt.

## Requirements and implementation

- Port the lifecycle admission and HTTP refusal-opacity tests from `ffe12e8a50`.
  Read the CURRENT undeleted `file_records` row with tenant and school predicates;
  lifecycle must be `USABLE`, custody must be `USABLE` or `ATTACHED`. An unknown
  value or NULL is not permission. Shared-resource reads additionally bind the
  CURRENT file record to the resource's school, even for multi-school callers.
- A consumed upload reservation remains ownership evidence after its upload
  window expires. Neither persistent read resolver predicates `expires_at`.
  Unconfirmed, foreign and absent reservations retain the same opaque 404.
  Confirmation/issuance expiry checks are unchanged.
- Both proxy operations resolve `signedReadTarget(record)`, validate its tenant
  key, and address the private `file-promoted` bucket. Missing promotion or
  digest integrity refuses before provider access. A legacy `promoted_path`
  alone cannot fall back to the mutable `uploads` bucket.
- Preserve the portal's upload-to-read path: the older quarantine scanner now
  creates a write-once copy in `file-promoted`, reads/scans that exact copy, and
  publishes promoted reference/digest evidence and USABLE custody together with
  the USABLE lifecycle transition. It still requires an injected approved
  scanner; no scanner or release profile was enabled by this change.

## Schema state coverage

The lifecycle CHECK in
`supabase/migrations/20261110124401_54_file_lifecycle_issued_documents.sql`
names RESERVED, QUARANTINED, SCAN_PENDING, USABLE, REJECTED, EXPIRED,
CLEANUP_PENDING, PURGED and CONFLICT. Only USABLE is readable. The custody CHECK
in `20261110124531_02_file_custody_scope.sql` names CONFIRMED, QUARANTINED,
USABLE, ATTACHED, REJECTED, CLEANUP and PURGED (plus NULL). Only USABLE and
ATTACHED are readable. Tests also deny legacy DELETED, RESERVED custody,
unknown text and NULL. Lifecycle-negative fixtures carry valid custody and
promotion evidence; custody-negative fixtures carry a valid lifecycle and
promotion evidence, so one failed dimension cannot mask the other.

## Sibling sweep

- `FilesStorageService.getSignedDownloadUrl`: removed the uploads default and
  refuse an explicit non-promoted bucket. Its production callers are guarded
  file reads and fresh message-attachment reads; the latter already resolves
  a digest-bound promoted target.
- `signedReadTarget`: removed the legacy uploads/promoted-path fallback.
- `content/document-download.helper.ts`: stored uploads URLs are refused before
  a disclosure receipt or provider call. The legacy documents upload-file
  operation has no promoted file identity; it no longer mints an uploads read
  capability, answers FILE.LIFECYCLE.NOT_USABLE and compensates its staged object.
  Existing receipt-order, access, MIME/filename and cleanup assertions remain.
- The signed-URL source census no longer lists the documents upload service:
  that source has no signing call, rather than being an exception to the census.
- Report-card signing uses `report-cards`, file usage reads use `file-quarantine`,
  and the current content streaming route receives verified promoted bytes from
  `FilePromotedReadService` before entering the chunk revalidation gate. Internal
  staging reads in confirmation/hash verification and promotion are not client
  reads and remain necessary. Upload reservation expiry remains on issuance,
  confirmation and evidence attachment, not persistent byte reads.
- `purgeExpiredFileObjects` documents that it is legacy and unreferenced by a
  route; durable cleanup and the required backfill remain separately governed.
  No retention policy, migration, storage provisioning or production action was
  changed or exercised.

## Portal read flow

The portal upload hook validates an online file, requests a backend upload reservation, PUTs bytes only to that exact one-purpose capability, and confirms by intent id without retaining a storage capability. Confirmation is quarantine, not read permission; an authorized scanner must produce the immutable promoted copy and publish its usable state. ResourceLibrary requests reads with sharedResourceId and fileIndex through lib/api/storage.ts and backendApi, never by caller bucket/path; useFileUpload.downloadFile uses the byte proxy with the same reference contract. The backend checks library publication/draft grants, tenant/school scope, confirmed reservation ownership independent of upload expiry, and the CURRENT file's lifecycle/custody/promotion evidence. Both download and signed URL select the same file-promoted object; signed URLs remain download-only with the existing at-most-300-second storage TTL. Missing or non-servable records produce opaque 404s before storage access. These are fixture-backed backend integration and portal unit checks, not a live/browser end-to-end release claim.

## Existing assertions restated for the secure contract

- `backend/src/storage/storage.service.spec.ts:75`: uploads/staging key ->
  file-promoted/promoted key; download disposition and TTL assertions retained.
- `backend/src/storage/storage-files.service.spec.ts:144`: uploads/staging key ->
  file-promoted/promoted key; byte, safe MIME and DoS assertions retained.
- `backend/src/storage/storage-object-scope.INV-AUTHZ-055.spec.ts:340`: expired,
  confirmed reservation 404 -> admitted only with a current usable promoted
  record; both unconfirmed cases and all scope/path refusals retained.
- `backend/src/storage/storage-shared-resource.INV-AUTHZ-055.spec.ts:191`:
  expired/equality-boundary confirmed ownership 404 -> readable promoted file;
  unknown-resource checks remain in both expiry cases. Provider bucket/key
  assertions now name file-promoted and the resolved immutable key.
- `backend/src/storage/storage-read-opacity.http.spec.ts:170`: granted draft
  uploads/staging read -> promoted read; canonical draft/absent opacity retained.
- `backend/src/files/file-lifecycle-policy.helper.spec.ts:119`: arbitrary
  quarantine-bucket signing fixture -> legitimate file-promoted signing fixture;
  exact lifetime and provider-refusal assertions retained.
- `backend/src/content/documents-upload.service.spec.ts:94`: successful staging
  signed-URL response -> typed unusable refusal, no signature, staged-object
  compensation; tenant-prefixed key and sanitized filename assertions retained.
  Its provider-signing-failure cases now assert the same pre-signing refusal.
- `backend/src/content/documents-manager.service.spec.ts:285`: uploads provider
  target -> legitimate file-promoted target. Related content controller,
  disclosure-receipt and school-scope fixtures now use that promoted bucket.
  Their existing authority and receipt-order assertions remain unchanged.

Missing CURRENT-record delegates/promotion evidence were added to storage
fixtures. Scanner fixtures were given write-once promoted uploads; the existing
provider-failure probe injects the same error at the new upload boundary rather
than an unused same-bucket copy method. No assertion was deleted or suppressed.

## Verification receipts and limitations

Restored diagnostics: 101 storage/files/content and related custody suites,
1289 tests, zero skipped. A parallel run passed but emitted a forced-worker-exit
warning; the subsequent `--detectOpenHandles` run exited 0 with the same passing
counts and an empty openHandles result. This records non-reproduction, not a
guessed cause for the earlier worker warning. The portal library/upload tests
passed across four files (23 tests). Backend build type checking, changed-source
ESLint with zero allowed warnings, deterministic OpenAPI freshness, spec
traceability, tenancy invariants, OpenAPI breaking-change checks and response
schema checks each exited 0 in this session. Changed services remain below the
200-line cap (191, 181 and 178 lines respectively).

Diagnostics are retained in ignored `backend/coverage/sec014-r3/` logs.
All Jest invocations name explicit paths and use maxWorkers=3. Portal Vitest
uses maxWorkers=3. No whole-backend Jest run was executed: worker rule 7 forbids
it and assigns it to the canonical runner, while task item 6 asks for a raw
whole-suite run with maxWorkers=4, which also conflicts with the worker cap.
That whole-backend/canonical receipt remains an orchestrator prerequisite.

The three deliberate mutations were restored after their expected failing runs:

- Remove custody admission: 32 failing non-servable-custody cases.
- Reinstate upload expiry in both persistent read resolvers: 8 failing old-file
  persistence cases (hour/year, both references and both operations).
- Replace promoted target resolution with uploads/staging: 4 failing same-target
  and staging-replacement cases.

The final report binds restored passing diagnostics, backend type checking,
portal tests, OpenAPI freshness and contract/tenancy gates to actual session
command output. No DTO changed; no generated client or OpenAPI document was
hand-edited. The merge preserves dev's newer invariants and both independently
removed tenancy-debt rows; the merged exact debt pin shrinks to their 303-row
union, without adding an exception or weakening a threshold.
