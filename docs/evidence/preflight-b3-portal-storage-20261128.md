# Preflight section B, part 3: G5.2, G4.5, G4.6 (portal and storage)

Date: 2026-11-28. Clone: `w-preflight-b3-portal-storage-1128`, branch
`feature/batch34-preflight-a-gap2-gate56-20261128` (batch 34 tree, base
`ef4c19816d`). Repository assessment only: no release approval, no live
Supabase/Vercel probe, no owner signature. Status words follow the
`V1_PREFLIGHT_EVIDENCE.md` header: MET only when the whole row is proven.
Every result line below was printed by a command run in this job. Backend
jest results are diagnostic, not the canonical backend receipt.

## G5.2 / checklist 129: saved only with a server receipt; honest local-only loss

### Before (re-measured on this tree)

- The attendance commit panel had no in-flight state and no local-loss
  wording. `git show HEAD:apps/portal/src/pages/attendance/configured/CommitPanel.tsx | grep -c "phase === 'committing'\|only on this page"`
  printed `0`.
- The lost-response retry was already covered:
  `FR-017.configured-session-mark.test.tsx` line 160,
  `it('retries a lost response with the same intent', ...)`. That part of the
  gap was already closed and was not rebuilt. No test asserted the absence of
  a saved state before the 2xx, a 5xx outcome, or tab-loss behaviour.

### Built

