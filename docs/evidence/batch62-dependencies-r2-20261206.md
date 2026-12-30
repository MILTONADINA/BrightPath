# Batch 62 dependency assembly, round 2

Base: dev 744c0648c6. This implements the assigned CTO split-group ruling,
not either original group wholesale. Local checks do not establish canonical
full-suite, release, deployment or production approval.

## Assembly and provenance review

Started from dev's manifests/locks; selectively applied Dependabot ranges and
regenerated locks. The pinned workspace tool is pnpm 9.15.4:
`pnpm install --lockfile-only --prefer-offline --ignore-scripts` (exit 0).
Backend's independent npm lock was regenerated using
`npm install --package-lock-only --ignore-scripts --prefer-online --registry=https://registry.npmjs.org --workspaces=false --include-workspace-root=false --no-audit --no-fund` (exit 0).
The first prefer-offline npm attempt failed with
`npm error notarget No matching version found for axios@1.22.0.`;
explicit online registry lookup and regeneration succeeded.

Advanced both root override projections with axios, nodemailer, joi and next so
pins actually admit the intended update. Added cross-spawn 7.1.0 -> 7.1.1 as the
minimal fix for the observed baseline HIGH advisory; it was not named in PR 859.
No exception, floor, threshold or baseline was changed.

Registry `_npmUser.name` and install lifecycle keys were compared for actual
resolved versions, not manifest lower bounds. Proposals with publisher changes
were removed, and locks regenerated again from dev. New packages have no prior
publisher to compare; their lifecycle metadata was inspected.

The generic `GitHub Actions` label is not sufficient publisher identity.
Registry-served SLSA provenance and certificate workflow identities were also
compared. Raw OIDC configuration IDs and certificate URIs are retained without
rewriting them. Version tags/reusable-workflow commit refs are build inputs;
publisher comparison uses the certificate workflow source plus the SLSA source
repository/workflow path. This caught Anthropic's workflow change and Prisma's
repository change, which a username-only check missed. Both were excluded and
the locks regenerated from dev. The final accepted candidates returned
`FINAL_ATTESTED_PUBLISHER_CHANGES=` and
`FINAL_ATTESTATION_COMPARISONS=40`, with
`FINAL_PUBLISHER_ATTESTATION_REVIEW_EXIT=0`.
This compares the provenance served by the registry; it is not a claim of an
independent Sigstore signature/transparency verification.

Review command:
`BP62_DIR=/Users/milto/.hermes/cache/scratch/brightpath-b62-r2.j0ewUr PYTHONDONTWRITEBYTECODE=1 python3 /Users/milto/.hermes/cache/scratch/b62-resolved-review.py`

Evidence: `RESOLVED_REVIEW rows=62 metadata_pairs=63 findings=0` (exit 0).
An additional importer/snapshot dependency-edge major comparison returned
`PNPM_EDGE_MAJOR_CHANGES=[]` and `EDGE_MAJOR_REVIEW_EXIT=0`.

## Applied resolved-version table

Union of exact versions in pnpm-lock.yaml and backend/package-lock.json.
Comma-separated values are coexisting versions, not ranges. A disappearing
duplicate is included even if another lock already contained its replacement.
Direct means declared by a workspace manifest. Runtime means conservatively
reachable through a production dependency closure; known compiler/platform
binaries are build-only. This does not claim every package is invoked by an
enabled application journey.

