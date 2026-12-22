# A5 — assessment policy screen, round 2 (2026-12-21)

OUT-OF-LANE: backend/src/release-catalogue/** needs the new current-policy read and the existing policy routes classified; backend/src/common/guards/release-operation-disabled.census.G5.5.spec.ts needs its compiled-route pin reconciled after catalogue assembly; scripts/check-portal-release-calls.mjs needs generated-path normalization support (three new calls are reported as :dynamic). Generated contracts and inventories need canonical regeneration (listed below). None was edited here.

## Authority, outcome and limits

Authority is this job's round-2 CTO decision: add the admitted current-signed read, preserve one store for each fact, do not regenerate or change the catalogue. The target is an administrator using the existing /academic/assessment-policies route to draft and deliberately sign the same publication-policy row grade drafts read. This is local implementation evidence, not release admission, code convergence, owner signature or a live-system claim.

The falsifiable distinction is the content, not the ambiguous word “policy”: a grading calculation model cannot substitute for publication-stage authorization. The schema and readers below support keeping the existing grading-model section and adding the publication-policy section. A future approved requirement putting the same values in both tables would invalidate this disposition and require reconciliation before implementation.

## Stores: different facts, not two copies of one fact

1. assessment_policy_versions: the effective-dated calculation/assessment model.
   Source: backend/prisma/schema.prisma:11228-11249.
   Fields: id, tenant_id, organization_id, version, effective_from, effective_to, rounding_policy, required_total, weights, status_semantics, descriptor_profile_key, created_by, created_at. Its relationships bind assessment_definition_versions to the rule version used at definition time.
   Reads: backend/src/academic/assessment-policy-read.helper.ts:17-51 lists/gets rule versions; assessment-policy-persistence.helper.ts:35-64 loads the current or bound model and :80-100 loads history. Assessment definition creation/supersession uses assessment-definition-persistence.helper.ts:142; exact preview uses assessment-definition-preview.helper.ts:51; grade commit checks the bound model in assessment-grade-commit-precondition.helper.ts:126-140; academic-stale-refusal.helper.ts:139 projects a current-model conflict. Policy publishing/supersession also reads model history.
   Operation contracts: BP-ASSESSMENT-POLICY-001 publish, supersede, list, get; BP-ASSESSMENT-DEFINE-001 definition/binding; assessment preview and grade-commit preconditions. Controller vocabulary is academic.assessment_policy.publish/supersede/list/get (academic-assessment-policy.controller.ts:71-147).

2. academic_publication_policies: review/publication-stage and bulk-operation permission rules, plus the school's signature lifecycle.
   Source: backend/prisma/schema.prisma:11332-11350.
   Fields: id, tenant_id, organization_id, version, moderation_required, appeal_enabled, appeal_window_days, appeal_evidence_minimum, bulk_attendance_enabled, bulk_grade_draft_enabled, policy_document_ref, signed_by, signed_at, superseded_at, created_at. The public policy-body DTO exposes the six rule fields, not the persistence-only document reference or scope columns.
   Reads: backend/src/academic-publication/academic-publication-policy.helper.ts:28-55 requires the current signed, non-superseded row under both tenant and school. GradeDraftService.saveDraft reads it at grade-draft.service.ts:60; submission, bulk draft preview/confirmation, review, publication/withdrawal, correction and appeal call the same helper. grade-review-queue.helper.ts:23-40 reads the signed stage projection. The policy service reads versions during draft/sign and now current() reads the same signed-row predicate without inventing a fallback.
   Operation contracts: BP-GRADE-DRAFT-001, BP-GRADE-SUBMIT-001, BP-GRADE-APPROVE-001, BP-GRADE-PUBLISH-001, BP-GRADE-CORRECT-001, BP-GRADE-WITHDRAW-001 and review-queue reads consume this store; bulk/moderation/appeal implementations also consume it but that is not a claim those stages are enabled in V1. Missing signature yields ACADEMIC.POLICY.NOT_SIGNED for dependent mutations. Policy drafting/signing cannot itself require an existing signature.

“Enabled” here must distinguish the proposed profile's named journeys from actual release admission. backend/src/release-catalogue/release-catalogue.entries.ts:3566-3570 explicitly leaves row 20 uncatalogued pending this store decision. No policy route becomes enabled merely because a button or this new read exists. No release manifest was changed or inspected as live state.

Disposition: different facts. The existing section still writes only assessment_policy_versions for weights/rounding/status semantics. The new section writes only academic_publication_policies for review/publication permissions and signature. There is no dual write. No schema merge, data copy or migration is needed for this disposition. Outside this lane, replace the obsolete “choose one implementation” catalogue comment with this distinction, classify the exact operations under BP-ASSESSMENT-POLICY-001, and obtain normal profile admission before claiming a usable release journey.

## Boundary and recovery behavior

- GET /api/v1/academic-publication/policy/current uses the controller's BP-ASSESSMENT-POLICY-001 SchoolCapability and admitAcademicPolicy. It accepts no caller school/tenant selector. The service explicitly predicates tenant_id, organization_id, signed_at not null and superseded_at null, orders descending by version, and returns { policy: null } if no row matches. It never calls template() for this result. AcademicPublicationPolicyCurrentDto declares the nullable nested response with Swagger; response projection strips tenant/school/internal columns.
- The publication section is mounted independently of grading-model load/error states and keyed by the selected organization. The page labels the two facts separately. No-school state offers no write.
- Template loading is explicit prefill, stores nothing and never establishes signature. V1 moderation/appeal remain unavailable; all six body fields are visible and bulk permission choices are editable before draft save.
- Draft and sign use the generated API_OPERATIONS entries from @brightpath/shared/api and the existing shared cookie/CSRF backendApi transport. The sole new read is hand-written in the neighboring client style. Local wire interfaces in policy.ts are explicitly marked for generated-type replacement after orchestrator regeneration; the current generated shared projection contains operation descriptors, not these DTO types.
- A draft receipt retains the server id/version. The sign dialog displays that server draft and its body and requires a separate confirmation. Cancellation sends nothing. Only a matching, signed, non-superseded server receipt updates the displayed signed state. Both requests carry separate, stable Idempotency-Key identities; this client does not invent a server replay guarantee for these existing routes.
- 409 ACADEMIC.POLICY.CONFLICT is shown as a stale refusal, not success. 5xx, 408, lost response and malformed draft/sign receipts are indeterminate. The authored values, available draft id and both request identities remain visible and frozen; no automatic retry or new intent is offered. A read reload can reveal current signed state but does not pretend to reconcile an unidentified lost draft. Administrator reconciliation is explicitly required. Nothing is queued or persisted offline, and mutations are disabled offline.
- Scope note: no business database write implementation changed. Existing draft/sign methods were not modified; only a new read was added. Thus there is no new/changed database write to replay in PGlite in this lane. Transport-stub tests assert the actual paths, authored body, returned-id handoff, request headers, ordering, confirmation and delayed server receipt. They are not a real browser/BFF/database journey.

## Tests and command results

Commands below were run in this session. Vitest runs use one file and --maxWorkers=3; Jest runs use one file and --maxWorkers=3. Passing runs were not repeated. The restored mutation selector is explicitly rerun for its required proof. Failure-only selectors avoid repeating already passing cases; test-name filtering accounts for reported “skipped” cases (no .skip/.only was added).

| Command (repository root unless noted) | Result / last output line |
| --- | --- |
| CI=true timeout 300 pnpm install --frozen-lockfile --prefer-offline | Done in 31.3s |
| pnpm --filter @brightpath/portal test src/components/academic-publication-policy/PublicationPolicySection.test.tsx --maxWorkers=3 -t 'draft then sign sends' | CLI rejected before test execution: ERROR  Unknown option: 'maxWorkers' |
| pnpm --filter @brightpath/portal run test src/components/academic-publication-policy/PublicationPolicySection.test.tsx --maxWorkers=3 -t 'draft then sign sends' (first mutation attempt) | Exit status 1; test initially hit a dialog-transition timing error, not the intended mutation |
| Same explicit run command, after waiting for dialog cancellation to finish (mutation still present) | Exit status 1; Tests  1 failed \| 11 skipped (12); expected /drafts/draft-17/sign, received /drafts/broken/sign |
| pnpm --filter @brightpath/portal run test src/components/academic-publication-policy/PublicationPolicySection.test.tsx --maxWorkers=3 | Exit status 1; Tests  4 failed \| 8 passed (12); restored sign-path test passed, four other cases needed to await dialog exit |
| pnpm --filter @brightpath/portal run test src/components/academic-publication-policy/PublicationPolicySection.test.tsx --maxWorkers=3 -t 'stale refused sign\|sign (5xx\|408\|lost answer)' | Duration  2.39s (transform 157ms, setup 174ms, import 505ms, tests 1.26s, environment 346ms); Tests  4 passed \| 8 skipped (12) |
| pnpm --filter @brightpath/portal run test src/components/academic-publication-policy/PublicationPolicySection.test.tsx --maxWorkers=3 -t 'a malformed draft receipt' | Duration  1.09s (transform 139ms, setup 136ms, import 439ms, tests 144ms, environment 280ms); Tests  1 passed \| 12 skipped (13) |
| pnpm --filter @brightpath/portal run test src/components/academic-publication-policy/PublicationPolicySection.test.tsx --maxWorkers=3 -t 'draft then sign sends' (restored targeted proof) | Duration  1.44s (transform 159ms, setup 158ms, import 492ms, tests 416ms, environment 289ms); Tests  1 passed \| 12 skipped (13) |
| pnpm --filter @brightpath/portal run test src/pages/academic/AssessmentPolicyManager.test.tsx --maxWorkers=3 | Duration  4.69s (transform 134ms, setup 272ms, import 498ms, tests 3.31s, environment 464ms); Tests  3 passed (3) |
| pnpm --filter @brightpath/portal run test src/tests/receipts/g52-receipt-census.test.ts --maxWorkers=3 | Exit status 1; Tests  1 failed \| 10 passed (11); component identity was initially not recognized by the scanner |
| pnpm --filter @brightpath/portal run test src/tests/receipts/g52-receipt-census.test.ts --maxWorkers=3 -t 'lists every effectful save unit' | Duration  1.14s (transform 44ms, setup 91ms, import 803ms, tests 3ms, environment 164ms); Tests  1 passed \| 10 skipped (11) |
| cd backend && nice -n 10 pnpm exec jest src/academic-publication/academic-publication-policy-current.spec.ts --maxWorkers=3 --coverage --coverageDirectory="$TMPDIR/a5-policy-current-coverage" --coverageReporters=json --coverageReporters=text-summary --collectCoverageFrom='academic-publication/academic-publication-policy.service.ts' --collectCoverageFrom='academic-publication/dto/academic-publication-policy-response.dto.ts' --coverageThreshold='{}' | Ran all test suites matching src/academic-publication/academic-publication-policy-current.spec.ts.; Tests:       4 passed, 4 total |
| cd backend && nice -n 10 pnpm exec jest src/academic-publication/academic-publication-policy.controller.spec.ts --maxWorkers=3 --coverage --coverageDirectory="$TMPDIR/a5-policy-controller-coverage" --coverageReporters=json --coverageReporters=text-summary --collectCoverageFrom='academic-publication/academic-publication-policy.controller.ts' --coverageThreshold='{}' | Ran all test suites matching src/academic-publication/academic-publication-policy.controller.spec.ts.; Tests:       5 passed, 5 total |
| cd backend && nice -n 10 pnpm exec jest src/academic-publication/academic-publication-policy-signing.spec.ts --maxWorkers=3 | Ran all test suites matching src/academic-publication/academic-publication-policy-signing.spec.ts.; Tests:       12 passed, 12 total; the AuditFactWriter error is the exercised rollback-injection case |
| cd backend && nice -n 10 pnpm exec jest src/common/validation/response-projection-route-wide.spec.ts --maxWorkers=3 | Ran all test suites matching src/common/validation/response-projection-route-wide.spec.ts.; Tests:       3 passed, 3 total |
| cd backend && nice -n 10 pnpm exec jest src/common/separation-of-duty.census.spec.ts --maxWorkers=3 | Ran all test suites matching src/common/separation-of-duty.census.spec.ts.; Tests:       6 passed, 6 total; retained findings are printed, not claimed closed |
| cd backend && nice -n 10 pnpm exec jest src/common/guards/release-operation-disabled.census.G5.5.spec.ts --maxWorkers=3 | Ran all test suites matching src/common/guards/release-operation-disabled.census.G5.5.spec.ts.; Tests:       3 failed, 3 passed, 6 total; compiled pin Expected length: 3240 / Received length: 3241 (the new read) |
| node --test scripts/script-tests-registered.test.mjs | ℹ duration_ms 102.577166; ℹ pass 15 |
| node scripts/check-backend-jest-mount-scope.mjs | PASS: 7057 backend jest specs read only inside backend/ (INV-VERIFY-097) |
| node scripts/check-tenancy-invariants.mjs --selftest && node scripts/check-tenancy-invariants.mjs | tenancy invariants: 436 findings (TENANCY-001=430, TENANCY-002=6); 114 current / 114 recorded identities; 12 sanctioned IDENTITY_LIFECYCLE decisions; 310 triaged BASELINE; 9282 tenant-scoped calls scanned |
| node scripts/security-inventories.mjs --check | docs/security/inventories/crypto-inventory.json is stale: run node scripts/security-inventories.mjs --write |
| node scripts/generate-operation-catalogue.mjs --check | STALE: backend/operation-catalogue.json does not match source |
| node scripts/check-release-catalogue.mjs | release-catalogue: entries=170 failures=1 catalogue_unmapped_binding_total=3071 unmapped_new=0 (unmapped routes are denied in release-restricted runtimes; baseline backend/release-catalogue-unmapped.baseline) |
| node scripts/check-portal-release-calls.mjs --check-fresh | portal_release_calls_exit 1 (freshness only): inventory STALE |
| cd backend && NODE_OPTIONS=--max-old-space-size=16384 nice -n 10 pnpm exec tsc --noEmit --incremental false && printf 'PASS backend nonincremental typecheck\n' | PASS backend nonincremental typecheck |
| nice -n 10 pnpm --filter @brightpath/portal run typecheck (the sole portal typecheck run) | PASS; portal typecheck: 0 errors (baseline 0, syntax-class 0) |

Changed-file eslint was run from each package. Final portal command: pnpm exec eslint src/components/academic-publication-policy/PublicationPolicySection.tsx src/components/academic-publication-policy/PublicationPolicySection.test.tsx src/lib/api/academic-publication/policy.ts src/pages/academic/AssessmentPolicyManager.tsx src/pages/academic/AssessmentPolicyManager.test.tsx --no-warn-ignored --max-warnings=0 && printf 'PASS portal changed-file eslint (5 files)\n'. Last line: PASS portal changed-file eslint (5 files).

Final backend command: pnpm exec eslint src/academic-publication/academic-publication-policy.controller.ts src/academic-publication/academic-publication-policy.controller.spec.ts src/academic-publication/academic-publication-policy.service.ts src/academic-publication/academic-publication-policy-current.spec.ts src/academic-publication/dto/academic-publication-policy-response.dto.ts --max-warnings=0 && printf 'PASS backend changed-file eslint\n'. Last line: PASS backend changed-file eslint. Its initial run reported 12 prettier errors, all corrected with scoped patches.

### Mutation proof

Mutation: replace encodeURIComponent(id) with encodeURIComponent('broken') only in signPublicationPolicy. The targeted path/order/confirmation/receipt test fails on the exact wrong-id wire path. Restored source uses id. Expected-failure last line: Exit status 1. Restored targeted-run last line: Duration  1.44s (transform 159ms, setup 158ms, import 492ms, tests 416ms, environment 289ms). Restored result: Tests  1 passed | 12 skipped (13). The same command is used for both states; filtering, not source skips, excludes unrelated tests.

### Coverage of added backend code (diagnostic, not a module-floor claim)

Current-read focused run: Statements 40.67% (24/59), branches 10.34% (3/29), functions 16.66% (2/12), lines 40.74% (22/54). This deliberately includes existing draft/sign service code not driven by the read-only spec; it is not the whole module's coverage. Controller focused run: statements 100% (26/26), branches 75% (9/12), functions 100% (5/5), lines 100% (24/24).

coverage-final.json was parsed after the runs. Actual changed-statement outputs:

    A5 changed statements academic-publication-policy.service.ts: [[74,5],[83,5]] uncovered=[]
    A5 changed statements academic-publication-policy.controller.ts: [[65,2],[64,1]] uncovered=[]
    A5 changed statements dto/academic-publication-policy-response.dto.ts: [[28,1],[30,1]] uncovered=[]

No changed backend statement is uncovered. Base-vs-head whole-module statement percentages were NOT measured: this job explicitly restricts tests to single files and prohibits folder/whole suites. The orchestrator must perform that comparison and canonical coverage; these focused percentages must not be presented as that evidence. CoverageThreshold='{}' is only the standing brief's diagnostic coverage recipe; no checked-in floor/config was edited.

### Inherited catalogue failure proof

The checker reports UNRECOGNIZED_BINDING asset.stock.lot.quarantine_expired -> POST /api/v1/assets/stores/lots/quarantine-expired. A no-write node --input-type=module probe used git show 63fd42fbbc:<path> to load the base commit's typed entries, operation inventory and unmapped baseline, transpiled the literal entries with TypeScript and called checkReleaseCatalogue. It returned:

    BASE 63fd42fbbc: UNRECOGNIZED_BINDING asset.stock.lot.quarantine_expired -> POST /api/v1/assets/stores/lots/quarantine-expired
    BASE 63fd42fbbc: failures=1

The accompanying git diff --exit-code 63fd42fbbc -- scripts/check-release-catalogue.mjs backend/src/release-catalogue/release-catalogue.entries.ts backend/operation-catalogue.json backend/release-catalogue-unmapped.baseline returned:

    PASS inherited catalogue inputs unchanged from base

This does not excuse the new route's integration needs: the check reads the intentionally stale retained inventory, so unmapped_new=0 does not establish admission of /policy/current. G5.5's extra compiled binding is caused by this change and is separately listed as out-of-lane, not inherited.

## catalogue_entries_needed

- GET /api/v1/academic-publication/policy/current (AcademicPublicationPolicyController_current): school capability BP-ASSESSMENT-POLICY-001; NONE/read effect; admitted tenant/school scope; nullable signed-policy response; no template fallback.
- Also resolve the existing uncatalogued row-20 operations: publication template/draft/sign and grading-model list/get/publish/supersede. Their facts differ; neither table can be substituted for the other. Catalogue ids, acceptance mapping and signed profile activation are orchestrator/authority work, not invented here.
- Reconcile G5.5 compiled-route count (+1 before any other batch changes), typed catalogue counts after entries are added, and FR-007 / G3.4 pins under the owning lane. Never increase an unmapped debt baseline.

## regen_needed

- backend/openapi.json and backend/operation-catalogue.json, then packages/shared/src/api/generated/operations.ts and any generated contract/type projections, packages/dart-sdk and packages/dart-sdk/mobile via the canonical pinned generators.
- Replace policy.ts local CurrentPublicationPolicy/PublicationPolicy/PublicationPolicyBody interfaces with generated DTO projections where the canonical generator provides them; replace the hand-written current route descriptor with AcademicPublicationPolicyController_current after it exists.
- docs/security/inventories/portal-release-calls.json and portal-release-calls.md through node scripts/check-portal-release-calls.mjs --write after catalogue assembly. Freshness is explicitly STALE in this session.
- Before refreshing that census, extend its SourceGraph.value resolution with tested generated-path prefix/parameter substitution support or supply an approved statically resolvable generated adapter. The existing checker at scripts/check-portal-release-calls.mjs:191-219 cannot resolve policy.ts's generated-descriptor .replace normalization: the new template/draft/sign sites are honestly reported as GET :dynamic / POST :dynamic, while the new current read is reported with its exact path. This is a scanner limitation to repair, not an allowlist exemption or a claim that inventory regeneration alone makes those calls conformant.
- docs/security/inventories/crypto-inventory.json through node scripts/security-inventories.mjs --write: the client now mints request identities with crypto.randomUUID. Its --check explicitly reports stale. No inventory was regenerated in this job.

## Proposed invariant clause (id to be assigned by orchestrator)

A policy-authoring screen MUST distinguish the school's effective-dated grading calculation model from its signed review/publication rules. The screen MUST load signed publication state from the same tenant/school-scoped store used by grade drafting, MUST NOT infer signature from template/draft/local state, and MUST require deliberate confirmation before signing the server-returned draft id. 5xx, 408, lost or malformed mutation receipts MUST remain indeterminate, retaining authored values and request identities without automatic replay or an invented success. Enforced by: PublicationPolicySection.test.tsx; academic-publication-policy-current.spec.ts; academic-publication-policy.controller.spec.ts; receipt-census.json plus g52-receipt-census.test.ts.

## unrun / follow_ups

- Browser journey (explicitly prohibited here): pnpm --filter @brightpath/portal exec playwright test e2e/list-a-learners.spec.ts --workers=2. That existing suite imports list-a-assessment.ts; add/drive the new publication section's real confirmed signature journey after the owning lane supplies an isolated stack and admitted operations. No process was started on port 8080.
- No Docker, live provider, migration apply or deployment. No whole backend suite or CI-wide mirror. Full canonical verification belongs to the orchestrator.
- Base/head module coverage with one identical selector including academic-publication/**/*.spec.ts and *.repo-contract.test.ts remains unrun under the single-file limit; run it in isolated base/head environments, then canonical-backend-verification.mjs for the assembled batch. No module/base percentage is asserted here.
- The standing folder-wide release-catalogue and jest.repo-contract checks and supabase preflight_g3_4_*.test.mjs battery were not run under the job's single-file/no-whole-suite instruction; run them after catalogue/contract regeneration. Relevant single-file response-projection, duty census and G5.5 checks were run above.
- Publication draft/sign reconciliation after a lost response remains deliberately manual because this lane adds no intent lookup or unsigned-draft read. The UI blocks repeats and gives the available references. Approving a durable recovery endpoint is separate scope.
- No new DB write/migration was introduced, so a new-write PGlite replay is not applicable. Existing draft/sign regression tests exercised their in-memory transactional/audit contracts, not PostgreSQL persistence.