- `apps/portal/src/pages/attendance/configured/CommitPanel.tsx`: while the
  commit is in flight the panel shows `commit-pending` ("Sending attendance.
  Not saved until the server confirms it."). While marks are uncommitted it
  shows `commit-unsaved-notice` ("Not saved yet: these marks are only on this
  page. Closing or reloading this tab, or losing this device, loses them.").
  This is the wording profile section 4 requires ("Unsaved form input on a
  device is lost when the device or tab is lost, and the UI says so").
- `apps/portal/src/tests/pages/attendance/g52-commit-receipt.test.tsx` (4
  tests): no saved state or effect id while the commit promise is pending,
  then the server receipt; a network drop with no response and a 502 each
  leave `commit-indeterminate` with no saved state and retry with the same
  intent; the page-local notice is shown; after a same-tab reload (unmount and
  re-render) the marks are gone (`0 of 2 learners marked`, commit disabled)
  and the next commit reuses the stored intent.

### Commands and result lines

- `pnpm --filter @brightpath/portal exec vitest run src/tests/pages/attendance/g52-commit-receipt.test.tsx src/tests/pages/attendance/FR-017.configured-session-mark.test.tsx --maxWorkers=3`
  printed `Tests  11 passed (11)`.
- Mutation: the success alert was also rendered for `phase === 'committing'`
  (an optimistic "saved"). The G5.2 run printed
  `× shows no saved state while the commit awaits its 2xx, then the server receipt 3671ms`
  and `Tests  1 failed | 3 passed (4)`. The file was then restored from its
  copy.
- Neighbour suites after the restore (a11y g56, FR-017, G5.4 roster drift and
  G5.2) printed `Tests  17 passed (17)`.
- `npx eslint --max-warnings=0` on both files printed `ESLINT_OK`.

### Proposed evidence cell (status PARTIAL)

> 2026-11-28 (b3): the portal attendance commit is now proven
> receipt-backed. `g52-commit-receipt.test.tsx` shows no saved state or
> effect id before the 2xx; a network drop and a 5xx stay indeterminate and
> retry the same intent; the new page-local notice states that a lost tab,
> reload or device loses uncommitted marks, and a same-tab reload comes back
> with no marks but the same intent. A mutation that showed success while the
> commit was in flight fails the suite (1 failed, 3 passed); after the
> restore, 4 pass. Still NOT_PROVEN: the same UI assertions for grades and
> finance (ENG); physical-device loss on the measured low-end Android device
> (OWNER device run).

### Gap list (G5.2 line): new wording

> - G5.2 (PARTIAL): attendance is proven (b3, `g52-commit-receipt.test.tsx`).
>   Grades and finance still have no UI assertion of acknowledgement, lost
>   response and tab loss. Closer: ENG, plus an OWNER device run for device
>   loss. Next: the same three vitest assertions for the grade draft or
>   submit flow and for the manual settlement flow.

## G4.5 / checklist 111: no portal upload path

### Before (re-measured on this tree)

- The server half is still green. Running
  `npx jest src/files/g45-upload-path-census.spec.ts src/files/g45-attach-requires-usable.spec.ts src/files/g45-server-chosen-path.spec.ts --maxWorkers=2`
  printed `Tests:       34 passed, 34 total`.
- `StudentPhotoUpload` and `DurableFileUpload` had no non-test importer:
  `git grep` printed
  `... non-test importers of StudentPhotoUpload/DurableFileUpload at HEAD: 0`.
- `UploadMaterialDialog` WAS reachable from V1 routes. That part of the gap
  was real, not just unproven. Three hosts imported it at HEAD:
  `CourseMaterialsTab.tsx:22` (`/library`), `CoursesManagement.tsx:11`
  (`/admin/courses`, `/principal/courses`, `/teacher/courses`) and
  `CourseMaterials.tsx:24` (`/teacher/course-materials`). Each one rendered
  an "Upload Material" control and mounted the dialog in every build.

### Built

- `apps/portal/src/lib/files/portal-upload-gate.ts`: a version-controlled
  release state `PORTAL_FILE_UPLOADS_RELEASE_STATE = "ABSENT"`
  (OWNER-FILE-001) with `portalFileUploadsInBuild()`. It follows the rule in
  `routes/release-profile-routes.ts`: only explicit `development` or `test`
  builds keep the controls, and any other mode is a release build.
- The three hosts render neither the upload control nor the dialog when the
  gate is closed. `MaterialsTable.onUploadClick` is now optional, so its
  empty-state "Upload your first material" button is gated as well.
- `apps/portal/src/tests/routes/g45-upload-components-unreachable.test.tsx`
  (10 tests):
  - a static and lazy import-graph walk from `src/main.tsx` reaches the route
    table and proves `StudentPhotoUpload` and `DurableFileUpload` are in no
    bundle module;
  - the only modules that mount an `UploadMaterialDialog` are exactly the
    three gated hosts, and each calls `portalFileUploadsInBuild()`;
  - each host rendered with `MODE=production` shows no upload control and
    mounts no dialog;
  - a test-mode control proves the assertion can see the dialog.

### Commands and result lines

- `pnpm --filter @brightpath/portal exec vitest run src/tests/routes/g45-upload-components-unreachable.test.tsx --maxWorkers=3`
  printed `Tests  10 passed (10)`.
- Mutation: with the state set to `"ENABLED"`, the run printed
  `× /admin/courses (CoursesManagement) shows no upload control and mounts no upload dialog 249ms`
  (and the same failure for the other two hosts) and
  `Tests  3 failed | 7 passed (10)`. The file was then restored.
- The existing host suites plus G4.5 (CourseMaterials, CoursesManagement,
  CourseMaterialsTab, its backend contract, g45) printed
  `Tests  20 passed (20)`. `MaterialsTable.test.tsx` printed
  `Tests  7 passed (7)`.
- `npx eslint --max-warnings=0` on the 6 changed portal files printed
  `ESLINT_OK`. Portal prettier could not run: `.prettierrc.json` needs
  `prettier-plugin-tailwindcss`, which is not installed (`[error] Cannot find
  package 'prettier-plugin-tailwindcss'`). The unchanged HEAD copy of a host
  file fails the same check.

### Proposed evidence cell (status PARTIAL)

> 2026-11-28 (b3): portal UI unreachability is proven and fixed. The
> re-measure found `UploadMaterialDialog` mounted by three V1-routed hosts
> (`/library`, `/{admin,principal,teacher}/courses`,
> `/teacher/course-materials`). A version-controlled release state
> (`lib/files/portal-upload-gate.ts`, ABSENT per OWNER-FILE-001) now removes
> the controls and dialogs from release builds.
> `g45-upload-components-unreachable.test.tsx` walks the import graph from
> `main.tsx`: `StudentPhotoUpload` and `DurableFileUpload` are in no bundle
> module, and only the three gated hosts mount an upload dialog. Each host
> rendered as a production build shows no upload control. Enabling the state
> fails 3 tests; after the restore, 10 pass. The server census is unchanged
> and passes (34 tests). Still NOT_PROVEN: a signed profile exclusion
> (OWNER-SIGNATURE); live bucket, policy and public-URL probes (OWNER-run
> environment); the API-FILE-AC-001/AC-003 lifecycle battery, which is
> needed only if uploads are enabled.

### Gap list (G4.5 line): new wording

> - G4.5 (PARTIAL): server rejection and portal UI unreachability are proven
>   (b3). Remaining: the signed exclusion and live bucket probes. Closer:
>   OWNER-SIGNATURE, plus an owner-run live probe.

## G4.6 / checklist 115: separate storage policies and honest signed-URL exposure

### Before (re-measured on this tree)

- No G4.6 spec existed (`g46 specs at HEAD~1: 0`). The G4.5 census already
  reached `POST /storage/signed-url` and `GET /storage/download`
  (`g45-upload-path-census.spec.ts:248`). There was no public-asset or
  read-path policy test, no generated-path test and no pin on signed-URL
  minters.

### Built

`backend/src/storage/g46-storage-exposure-policy.spec.ts` (41 tests). It
reflects real Nest route metadata and runs each route's declared refusal
guards with the shipped defaults only:

- **Public assets:** every catalogued bucket is private
  (`FILE_BUCKET_POLICIES`). The runtime sources that build a provider public
  URL (`.getPublicUrl(` or `putStorageObject(`) are pinned to
  `assignments/assignment-file-uploads.service.ts`,
  `common/storage-object.ts` and `content/documents-upload.service.ts`.
  Their four ingress routes are each refused in every runtime.
- **Private and generated reads:** every route under `/storage`, `/files` and
  `/issued-documents`, plus `GET /lms/materials/:id/download`, meets a
  route-layer V1 refusal in every runtime. That covers signed-url, download,
  content, read, issued-document generate, issue and content. The signed-URL
  service refuses every catalogued bucket except the legacy library bucket
  before any database or provider access.
- **Other modules:** eight byte- or URL-serving routes are refused with
  `RELEASE_AUTHORITY_UNAVAILABLE` in a release runtime that holds no admitted
  manifest: `GET /documents/:id/download`, `GET /lms/materials/:id/content`,
  `GET /grades/transcript-issuances/:id/download`,
  `GET /organization/billing/invoices/:id/download`,
  `GET /audit-logs/exports/:id/download`, `GET /exports/:id/content`,
  `POST /lms/offline/packs/:id/download` and
  `POST /privacy/rights-exports/redeem`.
- **Minter pin:** the runtime sources that call `createSignedUrl(` are pinned
  to nine classified files. A new minter fails the spec.

### Commands and result lines

- `npx jest src/storage/g46-storage-exposure-policy.spec.ts --maxWorkers=2`
  printed `Tests:       41 passed, 41 total`. Both the run before the
  commit and the restored run after the mutation printed this line.
- Mutation: with `@LegacyFilePath()` removed from `POST /storage/signed-url`,
  the run printed
  `● G4.6 storage exposure policy under FIRST_SCHOOL_PORTAL_V1 defaults › private and generated read paths › POST /storage/signed-url meets a route-layer V1 refusal in every runtime`
  and `Tests:       1 failed, 40 passed, 41 total`. The controller was
  restored (no diff).
- `npx eslint --max-warnings=0` printed `ESLINT_OK`, and prettier was
  applied. Only test code changed, so `tsc -p tsconfig.build.json` was not
  needed.

### Findings (not fixed here; product decisions)

- The eight routes in the "Other modules" list have no route-layer V1
  refusal. Only the blanket release-restricted guard refuses them, and only
  in a restricted runtime. In development or test, `GET /documents/:id/download`
  still mints a 3600 s signed URL (`content/document-download.helper.ts`).
  A per-route `ReleaseOperationDisabled` refusal would change behaviour that
  existing feature-79 specs rely on. ENG can add it once the owner confirms
  that OWNER-FILE-001 also covers these routes.
- `queues/processors/report.processor.ts` mints signed report-card URLs (a
  generated path) from a queue job. No route census covers jobs, so it is
  pinned but not proven disabled. OWNER-EXPORT-001 excludes report cards at
  launch.

### Proposed evidence cell (status PARTIAL)

> 2026-11-28 (b3): `backend/src/storage/g46-storage-exposure-policy.spec.ts`
> (41 tests) proves under the V1 defaults:
> - every bucket is private;
> - the public-URL publishers are pinned, and their 4 ingress routes are
>   refused;
> - every `/storage`, `/files` and `/issued-documents` route (private and
>   generated reads, signed-url, issued-document content) and
>   `GET /lms/materials/:id/download` are refused at the route layer in
>   every runtime;
> - 8 other byte-serving routes are refused in a release runtime with no
>   admitted manifest;
> - the 9 signed-URL minter sources are pinned.
>
> Removing the signed-url route's refusal fails the spec; after the restore,
> 41 pass. Still NOT_PROVEN: a signed exclusion or bounded-exposure
> acceptance (OWNER-SIGNATURE); a route-layer refusal for those 8 routes and
> a disabled proof for the report-card job (ENG, after the owner confirms
> scope); live bucket and public-URL probes (owner-run environment).

### Gap list (G4.6 line): new wording

> - G4.6 (PARTIAL): public-asset, private/generated read-path and minter
>   census specs exist (b3, `g46-storage-exposure-policy.spec.ts`).
>   Remaining: the signed exclusions (OWNER-SIGNATURE); a route-layer V1
>   refusal for the 8 blanket-only byte routes and for the report-card job
>   (ENG, after owner scope). Next: decide whether OWNER-FILE-001 covers
>   `/documents/:id/download` and the other 7 routes, then mark them
>   `ReleaseOperationDisabled`.

## Not mine to close

- Signed profile exclusions for G4.5 and G4.6, and acceptance of any
  bounded signed-URL exposure (owner signature).
- Live bucket, policy and public-URL probes (owner-run environment).
- Physical-device loss on the measured low-end Android device for G5.2
  (owner device).