Package | Before | After | Relationship | Use
--- | --- | --- | --- | ---
@axe-core/react | 4.13.0 | 4.14.1 | direct | runtime
@mui/x-data-grid | 8.29.3 | 8.29.6 | direct | runtime
@nestjs/common | 11.2.7 | 11.2.12 | direct | runtime
@nestjs/core | 11.2.7 | 11.2.12 | direct | runtime
@nestjs/platform-express | 11.2.7 | 11.2.12 | direct | runtime
@nestjs/throttler | 6.7.1 | 6.8.0 | direct | runtime
@next/env | 16.4.5 | 16.5.0 | transitive | runtime
@next/safe-image-optimization | (absent) | 0.0.5 | transitive | runtime
@next/safe-image-optimization-darwin-arm64 | (absent) | 0.0.5 | transitive | runtime
@next/safe-image-optimization-darwin-x64 | (absent) | 0.0.5 | transitive | runtime
@next/safe-image-optimization-freebsd-wasm | (absent) | 0.0.5 | transitive | runtime
@next/safe-image-optimization-linux-arm64-gnu | (absent) | 0.0.5 | transitive | runtime
@next/safe-image-optimization-linux-arm64-musl | (absent) | 0.0.5 | transitive | runtime
@next/safe-image-optimization-linux-riscv64-gnu | (absent) | 0.0.5 | transitive | runtime
@next/safe-image-optimization-linux-x64-gnu | (absent) | 0.0.5 | transitive | runtime
@next/safe-image-optimization-linux-x64-musl | (absent) | 0.0.5 | transitive | runtime
@next/safe-image-optimization-webcontainers-wasm | (absent) | 0.0.5 | transitive | runtime
@next/safe-image-optimization-win32-arm64-msvc | (absent) | 0.0.5 | transitive | runtime
@next/safe-image-optimization-win32-x64-msvc | (absent) | 0.0.5 | transitive | runtime
@next/swc-darwin-arm64 | 16.4.5 | 16.5.0 | transitive | build-only
@next/swc-darwin-x64 | 16.4.5 | 16.5.0 | transitive | build-only
@next/swc-linux-arm64-gnu | 16.4.5 | 16.5.0 | transitive | build-only
@next/swc-linux-arm64-musl | 16.4.5 | 16.5.0 | transitive | build-only
@next/swc-linux-x64-gnu | 16.4.5 | 16.5.0 | transitive | build-only
@next/swc-linux-x64-musl | 16.4.5 | 16.5.0 | transitive | build-only
@next/swc-win32-arm64-msvc | 16.4.5 | 16.5.0 | transitive | build-only
@next/swc-win32-x64-msvc | 16.4.5 | 16.5.0 | transitive | build-only
@noble/hashes | 1.8.0, 2.4.0 | 1.8.0, 2.4.0, 2.5.0 | transitive | runtime
@otplib/core | 13.5.0 | 13.6.0 | transitive | runtime
@otplib/hotp | 13.5.0 | 13.6.0 | transitive | runtime
@otplib/plugin-base32-scure | 13.5.0 | 13.6.0 | transitive | runtime
@otplib/plugin-crypto-noble | 13.5.0 | 13.6.0 | transitive | runtime
@otplib/totp | 13.5.0 | 13.6.0 | transitive | runtime
@otplib/uri | 13.5.0 | 13.6.0 | transitive | runtime
@reduxjs/toolkit | 2.13.0 | 2.16.0 | direct | runtime
@rollup/rollup-linux-arm64-gnu | 4.64.6 | 4.64.6, 4.70.0 | direct | build-only
@rollup/rollup-linux-x64-gnu | 4.64.6 | 4.64.6, 4.70.0 | direct | build-only
@supabase/auth-js | 2.117.3 | 2.120.0 | transitive | runtime
@supabase/functions-js | 2.117.3 | 2.120.0 | transitive | runtime
@supabase/postgrest-js | 2.117.3 | 2.120.0 | transitive | runtime
@supabase/realtime-js | 2.117.3 | 2.120.0 | transitive | runtime
@supabase/storage-js | 2.117.3 | 2.120.0 | transitive | runtime
@supabase/supabase-js | 2.117.3 | 2.120.0 | direct | runtime
@swc/core-linux-x64-gnu | 1.16.18 | 1.16.18, 1.16.22 | direct | build-only
@swc/helpers | 0.5.23 | 0.5.23, 0.5.24 | transitive | runtime
@tanstack/query-core | 5.104.2 | 5.108.4 | transitive | runtime
@tanstack/react-query | 5.104.2 | 5.108.4 | direct | runtime
axe-core | 4.9.1, 4.13.0, 4.14.0 | 4.9.1, 4.14.0, 4.14.1 | transitive | runtime
axios | 1.20.0 | 1.22.0 | direct | runtime
cross-spawn | 7.1.0 | 7.1.1 | transitive | runtime
i18next-browser-languagedetector | 8.2.1 | 8.3.1 | direct | runtime
immer | 11.1.21 | 11.1.21, 11.2.14 | transitive | runtime
joi | 18.3.1 | 18.3.2 | direct | runtime
jspdf-autotable | 5.0.8 | 5.0.9 | direct | runtime
next | 16.4.5 | 16.5.0 | direct | runtime
nodemailer | 10.1.4 | 10.6.3 | direct | runtime
otplib | 13.5.0 | 13.6.0 | direct | runtime
papaparse | 5.7.0 | 5.7.1 | direct | runtime
pg | 8.22.0, 8.23.1 | 8.23.1 | direct | runtime
proxy-from-env | 1.1.0, 2.1.0 | 1.1.0 | transitive | runtime
react-hook-form | 7.90.0 | 7.92.0 | direct | runtime
react-redux | 9.3.0 | 9.3.1 | direct | runtime

