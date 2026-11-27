# Backend lint step 3: split2 F-small (files, audit, lms, queues, tvet, alumni-outcomes, institution-rules, domain-persistence, settings, tertiary, offline)

Branch `feature/split2-f-small-20261127`, based on `origin/dev` 586fbe8da6.
Each module has two commits: `refactor(<module>)` (split only; moved code is
character-identical apart from indentation and `this.x` becoming a parameter)
then `style(<module>)` (prettier on the listed files only). Caps: service 200,
`@Controller` file 150; target is at least 10 lines of headroom (service <= 190,
controller <= 140).

## Per-file line counts (`wc -l`)

| File (backend/src/) | Before | After split | After format | New sibling files |
|---|---:|---:|---:|---|
| files/api-file-issuance.controller.ts | 135 | 115 | 137 | files/api-file-issuance-routes.helper.ts, files/api-file-issuance.swagger.ts |
| files/files.controller.ts | 145 | 125 | 136 | files/files-routes.helper.ts |
| files/usage/files-cleanup.service.ts | 182 | 137 | 164 | files/usage/files-cleanup-purge.helper.ts |
| files/usage/files-usage.controller.ts | 132 | 108 | 135 | files/usage/files-usage-routes.helper.ts (`filesUseCaller` re-exported from the controller path) |
| audit/audit-export.service.ts | 191 | 130 | 188 | audit/audit-export-release.helper.ts |
| audit/audit-verify.service.ts | 161 | 130 | 181 | audit/audit-verify-custody.helper.ts |
| audit/security-audit.controller.ts | 142 | 112 | 140 | audit/security-audit-routes.helper.ts, audit/security-audit.swagger.ts |
| lms/video-recording/video-recording.controller.ts | 110 | 111 | 112 | lms/video-recording/video-recording.swagger.ts (swagger-only, CTO rule) |
| lms/video/lms-video-lessons.service.ts | 193 | 49 | 65 | lms/video/lms-video-lessons-schedule.helper.ts, lms/video/lms-video-lessons-access.helper.ts |
| queues/job-drain.service.ts | 200 | 170 | 187 | queues/job-drain-failure.helper.ts |
| queues/provisioning-attempt-reconciliation.service.ts | 200 | 164 | 180 | queues/provisioning-attempt-cleanup.helper.ts |
| tvet/tvet-placement-case.controller.ts | 112 | 101 | 133 | tvet/tvet-placement-case.swagger.ts (swagger-only) |
| tvet/tvet-placement-result-appeal.controller.ts | 148 | 130 | 138 | tvet/tvet-placement-result-appeal.swagger.ts (swagger-only) |
| alumni-outcomes/alumni-metrics.service.ts | 191 | 126 | 156 | alumni-outcomes/alumni-metrics-state.helper.ts |
| alumni-outcomes/alumni-regulator-submissions.service.ts | 176 | 127 | 148 | alumni-outcomes/alumni-regulator-correction.helper.ts |
| institution-rules/institution-rules-accreditors.controller.ts | 141 | 129 | 138 | institution-rules/institution-rules-accreditors.swagger.ts, institution-rules/institution-rules-accreditors-routes.helper.ts |
| institution-rules/institution-rules-programmes.controller.ts | 145 | 136 | 136 | institution-rules/institution-rules-programmes.swagger.ts (swagger-only) |
| domain-persistence/tenant-config-version.service.ts | 199 | 156 | 177 | domain-persistence/tenant-config-version-view.helper.ts |
| domain-persistence/tenant-platform-lifecycle.controller.ts | 123 | 122 | **141** | domain-persistence/tenant-platform-lifecycle.swagger.ts (swagger-only) |
| settings/country-profiles.controller.ts | 139 | 139 | 139 (untouched, unformatted) | none |
| tertiary/tertiary-admission-read.service.ts | 199 | 162 | 173 | tertiary/tertiary-admission-offer-read.helper.ts |
| offline/offline.controller.ts | 150 | 128 | 136 | offline/offline-pack-actions.helper.ts |

## Exceptions

- `settings/country-profiles.controller.ts` is **left untouched**. Every route
  body is already a one-line delegation, so the CTO rule permits only moving
  Swagger decorator arguments. A trial that moved every Swagger argument
  (including the `ApiHeader` constants) still formatted to 214 lines, over the
  150 cap, because the imports and the long route signatures dominate. Getting
  under the cap would need a change the rules forbid (composing decorators,
  splitting routes or moving non-Swagger code out of a delegation-only
  controller). The trial was reverted with `git show HEAD:... >`.
