OUT-OF-LANE: scripts/check-flutter-release-calls.mjs and scripts/check-flutter-release-calls.test.mjs need a reviewed native-installation refusal classification and inherited membership-count updates; backend/openapi.json, packages/shared/**, packages/dart-sdk/**, docs/security/inventories/** and backend/test/fixtures/canonical-mount/** remain regeneration-owner work.

# B85 native roles and invoice mocks — 2026-12-22

Verdict: PARTIAL. Launch base c49cdebd83; branch fix/b85-native-roles-20261222. Two invoice fixture failures are repaired. The native design-stop condition in point 2 is met; four native failures remain. This is not canonical backend closure, release approval or activation.

## 1. Invoice mocks

Only backend/src/finance.controller.spec.ts changes executable test code. At lines 350 and 1717 the two named tests now supply data plus internal meta (hasMore, nextCursor, generation, limit, total) and assert the complete controller envelope with API-design spelling has_more and next_cursor. One case covers an empty terminal page; the other preserves row data and a continuation cursor. Original service-argument assertions remain. No adapter, DTO, other test, production source or assertion is removed; two unnecessary query casts are removed.

Authority: backend/src/finance/invoice-list-http-page.helper.ts:25-35 translates internal camelCase into the public envelope; backend/src/finance/dto/finance-list-response.dto.ts:79-93 declares that envelope. This restores fixtures to that contract, not a wire-contract change.

## 2. Native roles — explicit design stop, not authority expansion

INV-SEC-257 (docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md:9958-9989) requires a closed installed native set. INV-SEC-259:10021-10048 requires the census modelled set to equal it. The brief explicitly keeps seven installed operations and preserves identity.self.roles.read as the portal own read.

The read-only census probe imports the existing census/join functions, evaluates origin/dev's typed entries in a no-import VM, and compares catalogue ids with today's typed entries. It executes no generator CLI and writes no generated output.

Command (repository root):

    nice -n 10 node /Users/milton/.hermes/cache/scratch/b85-native-roles.GbE5oh/sweep.mjs

Exact output:

    NATIVE_ROLES_CURRENT catalogued=true class=BUSINESS_HTTP verdict=PROFILE_REQUIRED
    VERDICT_DERIVATION class=BUSINESS_HTTP verdict=PROFILE_REQUIRED
    VERDICT_DERIVATION class=AUTHENTICATION_BFF verdict=REFUSED_UNMODELLED_CLASS
    VERDICT_DERIVATION class=GENERIC_SYNC verdict=REFUSED_UNMODELLED_CLASS
    CENSUS_EXISTING_VERDICTS=PROFILE_REQUIRED,REFUSED_UNCATALOGUED,REFUSED_UNMODELLED_CLASS
    CATALOGUE_NATIVE_CHANNEL_FIELDS=[]
    NATIVE_INSTALLED count=7 roles=false
    NATIVE_DESIGN_BLOCKED: BUSINESS_HTTP unconditionally derives PROFILE_REQUIRED; no catalogue native-channel field exists; REFUSED_UNMODELLED_CLASS requires changing operation_class.

Cause: scripts/check-flutter-release-calls.mjs:104-127 joins only membership and operation_class; line 123 maps every catalogued BUSINESS_HTTP operation to PROFILE_REQUIRED. REFUSED_UNCATALOGUED would lie about roles membership. REFUSED_UNMODELLED_CLASS describes the non-BUSINESS_HTTP branch, not this unchanged BUSINESS_HTTP entry. CatalogueEntry at backend/src/common/release-operation-catalogue.helper.ts:97-150 has no native/surface/channel field. Signed-profile credential_channels is a later admission input, not a catalogue/census field and cannot stop source classification from growing the modelled set. Reclassifying this own read as an authentication ceremony or generic sync would change its existing catalogue meaning.

The stop branch therefore applies: no census row is removed, no exemption or allowlist is added, no class or count is changed, and the native adapter and existing native test stay untouched. The requested NEW actual-controller native refusal and its native mutation proof are NOT implemented. The current fixture-controller matrix is not misrepresented as that missing actual-controller proof.

Smallest proposed follow-up, NOT implemented:

1. scripts/check-flutter-release-calls.mjs: introduce REFUSED_NOT_INSTALLED_NATIVE for catalogued BUSINESS_HTTP calls outside the existing installed native set, deriving from that set instead of another allowlist/exception mechanism; keep catalogued=true, the exact binding and all caller locations. Only installed BUSINESS_HTTP calls become PROFILE_REQUIRED. No new CatalogueEntry field or eighth member.
2. scripts/check-flutter-release-calls.test.mjs: cover installed and catalogued-but-uninstalled operations in both directions, retain exact-set equality, and review only the membership-count pins measured below.
3. backend/src/release-authority/native-bearer.http.spec.ts: after the classifier is approved, add the requested real AuthController production HTTP refusal with signed BEARER, valid tenant/school and provider MFA proof; remove the native refusal, observe failure, restore and pass.
4. Regeneration owner refreshes the native census and vendored input, then reruns the unchanged portal own-read/revocation proofs and native file. No release profile activation.

Portal invariance: catalogue-shell-own.http.spec.ts and first-school-platform-execution.spec.ts from f72f82cb42 are unchanged and ran together:

    nice -n 10 env NODE_PATH=../node_modules/.pnpm/tslib@2.8.1/node_modules npx jest --maxWorkers=3 --runTestsByPath src/release-catalogue/catalogue-shell-own.http.spec.ts src/release-authority/first-school-platform-execution.spec.ts
    Tests:       9 passed, 9 total

The exact native failure was independently rerun on a git-archived launch base and this checkout. Base command, cwd /Users/milton/.hermes/cache/scratch/b85-native-roles.GbE5oh/base/backend:

    nice -n 10 env NODE_PATH=/Users/milton/Projects/BrightPath-runtime/work/w-fix-b85-native-roles-1222/node_modules/.pnpm/tslib@2.8.1/node_modules npx jest --maxWorkers=3 --runTestsByPath src/release-authority/native-bearer.http.spec.ts
    Tests:       4 failed, 731 passed, 735 total

Current command, cwd backend:

    nice -n 10 env NODE_PATH=../node_modules/.pnpm/tslib@2.8.1/node_modules npx jest --maxWorkers=3 --runTestsByPath src/release-authority/native-bearer.http.spec.ts
    Tests:       4 failed, 731 passed, 735 total

Both runs contain the same roles failures: exact-set equality, inappropriate admission expectation, missing real-controller fixture, and inappropriate admission after provider MFA proof. The latter reports verbatim:

    Expected: 200
    Received: 503

This is INHERITED RED, not a new passing negative test. A root-anchored git comparison also returned:

    VERIFIED_UNCHANGED_NATIVE_AND_CATALOGUE_INPUTS base=c49cdebd83 repo_root_pathspecs=true

## 3. Complete catalogue-addition sweep

Requested discovery command run before editing:

    git diff origin/dev...HEAD -- backend/src/release-catalogue/release-catalogue.entries.ts

The read-only probe compares actual evaluated entry ids rather than mistaking moved diff blocks for additions. Exact summary:

    SWEEP added_entries=19 census_operations=89 census_catalogued=13 census_modelled=8

All additions, including roles for completeness (the other eighteen are the requested siblings):

| Catalogue operation | Binding | Census verdict | Modelled? | Disposition |
| --- | --- | --- | --- | --- |
| publication.policy.current.read | GET /api/v1/academic-publication/policy/current | NOT_CALLED_BY_FLUTTER | no | Not enumerated among shipped Flutter calls; not counted as modelled, no change. |
| enrolment.prerequisite-policy.draft | POST /api/v1/enrolment-prerequisite-policies | NOT_CALLED_BY_FLUTTER | no | Not enumerated among shipped Flutter calls; not counted as modelled, no change. |
| enrolment.prerequisite-policy.publish | POST /api/v1/enrolment-prerequisite-policies/:id/publish | NOT_CALLED_BY_FLUTTER | no | Not enumerated among shipped Flutter calls; not counted as modelled, no change. |
| enrolment.prerequisite.authorize | POST /api/v1/enrolment-prerequisites | NOT_CALLED_BY_FLUTTER | no | Not enumerated among shipped Flutter calls; not counted as modelled, no change. |
| attendance.policy.list | GET /api/v1/attendance/policies | NOT_CALLED_BY_FLUTTER | no | Not enumerated among shipped Flutter calls; not counted as modelled, no change. |
| attendance.policy.current | GET /api/v1/attendance/policies/current | PROFILE_REQUIRED | yes | Already in the closed native set; retain unchanged. |
| attendance.commit.read | GET /api/v1/attendance/configured-sessions/:id/commit | PROFILE_REQUIRED | yes | Already in the closed native set; retain unchanged. |
| attendance.session.list | GET /api/v1/attendance/configured-sessions | NOT_CALLED_BY_FLUTTER | no | Not enumerated among shipped Flutter calls; not counted as modelled, no change. |
| attendance.session.read | GET /api/v1/attendance/configured-sessions/:id | NOT_CALLED_BY_FLUTTER | no | Not enumerated among shipped Flutter calls; not counted as modelled, no change. |
| attendance.session.roster | GET /api/v1/attendance/configured-sessions/:id/roster | PROFILE_REQUIRED | yes | Already in the closed native set; retain unchanged. |
| publication.grade.draft.save | PUT /api/v1/academic-publication/grades/drafts/:assessmentId/:learnerId | NOT_CALLED_BY_FLUTTER | no | Not enumerated among shipped Flutter calls; not counted as modelled, no change. |
| publication.grade.decide | POST /api/v1/academic-publication/grades/:versionId/decision | NOT_CALLED_BY_FLUTTER | no | Not enumerated among shipped Flutter calls; not counted as modelled, no change. |
| publication.grade.publish | POST /api/v1/academic-publication/grades/:versionId/publication | NOT_CALLED_BY_FLUTTER | no | Not enumerated among shipped Flutter calls; not counted as modelled, no change. |
| asset.stock.lot.quarantine_expired | POST /api/v1/assets/stores/lots/quarantine-expired | NOT_CALLED_BY_FLUTTER | no | Not enumerated among shipped Flutter calls; not counted as modelled, no change. |
| identity.self.roles.read | GET /api/v1/auth/roles | PROFILE_REQUIRED | yes | BLOCKED: no truthful existing native-channel refusal verdict; no catalogue/adapter edit. |
| identity.self.password_status.read | GET /api/v1/users/me/password-status | NOT_CALLED_BY_FLUTTER | no | Not enumerated among shipped Flutter calls; not counted as modelled, no change. |
| platform.tenant.restrict | POST /api/v1/platform/tenants/:tenantId/restrictions | NOT_CALLED_BY_FLUTTER | no | Not enumerated among shipped Flutter calls; not counted as modelled, no change. |
| platform.tenant.restriction_lift | POST /api/v1/platform/tenants/:tenantId/restrictions/:restrictionId/lift | NOT_CALLED_BY_FLUTTER | no | Not enumerated among shipped Flutter calls; not counted as modelled, no change. |
| operations.signal.journey.read | GET /api/v1/ops/signals/:journey | NOT_CALLED_BY_FLUTTER | no | Not enumerated among shipped Flutter calls; not counted as modelled, no change. |

NOT_CALLED_BY_FLUTTER means absent from this source census, not uncatalogued in the backend. The three modelled attendance additions already belong to the installed seven; the roles addition is the only new modelled sibling outside that installation. No sibling needs an authority expansion.

## 4. Tests, mutations and static verification

Dependencies synchronized first:

    CI=true timeout 300 pnpm install --frozen-lockfile --prefer-offline
    Lockfile is up to date, resolution step is skipped
    Already up to date

Every heavy invocation was preceded by the prescribed memory guard and used nice -n 10; Jest never exceeded maxWorkers=3. All test commands below run from backend unless noted. Selectors account for the mutation run's skipped count; no .skip/.only was added.

Changed file passed initially and, after restoring both mutations, passed in full again:

    nice -n 10 env NODE_PATH=../node_modules/.pnpm/tslib@2.8.1/node_modules npx jest --maxWorkers=3 --runTestsByPath src/finance.controller.spec.ts
    Tests:       215 passed, 215 total

Mutation A: replace only the empty-page mock with its original bare array, retaining every assertion:

    nice -n 10 env NODE_PATH=../node_modules/.pnpm/tslib@2.8.1/node_modules npx jest --maxWorkers=3 --runTestsByPath src/finance.controller.spec.ts -t 'should call invoiceService.findAll with user sub and filters'
    Tests:       1 failed, 214 skipped, 215 total
    INVOICE_EMPTY_PAGE_MUTATION exit=1 expected=1

Its failure includes:

    Rejected to value: [TypeError: Cannot read properties of undefined (reading 'hasMore')]

Restore A; mutate only the continuation-page mock back to a bare array:

    nice -n 10 env NODE_PATH=../node_modules/.pnpm/tslib@2.8.1/node_modules npx jest --maxWorkers=3 --runTestsByPath src/finance.controller.spec.ts -t 'findAllInvoices with all params'
    Tests:       1 failed, 214 skipped, 215 total
    INVOICE_CONTINUATION_PAGE_MUTATION exit=1 expected=1

Its failure includes:

    TypeError: Cannot read properties of undefined (reading 'hasMore')

Restore B; the full-file 215-pass line above is the restored proof for both. Neither adapter nor DTO was changed for mutations. Native mutation is NOT attempted because the brief's explicit design-stop condition was reached.

Other executed checks:

    nice -n 10 env NODE_OPTIONS=--max-old-space-size=16384 npx eslint src/finance.controller.spec.ts --max-warnings=0 && printf 'PASS changed-file ESLint: src/finance.controller.spec.ts\n'
    PASS changed-file ESLint: src/finance.controller.spec.ts

    nice -n 10 env NODE_OPTIONS=--max-old-space-size=16384 npx tsc --noEmit --incremental false && printf 'PASS backend tsc --noEmit --incremental false\n'
    PASS backend tsc --noEmit --incremental false

    nice -n 10 node scripts/check-backend-jest-mount-scope.mjs
    PASS: 7071 backend jest specs read only inside backend/ (INV-VERIFY-097)

    node --test scripts/script-tests-registered.test.mjs
    ℹ pass 15

The typecheck is nonincremental with a 16-GiB Node heap. backend/tsconfig.json:22-29 excludes specs, so its pass is not claimed as spec typechecking. The changed-file ESLint command was also repeated after mutation restoration and exited zero.

Coverage: no non-test source line is added or modified, so uncovered changed executable production lines are none by scope, not a measured coverage claim. No module coverage comparison was run: this is a root-level spec-only edit, and running backend/src as a module would violate the whole-backend-suite prohibition. No coverage configuration, exclusion, threshold or command-line override was changed. The canonical backend suite/coverage receipt remains the orchestrator's responsibility. The broad release-catalogue/route gates are not triggered because no route, DTO or entry was edited.

## Pins: measured handoff, no changes

Keep NATIVE_V1_OPERATION_IDS and native-bearer.http.spec.ts's seven-member pin exactly seven. Source census currently measures eight PROFILE_REQUIRED rows; that is the classifier defect, not permission to move the pin.

- scripts/check-flutter-release-calls.test.mjs:72 report.catalogued_count: 12 -> measured 13. Out-of-lane, inherited; retain roles membership even after refusal classification. Not changed.

    PIN report.catalogued_count current=12 measured=13

- scripts/check-flutter-release-calls.test.mjs:85 CLI stdout count assertion: 89 operations; 12 catalogued; 77 uncatalogued -> measured 89 operations; 13 catalogued; 76 uncatalogued. Out-of-lane, inherited; update alongside the reviewed classifier. Not changed.

    PIN CLI_COUNTS measured=89 operations; 13 catalogued; 76 uncatalogued

Measuring command for both pins: the read-only sweep command above. These inherited script pins reflect catalogue membership, not native admission, and stay out of this lane.

## generators_to_rerun — regeneration owner only

These are handoff commands, NOT executions or passes from this job. Invoice fixture-only edits introduce no generated wire change. Preserve the earlier batch's DTO/matrix refresh, and resolve the classifier design before refreshing native inventory:

1. cd backend && NODE_OPTIONS=--max-old-space-size=16384 npm run swagger:export
   Regeneration-owner carry-forward: inherited attendance paging DTO repair; no new API shape from these fixture-only edits. Outputs: backend/openapi.json.

2. node scripts/shared-ts-projection.mjs --write
   After canonical OpenAPI refresh. Outputs: packages/shared/**.

3. bash packages/dart-sdk/tool/regenerate_contract_apis.sh --write
   After canonical OpenAPI refresh. Outputs: packages/dart-sdk/lib/src/**.

4. bash scripts/mobile-dart-sdk.sh --write
   After upstream projections. Outputs: packages/dart-sdk/mobile/**.

5. node scripts/check-flutter-release-calls.mjs --write
   ONLY AFTER reviewed native-census classifier design is implemented; running it now reproduces the eight-operation mismatch. Outputs: docs/security/inventories/flutter-release-calls.json, docs/security/inventories/flutter-release-calls.md.

6. cd backend && PRODUCTION_CENSUS_OUTPUT=<repo-root>/docs/security/inventories/production-mode-admission-census npx jest --maxWorkers=3 --runTestsByPath src/release-authority/production-mode-admission-census.spec.ts --updateSnapshot
   Regeneration-owner carry-forward: author canonical production admission census, not its vendored copy. Resolve placeholder to an absolute checkout path. Outputs: docs/security/inventories/production-mode-admission-census.json, docs/security/inventories/production-mode-admission-census.md.

7. node scripts/vendor-backend-jest-inputs.mjs --write
   Last: vendor canonical inputs verbatim after both census inventories are reviewed/refreshed. Outputs: backend/test/fixtures/canonical-mount/**.

The regeneration owner must apply its own memory guard, priority, pinned-generation/freshness review and full output review. No generated or vendored file, release profile, catalogue entry, signing configuration, lifecycle state or existing migration was changed here.

## LESSONS

| Anomaly | Instance handling | Tool/document cause | Earliest class check | Proof |
| --- | --- | --- | --- | --- |
| Array-only invoice mock violates the new page adapter | Return data/meta pages and assert public metadata in both tests | Untyped jest.fn fixture at finance.controller.spec.ts:51-54 could supply the old shape; adapter requires page.meta at invoice-list-http-page.helper.ts:29 | Both controller tests require the full envelope, not only call arguments | Each bare-array mutation fails; restored whole file passes 215 |
| Catalogue membership silently grows native census authority | Preserve closed seven and invoke explicit design stop | check-flutter-release-calls.mjs:123 ignores installed-native membership | Existing exact-set test catches the whole mismatch; proposed native-uninstalled classification needs review before implementation | Same four failures on launch-base archive and current checkout; census measures eight, installation seven |
| Shell TMPDIR differed from advertised scratch directory | Move the newly created owned empty directory into Hermes scratch; export TMPDIR for subsequent calls | Shell environment, not the runtime-context path | Require scratch destination to exist and original directory to be absent before continuing | SCRATCH_RELOCATED=/Users/milton/.hermes/cache/scratch/b85-native-roles.GbE5oh TMPDIR=/Users/milton/.hermes/cache/scratch |
| Repo-root pathspec used from backend cwd could be vacuous | Discard that first comparison as evidence; rerun from explicit repository root | git pathspecs are cwd-relative | Assert git rev-parse --show-toplevel equals PWD before the comparison | VERIFIED_UNCHANGED_NATIVE_AND_CATALOGUE_INPUTS base=c49cdebd83 repo_root_pathspecs=true |
| Ambiguous first patch hunk matched multiple assertions | Re-read both named regions and apply complete unique test contexts | Isolated resolves.toEqual([]) / organizationScope lines recur in the historical suite | Patch tool rejected the ambiguous write without modifying files; final git diff --check and full-file test run verify the bounded replacement | Final finance Tests line is 215 passed, 215 total |

## Remaining acceptance / recovery

- Point 2: stop condition triggered. No census, catalogue entry, adapter or native test was edited. Four inherited native failures remain.
- Smallest proposed design, not implemented: scripts/check-flutter-release-calls.mjs classifies catalogued BUSINESS_HTTP operations absent from the existing closed native installation as REFUSED_NOT_INSTALLED_NATIVE, before assigning PROFILE_REQUIRED. Derive from the installed set, not another exception list; preserve catalogue membership and all source rows. scripts/check-flutter-release-calls.test.mjs adds both-direction classification regressions and reviewed membership-count updates. No new CatalogueEntry field or native member is needed.
- After that design review: update backend/src/release-authority/native-bearer.http.spec.ts with an actual AuthController HTTP refusal under a signed BEARER profile, valid scope and provider MFA proof; mutate the native refusal, restore and run the whole file. Do not relabel BUSINESS_HTTP as AUTHENTICATION_BFF or GENERIC_SYNC to force an existing verdict.
- Owner-only generation listed in generators_to_rerun; no generated/vendored writes were made here.
- Module/whole-backend coverage not run: only a root-level spec changed, no production executable source was added or modified, and the brief prohibits the whole backend suite. No coverage threshold, exclusion or configuration was overridden. Canonical whole-backend verification remains orchestrator-owned.

The adjacent b85-native-roles-20261222-report.json preserves per-point results, exact command lines, mutation lines, every sweep row, generator handoff and measured pins. HEAD in its commits array means its containing commit; the final worker response supplies the immutable commit hash. Recovery for the local test-only fix is a reviewed inverse patch; no data rollback or deployment action is involved.

## Round 2 (appended; the text above records round 1 as it stood)

The security lead approved the proposed design and it is built in dd54dc2b3d: REFUSED_NOT_INSTALLED_NATIVE, the AuthController refusal test, and the two membership pins. Point 2 is no longer a design stop. Four native tests and two census script tests stay red until the regeneration owner refreshes the census and its vendored copy. Full results: b85-native-roles-r2-report.json.