## LESSONS

- pnpm's test shorthand consumed --maxWorkers as a pnpm option | use pnpm ... run test | brief command at prompt.md:95 lacks explicit run for this installation | explicit run forwards the cap to Vitest | ERROR Unknown option followed by the actual Vitest command echo with --maxWorkers=3.
- MUI closes dialogs after an exit transition | await dialog absence before querying underlying controls | initial test helper assumed synchronous unmount | all cancellation/refusal/indeterminate assertions now await the dialog boundary | initial timing failures, then targeted receipt tests pass; the sign-path mutation still fails on the exact wrong wire id.
- Census did not see draftIntentId as its lowercase intentId token | name the owned draft identity intentId | receipt-census-scan.ts:14-15 deliberately uses a closed lexical scanner | unchanged census test detects the missing identity | initial census failed, failure-only rerun passed; both save units are registered, no scanner/debt change.
- Runtime TMPDIR differed from the supplied environment snapshot | move this job's two coverage outputs to /Users/milton/.hermes/cache/scratch and export TMPDIR there | snapshot assumption, not a repo defect | inspect actual environment before consuming outputs | A5 scratch: /var/folders/s6/3_bslrcn07bbyv1133s8kfkw0000gn/T/ then A5 corrected scratch: /Users/milton/.hermes/cache/scratch/; coverage parser outputs above.
- Parallel workers may evict the execute_code kernel | import hermes_tools in each independent execution block | tool explicitly reports state_lost | do not depend on cross-call Python names | NameError was followed by successful imported reads; no repo change.

## Delivery disposition

verdict: DONE for the bounded in-lane build, with the explicit catalogue/regen/census/browser/whole-module follow-ups above. This is NOT a passing assembled release gate. The final commit and exact changed-file list are supplied by the worker's final git output/report; no lifecycle state or owner approval is edited here.