- `domain-persistence/tenant-platform-lifecycle.controller.ts` formats to 141
  lines: under the 150 cap but 9 lines of headroom, not 10. It is a
  delegation-only controller, so only Swagger arguments may move, and all
  method-level ones have moved. The remaining lines are imports, the
  `PROVISIONING_OPERATOR` constant with its documentation, and route
  signatures, which the rule does not allow to move.

## Behaviour-preservation notes

- Lines containing existing type casts (`as unknown as`) stay in their original
  files so that no added diff line contains a cast.
- Tenancy-baselined queries (`job_queue.count` in job-drain.service,
  `security_audit_events.count` in provisioning-attempt-reconciliation.service)
  stay in their files. `resolveScope` stays in tenant-config-version.service,
  where `common/validation/authority-field-denylist.ts` names it.
- One source-reading test changed: `files/file-reservation-intent.op-dedup.spec.ts`
  now reads `api-file-issuance-routes.helper.ts`, where `intentId: dto.intent_id`
  now lives. The assertion is unchanged.
- Renamed helper: `tenant-config-version.service` imports the moved `view` helper as
  `versionView`, because a local `const view` inside `put` would otherwise
  shadow it (tsc TS7022).
- One added type annotation: `CATALOGUE_OK: ApiResponseNoStatusOptions` in
  `tvet/tvet-placement-case.swagger.ts`. Without it, `[Dto]` widens to an array
  type and stops matching the decorator's tuple type.

## Jest (from `backend/`, `--maxWorkers=3`)

| Module | Before (untouched tree) | After split |
|---|---|---|
| files | 68 suites, 646 tests passed | 68 suites, 646 tests passed |
| audit | 63 suites, 420 tests passed | 63 suites, 420 tests passed |
| lms | 147 suites, 1210 tests passed | 147 suites, 1210 tests passed |
| queues | 68 suites, 513 tests passed | 68 suites, 513 tests passed |
| tvet | 114 suites, 1666 tests passed | 114 suites, 1666 tests passed |
| alumni-outcomes | 41 suites, 208 tests passed | 41 suites, 208 tests passed |
| institution-rules | 11 suites, 95 tests passed | 11 suites, 95 tests passed |
| domain-persistence | 17 suites, 156 tests passed | 17 suites, 156 tests passed |
| settings | 38 suites, 672 tests passed | untouched |
| tertiary | 73 suites, 705 tests passed | 73 suites, 705 tests passed |
| offline | 29 suites, 200 tests passed | 29 suites, 200 tests passed |
| 26 out-of-module specs that name a target file | 26 suites, 464 tests passed | 26 suites, 464 tests passed |

## End-of-job gates

- `NODE_OPTIONS=--max-old-space-size=8192 npx tsc -p tsconfig.build.json --noEmit`: exit 0, 0 errors.
- `node scripts/check-openapi-freshness.mjs`: `PASS: backend/openapi.json exactly matches a fresh deterministic export` (not regenerated).
- `npx jest src/common/validation --maxWorkers=3`: 15 suites, 346 tests passed.
- `npx prettier --check` on all 46 touched/created source files and the touched spec: all use Prettier code style.
- `python3 scripts/code-quality-subgates.py god-files`: `PASS: 7953 source files scanned with four per-tree floors`; none of these files reported.
- `python3 scripts/code-quality-subgates.py unbounded-queries`: PASS, zero unbounded.
- `node scripts/check-tenancy-invariants.mjs`: output identical to the untouched tree except the scanned-file count. It fails on dev too (identity-lifecycle catalogue).
- `node scripts/check-cross-surface-source-proofs.mjs`: output identical to the untouched tree. Its existing debt FAIL (4 rows outside these lanes) also occurs on dev.
- `node scripts/check-behavioural-proofs.mjs`: output identical, PASS.
- `npx eslint --max-warnings=0` on the 46 source files: 0 formatting errors. The 2
  remaining errors are on lines this change did not move:
  `@typescript-eslint/no-unnecessary-type-assertion` (files-cleanup.service.ts,
  the existing `as unknown as StorageRemoveListClient`) and
  `@typescript-eslint/unbound-method` (job-drain.service.ts,
  `JobDrainService.prototype.runJob`).