Evidence: `FINAL_DIRECT_PACKAGE_UPDATE_COUNT=23`. The wanted optional Rollup ranges
are ^4.69.3; pnpm resolved them to 4.70.0 while retaining 4.64.6 for the unchanged
Rollup consumer. Both versions were reviewed. No Prisma update remains in the
accepted subset.

## PR 859 proposals deferred to separate reviewed tasks

The links below are review targets, not a claim of fetching GitHub; only
registry metadata/archives were fetched. No packaged changelog means no invented
breaking notes. Registry collection returned `DEFERRED_REGISTRY_COUNT=22`.

- @anthropic-ai/sdk ^0.115.0 -> ^0.137.0: provenance publisher workflow changes
  from `.github/workflows/create-releases.yml@refs/heads/main` to
  `.github/workflows/publish-npm.yml@refs/heads/main` in
  `https://github.com/anthropics/anthropic-sdk-typescript`. The trusted publisher
  configuration also changes. Needs separate publisher/provenance review.
  [Anthropic SDK changelog](https://github.com/anthropics/anthropic-sdk-typescript/blob/main/CHANGELOG.md).
  Registry identity evidence is retained in publisher-attestations-proposals.log;
  package/CHANGELOG.md was read from the npm archive, not GitHub. Its 0.134.0
  notes say a registered global tracer provider now enables SDK spans and trace
  context propagation by default; opt-outs are `openTelemetry: false` or
  `ANTHROPIC_OPEN_TELEMETRY=false`. Review that telemetry behavior too.
- @prisma/adapter-pg, @prisma/client and @prisma/client-runtime-utils
  ^7.9.1 -> ^7.10.1 (pnpm 7.10.0 -> 7.10.1): certificate/SLSA publisher
  repository changes from `https://github.com/prisma/prisma` to
  `https://github.com/prisma/orm`, with different trusted publisher configuration
  IDs. @prisma/driver-adapter-utils follows the same change. All three direct
  proposals were removed. Needs publisher/repository continuity review alongside
  the separately deferred CLI engine major.
  None of the three inspected npm archives packaged a changelog.
  [Prisma releases/changelog](https://github.com/prisma/orm/releases).

- pdfkit ^0.19.1 -> ^0.21.0 (both web portal/backend): requires fontkit ^3.0.0;
  its closure also moves linebreak 1 -> 2, png-js 1 -> 3, brotli 1 -> 2,
  dfa 1 -> 2, unicode-properties 1 -> 2 and unicode-trie 2 -> 3. pdfkit's
  publisher changes blikblum -> blikblum-dev. Needs PDF/font/export and publisher
  review. Neither inspected npm archive packaged a changelog.
  [PDFKit releases](https://github.com/foliojs/pdfkit/releases),
  [Fontkit releases](https://github.com/foliojs/fontkit/releases).
- @simplewebauthn/server 14.0.0 -> 14.1.0: requires @peculiar/x509 ^2.1.0,
  replacing resolved 1.14.3 with 2.2.0. Needs certificate/passkey compatibility
  review. Neither archive packaged a changelog.
  [SimpleWebAuthn releases](https://github.com/MasterKale/SimpleWebAuthn/releases),
  [X509 releases](https://github.com/PeculiarVentures/x509/releases).
- recharts ^3.10.1 -> ^3.11.3: requires victory-vendor ^38.1.1, replacing
  37.3.6. Needs chart/rendering and vendored-major review. Recharts' packaged
  changelog directs newer notes to GitHub Releases. victory-vendor's packaged
  CHANGELOG.md says `No changes in this release.` under 38.0.0 and 38.1.1;
  this does not waive the no-major ruling.
  [Recharts releases](https://github.com/recharts/recharts/releases),
  [Victory changelog](https://github.com/FormidableLabs/victory/blob/main/packages/victory-vendor/CHANGELOG.md).
- prisma ^7.9.1 -> ^7.10.1: pnpm's CLI would move 7.10.0 -> 7.10.1,
  requiring @prisma/engines 7.10.1 and exact @prisma/engines-version
  8.1.0-1.d1b3f377ca835d73fd50954a5e22128b9ebdd6b8 instead of
  7.10.0-4.0edf323efd1d98336f3f0a68684b56f689b900d3. Needs coordinated
  engine/toolchain review. Backend's npm lock already contained CLI 7.10.1;
  this batch preserves that existing resolution. Neither inspected archive
  packaged a changelog. [Prisma releases](https://github.com/prisma/prisma/releases).
- @nestjs/swagger 11.4.6 -> 11.4.8: requires @microsoft/tsdoc 0.17.1 instead
  of 0.16.0, whose publisher changes odspnpm -> microsoft1es. Needs publisher/
  provenance review. Swagger's inspected archive packaged no changelog.
  [Swagger releases](https://github.com/nestjs/swagger/releases),
  [TSDoc changelog](https://github.com/microsoft/tsdoc/blob/main/tsdoc/CHANGELOG.md).
- @sentry/node ^10.69.0 -> ^10.78.0 (resolved 10.76.2 -> 10.78.0): resolver
  advances import-in-the-middle 3.5.2 -> 3.7.1 and es-module-lexer
  3.0.3 -> 3.0.5; the latter publisher changes guybedford -> GitHub Actions.
  Needs instrumentation/publisher review. Removed the proposal rather than
  adding a new override to hide this change. Neither archive packaged a
  changelog. [Sentry changelog](https://github.com/getsentry/sentry-javascript/blob/develop/CHANGELOG.md),
  [es-module-lexer releases](https://github.com/guybedford/es-module-lexer/releases).

## PR 849: skipped / NOT RUN

Evidence:
`Flutter pinned SDK check: NOT RUN: pinned Flutter 3.44.2 unavailable; installed Flutter 3.50.1; no 3.44.2 SDK in checked project/FVM cache paths`.
No Flutter manifest or lock changes; pub get, generation, analyze and tests are
NOT RUN. Supply the pinned SDK, or separately approve changing it, before the
non-major retry. No substitute SDK was used to resolve the app.

Package | Current resolved | Proposed | Relationship | Use
--- | --- | --- | --- | ---
drift | 2.34.3 | 2.35.4 | direct main | runtime
flutter_riverpod | 3.3.2 | 3.5.0 | direct main | runtime
riverpod_annotation | 4.0.3 | 4.0.8 | direct main | runtime
test | 1.31.1 | 1.32.0 | direct dev | build/test-only
drift_dev | 2.34.0 | 2.35.3 | direct dev | build-only
riverpod_generator | 4.0.4 | 4.0.10 | direct dev | build-only
freezed | 3.2.6-dev.1 | 4.0.1 | direct dev | build-only

freezed 4 is independently excluded as a major. Its packaged CHANGELOG.md says
`_Breaking_: No-longer support final keyword inside constructor parameter.`
(the original has backticks around `final`). It attributes this to Dart 3.13
and says @unfreezed can no longer define immutable fields this way. Metadata
requires Dart >=3.13.0 and analyzer >=13.0.0 <15.0.0. New test,
riverpod_generator and drift_dev proposals also require analyzer >=13.0.0
<15.0.0. The original group moves analyzer 12.1.0 -> 13.3.0 and
_fe_analyzer_shared 99.0.0 -> 103.0.0. These generator/analyzer majors need
coordinated review, not a forced resolution with old Freezed.

Review links: [Freezed](https://pub.dev/packages/freezed/changelog),
[Drift](https://pub.dev/packages/drift/changelog),
[drift_dev](https://pub.dev/packages/drift_dev/changelog),
[flutter_riverpod](https://pub.dev/packages/flutter_riverpod/changelog),
[riverpod_annotation](https://pub.dev/packages/riverpod_annotation/changelog),
[riverpod_generator](https://pub.dev/packages/riverpod_generator/changelog),
[test](https://pub.dev/packages/test/changelog).

## Advisory before/after

Raw `pnpm audit --prod --json` exits 1 both before and after. The repository's
HIGH-threshold adapter decides this gate, not raw audit's exit alone.

Before IDs: GHSA-474x-hrwr-fgx4 (fast-xml-parser, low),
GHSA-6jcc-5g8w-32mx (i18next, moderate),
GHSA-7cfw-w2rf-f3jc (fast-xml-parser, moderate),
GHSA-w3gc-668g-rf8f (cross-spawn, high),
GHSA-c6wh-w8c3-cv3g (glob, moderate).
After IDs: the same four low/moderate IDs remain. No new advisory ID appears.
Evidence: `ADVISORY_DELTA closed=GHSA-w3gc-668g-rf8f new=`.
After HIGH/CRITICAL counts: 0/0. No closure is attributed to skipped Flutter.
No exception was added or extended.

## Checks

Check | Exit | Result/last line
--- | --- | ---
Pinned pnpm lock regeneration | 0 | PNPM_LOCK_REGEN_EXIT=0
Backend npm lock regeneration (online retry) | 0 | BACKEND_NPM_LOCK_REGEN_EXIT=0
Frozen install, no lifecycle scripts | 0 | PNPM_INSTALL_EXIT=0
Metadata review | 0 | RESOLVED_REVIEW rows=62 metadata_pairs=63 findings=0
Registry provenance publisher comparison | 0 | FINAL_ATTESTATION_COMPARISONS=40
Dependency-edge major review | 0 | PNPM_EDGE_MAJOR_CHANGES=[]
Raw pnpm production audit, before | 1 | BEFORE_PNPM_AUDIT_EXIT=1
Raw pnpm production audit, after | 1 | AFTER_PNPM_AUDIT_EXIT=1
Baseline HIGH advisory adapter | 1 | supply-chain-exceptions: FAIL FINDING_ABOVE_THRESHOLD pnpm-audit:GHSA-w3gc-668g-rf8f
Updated HIGH advisory adapter/selftest | 0 | supply-chain-exceptions: PASS exceptions=1 evidence=1
Root/backend override check/selftest | 0 | override-consistency: PASS overrides=104
Root/workspace pins, locks, runtime check/selftest | 0 | PASS: exact override maps/locks, all active direct imports, and 8 representative consumer smokes
Supply-chain scanner/override/SBOM rule suites | 0 | # pass 38
SBOM generation/closure verification, all surfaces | 0 | SBOM_GATE_EXIT=0
Backend focused Jest (--maxWorkers=3) | 0 | BACKEND_FOCUSED_JEST_EXIT=0
Backend typecheck, background, 8 GiB heap | 0 | BACKEND_TYPECHECK_EXIT=0
Portal typecheck ratchet | 0 | PORTAL_TYPECHECK_RATCHET_EXIT=0
Backend npm audit, raw | 1 | BACKEND_NPM_AUDIT_COUNTS {"info":0,"low":0,"moderate":7,"high":0,"critical":0,"total":7}
Backend npm audit, HIGH/CRITICAL assertion | 0 | BACKEND_NPM_AUDIT_HIGH_CRITICAL_EXIT=0
Backend npm ci dry run, no scripts | 0 | BACKEND_NPM_CI_DRY_RUN_EXIT=0
Marketing typecheck | 0 | MARKETING_TYPECHECK_EXIT=0
Marketing contract tests (--test-concurrency=3) | 0 | MARKETING_CONTRACTS_EXIT=0
Shared TypeScript typecheck | 0 | SHARED_TYPECHECK_EXIT=0
Shared Vitest (--maxWorkers=3) | 0 | SHARED_TESTS_EXIT=0
Prisma generation after publisher exclusions | 0 | FINAL_PRISMA_GENERATE_EXIT=0
Generated schema vs pinned-format scratch copy | 0 | PRISMA_FORMATTED_SCHEMA_MATCH=true
Flutter get/analyze/tests | NOT RUN | Pinned Flutter SDK unavailable

The additional marketing contract run reported `ℹ pass 60`; shared Vitest
reported `Tests  25 passed (25)`. Backend's independent npm audit has no HIGH or
CRITICAL but reports seven moderate package entries (including parent chains),
not seven distinct advisory IDs. Its direct advisory IDs are the same
fast-xml-parser/glob IDs enumerated above; i18next belongs to the portal.

The first background Prisma/portal command wrappers used zsh's read-only
`status` variable and therefore returned wrapper exit 1 with
`zsh:2: read-only variable: status`. Prisma's log records successful generation;
portal's first log ends in PASS, but that wrapper is not treated as passing
exit evidence. The portal check was rerun with an ordinary `rc` variable and
returned 0 with zero app/E2E/Stripe/generated-client diagnostics.
The first shared test invocation was rejected by pnpm with
`ERROR Unknown option: 'maxWorkers'` before Vitest ran; the verified invocation
is `pnpm --filter @brightpath/shared run test --maxWorkers=3`, which forwards the
worker cap to Vitest.

After restoring the unchanged Prisma versions, raw source/generated schema
hashes differed. That byte comparison was not a valid stale-client detector:
Prisma reorders schema attributes. Formatting a scratch copy with the same
pinned CLI produced exactly the generated schema SHA-256
35dc99849b1fbcf487bfa63a9fbbebab2ef0bd16f37eac70ec887f94e53560d0.
The repository schema was not formatted or edited. Fresh generation exited 0
before the final backend consumers were started.

Focused Jest evidence:
`BACKEND_FOCUSED_JEST_RESULT {"numFailedTestSuites": 0, "numFailedTests": 0, "numPassedTestSuites": 248, "numPassedTests": 6336, "numPendingTests": 0, "numTotalTestSuites": 248, "numTotalTests": 6336, "success": true}`.
Selection represents all 123 source subtrees importing updated backend direct
libraries, plus adjacent provider/SDK specs. contact's helper is exercised by
app.controller.spec.ts. This is 248 of 6,657 unit specs, not the whole backend
suite. Full canonical verification is reserved for the CTO. The focused process
clears application environment, sets DOTENV_CONFIG_PATH=/dev/null and preloads a
read-denial guard for the existing backend/.env; no live credentials are supplied.

Exact repository supply-chain entry points:
- `pnpm audit --prod --json`; `node scripts/check-supply-chain-exceptions.mjs --selftest`;
  `node scripts/check-supply-chain-exceptions.mjs --pnpm-audit <report> --audit-status 1 --threshold HIGH`.
- `node scripts/check-override-consistency.mjs --selftest` and
  `node scripts/check-override-consistency.mjs`.
- `node scripts/sbom.mjs --selftest` and `node scripts/sbom.mjs all <directory>`.
Existing SBOM script handles npm ls ELSPROBLEMS explicitly, then independently
checks closure; neither the policy nor generators were changed.

SBOM receipts:
- `sbom: PASS backend components=686 lockfile_closure=747..749 sha256=7b7f415346ad19a7c48680677d84eb98988ce5d462b8fdaa7eeffdf554753e1d`
- `sbom: PASS portal components=550 lockfile_closure=547..552 sha256=682a9e6565028a3198cfa044a35558170d73d97632e4f5d90031b3ff9fd92832`
- `sbom: PASS marketing components=117 lockfile_closure=115..120 sha256=7720f9eb06cd33744f058b992f182ac60046caef3edc90c588d993c7179bdc44`

Raw local metadata, deferred registry excerpts, audit reports, SBOMs, focused
selection and logs: /Users/milto/.hermes/cache/scratch/brightpath-b62-r2.j0ewUr.
These are temporary local evidence, not committed release receipts.
