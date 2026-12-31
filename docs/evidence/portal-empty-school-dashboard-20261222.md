# Portal first-school dashboard candidate — G21 / G22

OUT-OF-LANE: apps/portal/src/routes/admin.routes.tsx still imports pages/admin/AdminDashboard.tsx, not the allowed pages/AdminDashboard.tsx; the route owner must bind the candidate. Shared generated contracts, release admission and the named-approver binding remain integration-owner work.

Verdict: PARTIAL. The in-lane development/test candidate and focused checks are implemented; this is not a served practice-runtime journey, release admission, code convergence or deployment proof. Base: a8ab815ae7a6b6dc0c274578aa8a787c3f54ba83. No database write or migration is added.

## Inputs and existing patterns

Read the predecessor trace's P15/G21 and P16/G22 rows and gap/build registers before implementation. Its old prices and no-trial direction are superseded by this job's supplied orders; this dashboard implements no commercial calculation or entitlement transition.

- BLUEPRINT.md:879-918: server-owned provisioning and first application access; no client entitlement activation.
- docs/architecture/specs/UX_SPEC.md:66-98: unknown/loading/empty/refused/committed must stay distinct.
- apps/portal/src/routes/release-profile-routes.ts:102-128: explicit development/test builds only; unknown/production builds remain release-restricted.
- apps/portal/src/routes/admin.routes.tsx:33,148: actual existing admin dashboard binding. The brief's pages/AdminDashboard.tsx did not exist; the existing implementation is pages/admin/AdminDashboard.tsx and is outside this lane. It was read, not edited.
- apps/portal/src/lib/api/backend-api-client.ts:78-107,143-166: existing shared cookie transport, not provider access.
- backend/src/analytics/analytics-dashboard-stats.helper.ts:42-74: scoped server counts; pending invitations are not accepted staff members.
- backend/src/onboarding/onboarding-state-page.helper.ts:6-23: persisted caller progress, not the organization read that synthesizes completion from tenant presence.
- backend/src/onboarding/dto/list-response.dto.ts:56-88 and backend/src/organization/dto/update-onboarding-state.dto.ts:39-50: completed_steps is a string-identifier array. Legacy browser numeric indices are not silently repaired.

No new invariant or product authority is introduced. Existing UX state, scope and BFF requirements are implemented in the candidate. No spec, receipt, route table, enabled-screen list, generated file, baseline or release catalogue is edited.

## Built by numbered deliverable

1. Development/test /dashboard mounts the candidate for the capability-selected admin destination instead of redirecting into the legacy administrator dashboard. Platform operators keep their separate redirect and make no school reads. A missing destination has a terminal access explanation, not a permanent “redirecting” claim. Four cards use validated server counts only. A confirmed empty count becomes an explicit empty sentence plus the next authorized destination; missing, malformed, failed and refused counts never become zero. There is no demo activity, attendance percentage, revenue estimate or seed-based readiness claim.

2. Optional checklist: school details, academic structure, first staff invitation, first learners, and naming approvers where needed. The candidate uses the generated OnboardingController_getOnboardingState operation through the existing shared BFF client. It reads persisted tenant/person-matching completion identifiers. It labels them “Saved progress: recorded complete” and explicitly says they do not prove policy publication, delivery/acceptance or enrolment. Missing progress is not manufactured from tenant presence, skipped work or completed_at. A truncated page with no matching state is an error, not an empty school. Each existing destination stays capability/build-filtered and usable independently of failed statistics or progress reads. The practice OwnerOnboarding entry mounts this optional checklist; the release branch retains the original implementation and existing route refusal.

3. Applied A1/A2: the school names approvers, no founder/admin/operator automatic authority, no invented policy values. A small readApproval port models a requirement and named approver/subject. Missing or self approval displays the invite-and-name prompt at the dependent checklist row; unrelated actions remain usable. The default binding refuses with a visible “not available yet”; there is no approval, publication or grant mutation in this UI. Tests cover missing, actor/subject equality and a different person. This presentation is not server separation-of-duty enforcement; the shared grants builder owns that authoritative boundary.

4. MUI only. Per-read text loading, explicit empty/data/error/refusal states, native links/buttons, headings, ordered checklist, retry and refresh. A read has a 15-second UI deadline (transport recovery bound, not school policy); a late reply after timeout or tenant/principal transition cannot replace the current result. No durable dashboard cache, local completion flags, dismiss flags or queued writes. Axe and keyboard tests exercise loading, empty, populated, error, refusal and missing-approver states.

5. Routes, screens and shared generation are left to their owners. Development/test wiring is contained in the allowed page files; the released /admin/dashboard import is unchanged. See handoff below.

## Files

- apps/portal/src/pages/Dashboard.tsx — development/test landing and terminal missing-destination explanation.
- apps/portal/src/pages/AdminDashboard.tsx — candidate access/scope/build boundary.
- apps/portal/src/pages/OwnerOnboarding.tsx — development/test optional-checklist entry, unchanged legacy release branch.
- apps/portal/src/components/dashboard/first-run/FirstRunDashboard.tsx — cards, checklist and approval prompt.
- apps/portal/src/components/dashboard/first-run/FirstRunStates.tsx — accessible read outcomes and guarded links.
- apps/portal/src/components/dashboard/first-run/first-run-actions.ts — fixed existing destinations, no server-supplied URLs.
- apps/portal/src/components/dashboard/first-run/first-run-port.ts — generated reads, runtime decoding, refusing approver port.
- apps/portal/src/components/dashboard/first-run/use-first-run-read.ts — independent bounded reads with scope/late-reply isolation.
- apps/portal/src/tests/pages/first-run/FirstRunDashboard.test.tsx — states, axe, keyboard, retry, timeout and interleavings.
- apps/portal/src/tests/pages/first-run/first-run-port.test.ts — exact wire transport, decoding and refusal tests.
- apps/portal/src/tests/pages/first-run/first-run-landing.test.tsx — page reachability, scope, capability, operator and release containment.

## Verification commands and observed output

All tests run after `CI=true timeout 300 pnpm install --frozen-lockfile --prefer-offline` returned `Already up to date`. Heavy commands followed the memory guard and used nice priority. No suite-wide backend run, whole-project typecheck, Docker or hosted-provider operation was performed.

Restored final focused test command (repo root):

    FIRST_RUN_PROOF=restored nice -n 10 pnpm --filter @brightpath/portal exec vitest run src/tests/pages/first-run --no-coverage --maxWorkers=3 --reporter=verbose

Observed summary:

    Test Files  3 passed (3)
         Tests  24 passed (24)
      Duration  8.37s (transform 1.30s, setup 1.12s, import 5.37s, tests 5.18s, environment 3.25s)

Last case line for each file, verbatim from that command:

    ✓ src/tests/pages/first-run/first-run-port.test.ts > first-run generated operation boundary > distinguishes exact release/authority refusals from ordinary failures, never prints response payloads 5ms
    ✓ src/tests/pages/first-run/first-run-landing.test.tsx > practice first-school landing without release admission > respects capability refusal without sending a read 4ms
    ✓ src/tests/pages/first-run/FirstRunDashboard.test.tsx > first-school honest states, axe and keyboard > drops old tenant and principal replies during a scope transition without caching private values 23ms

Axe runs use the repository's configured helper with no additional disabled rules. Keyboard assertions tab to the first native control in each state and activate it with Enter; loading-state navigation reaches /admin/school-settings. This is automated jsdom evidence, not manual device/screen-reader or served-browser evidence.

Focused semantic check:

    nice -n 10 node /Users/milton/.hermes/cache/scratch/portal-empty-school-typecheck.cjs /Users/milton/Projects/BrightPath-runtime/work/w-bld-portal-empty-school-dashboard-1222
    PASS: focused TypeScript semantic check (11 changed portal files; dependency files not independently checked)

The scratch driver loads the actual portal compiler options, creates a real TypeScript program for changed files plus ambient declarations, and collects options/syntactic/semantic diagnostics for those changed files. It does not claim imported dependency files or the whole portal were independently typechecked.

Lint from apps/portal:

    nice -n 10 pnpm exec eslint src/pages/Dashboard.tsx src/pages/AdminDashboard.tsx src/pages/OwnerOnboarding.tsx src/components/dashboard/first-run src/tests/pages/first-run --no-warn-ignored --max-warnings=0
    PASS: ESLint changed portal files (zero warnings)

Initial lint was red: `ESLint found too many warnings (maximum: 0).` Cause was exporting runtime action constants from the component module. The constants were extracted into first-run-actions.ts; the identical lint command then passed. No suppression or rule change.

Required registration checks:

    node scripts/check-backend-jest-mount-scope.mjs && node --test scripts/script-tests-registered.test.mjs
    PASS: 7071 backend jest specs read only inside backend/ (INV-VERIFY-097)
    ℹ pass 15
    ℹ fail 0
    ℹ duration_ms 281.464833

## Break-and-restore proofs

The new tests exercise rendered behavior and the real shared transport with a transport stub, not a second implementation of the dashboard.

First expected-red command:

    FIRST_RUN_MUTATION_PROOF=guards-removed nice -n 10 pnpm --filter @brightpath/portal exec vitest run src/tests/pages/first-run --no-coverage --maxWorkers=3 --reporter=verbose

Temporarily changed: zero-to-empty comparison; saved-completion presentation; missing/self approver prompt; destination filter; late-reply filter; count validation; tenant/person matching; candidate release/scope/capability gates; practice landing redirect; terminal fallback text; practice setup wrapper. Observed:

    Test Files  3 failed (3)
         Tests  15 failed | 9 passed (24)

Direct binding failures included malformed counts, cross-scope progress, empty cards, recorded progress, missing/self approval prompt, release containment, missing scope, capability refusal, landing, terminal fallback and practice setup. Grouped mutations can mask each other. Therefore the zero/presentation/page mutations were restored before separately checking late replies and destination filtering.

Second expected-red command, only late-reply and destination filters still removed:

    FIRST_RUN_MUTATION_PROOF=late-replies-and-destinations DEBUG_PRINT_LIMIT=200 nice -n 10 pnpm --filter @brightpath/portal exec vitest run src/tests/pages/first-run/FirstRunDashboard.test.tsx -t 'bounds an unresolved|drops old tenant|hides unavailable' --no-coverage --maxWorkers=3 --reporter=verbose

Observed:

    Test Files  1 failed (1)
         Tests  3 failed | 8 skipped (11)

The three selected tests failed for exposed invitation links, late timeout success rendering empty metrics, and an old tenant reply displacing the current read. “8 skipped” is this command's name-selector deselection, not source-level skips. All temporary mutations were restored. The final full focused run above passed all 24 with no deselection.

## Handoff / machine-readable task report

```json
{
  "verdict": "PARTIAL",
  "commits": [],
  "built": [
    { "point": 1, "tests": ["first-run-landing.test.tsx", "first-run-port.test.ts", "FirstRunDashboard.test.tsx"] },
    { "point": 2, "tests": ["first-run-port.test.ts", "FirstRunDashboard.test.tsx", "first-run-landing.test.tsx"] },
    { "point": 3, "tests": ["FirstRunDashboard.test.tsx", "first-run-port.test.ts"] },
    { "point": 4, "tests": ["FirstRunDashboard.test.tsx"] },
    { "point": 5, "tests": ["first-run-landing.test.tsx"] }
  ],
  "not_built": [
    { "point": 1, "why": "Direct /admin/dashboard still binds the existing out-of-lane pages/admin/AdminDashboard.tsx. No served new-school practice journey or release proof was run." },
    { "point": 2, "why": "The available generated onboarding read is saved wizard progress, not an authoritative per-step readiness projection. Legacy numeric progress is refused visibly rather than migrated. The integration owner must bind actual business-state evidence and destination operation availability." },
    { "point": 3, "why": "The school-named, family-scoped approver read/issuer and policy publication lifecycle belong to the shared grants builder. Default readApproval refuses; no server approval enforcement is implemented in this frontend lane." },
    { "point": 4, "why": "No manual low-end-device, screen-reader, adverse-network or served Playwright acceptance evidence." },
    { "point": 5, "why": "Route binding, generated DTO projection and release-enabled screens/catalogue are intentionally untouched owner lanes." }
  ],
  "ports": [
    {
      "name": "FirstRunPort",
      "file": "apps/portal/src/components/dashboard/first-run/first-run-port.ts",
      "contract": "readStats(scope, signal); readProgress(scope, signal); readApproval(scope, signal). Scope contains tenantId, schoolId, personId. Existing reads send no caller-selected API scope; progress rows are also matched locally. Tests supply fakes; real stats/progress use generated paths and the shared BFF client. readApproval defaults to FirstRunUnavailable."
    }
  ],
  "catalogue_entries_needed": [
    "Owner review of the exact stats/progress read operations: AnalyticsController_getDashboardStats and OnboardingController_getOnboardingState. Both legacy reads are refused in the present release profile; prefer an admitted equivalent readiness/report projection if available rather than automatically widening them.",
    "The grants builder's exact school-named, family-scoped approver/readiness operation and generated DTO; no invented operation id is assigned here."
  ],
  "module_registration_needed": [],
  "migrations": [],
  "follow_ups": [
    "Route owner: bind /admin/dashboard to pages/AdminDashboard.tsx (or move the candidate into the canonical page under an authorized lane); retain operator/scope/capability containment.",
    "Shared-client owner: canonically regenerate precise response DTO projections and wire the family-scoped approver/readiness port. No hand-edited generated output.",
    "Screen/profile owner: review /onboarding/school-admin and candidate dashboard/read operations; existing enabled-screen membership is not operation admission. Never open this via the boot baseline.",
    "Grants owner: wire the exact family-specific invite/appoint destination; generic /admin/role-grants is only a reviewed existing presentation destination, not proof a family grant can be issued.",
    "Integration verifier: perform real new-school class/calendar/staff/learner/attendance journey and persisted readback with two-school isolation. Saved checklist flags are not that proof."
  ]
}
```

The commits field is intentionally empty in this pre-commit evidence file; the final handoff identifies the resulting commit. Trial banners, tariff calculations and subscription mutations are neighbouring billing work, not silently fabricated here.

## LESSONS

- Missing brief path | created the allowed candidate page and wired the allowed practice entry; left the actual admin route untouched | apps/portal/src/routes/admin.routes.tsx:33 is the real binding | page reachability plus production refusal tests | practice entry passes; removing its redirect exception failed the new landing test.
- Progress schema mismatch | decode only canonical known string identifiers; show error for numeric/unknown legacy values | apps/portal/src/hooks/useOnboardingState.ts:206 stores numeric indices while backend DTO declares string identifiers | malformed/legacy progress decoder fixtures | final port tests pass; no old data is migrated or coerced.
- Component runtime-constant export | extracted fixed actions to first-run-actions.ts | FirstRunStates.tsx initially mixed constant and component exports | package ESLint zero-warning check | warning run red, identical corrected command green.
- Grouped mutation masking | restored unrelated presentation mutations, reran the three interleaving/destination tests separately | proof grouping, not a production exception | selected behavioral mutation run | three expected failures followed by the restored 24-test pass.
- Scratch environment mismatch | moved the temporary typecheck driver to the declared Hermes scratch path and removed only the just-created temporary file; subsequent terminal TMPDIR explicitly names the declared scratch | tool-side inherited TMPDIR differed from the runtime description | use the explicit declared scratch path for helper artifacts | focused semantic check executed from /Users/milton/.hermes/cache/scratch and passed.
## Round 2: clauses, numbered criteria and failing-then-passing proof

This section supersedes the round 1 statement that no spec is edited and its wording for refusals.
FR-014 and FR-015 were added to features/feature-41-ux-journeys.md for behaviour no clause covered.
Red and green lines for every id are in portal-empty-school-dashboard-r2-report.json.

Verdict: PARTIAL. AC5, school dimension of saved progress: onboarding_state has no school column and GET /onboarding/state filters by user_id only (backend/src/onboarding/onboarding-state-page.helper.ts:13), so another school of the same tenant reads the same saved steps. Needs a server data-model decision; not built.

| Id | Brief AC | Behaviour | Owning clause | Test |
| --- | --- | --- | --- | --- |
| B01 | AC3 | Practice /dashboard mounts the first-run page for the admin destination | BLUEPRINT.md:879-918 (first application access); FR-009 (feature-41) | first-run-landing.test.tsx :: mounts the candidate from the existing dashboard entry instead of returning to the legacy admin page |
| B02 | AC4 | A platform operator gets no school page and no school read | FR-009 (feature-41) | first-run-landing.test.tsx :: never calls school reads for a platform operator |
| B03 | AC4 | A release build does not mount the candidate from /dashboard | FR-010 (feature-41) | first-run-landing.test.tsx :: does not widen release admission or replace the released admin route |
| B04 | AC3 | No dashboard destination is a terminal explanation | FR-006 (feature-41) | first-run-landing.test.tsx :: gives an explicit terminal answer when no dashboard destination exists |
| B05 | AC3 | Practice setup page shows the optional checklist | FR-015 (feature-41) | first-run-landing.test.tsx :: uses the optional checklist on the practice setup page instead of claiming the school is ready |
| B06 | AC4 | A release build keeps the existing setup wizard | FR-010 (feature-41) | first-run-landing.test.tsx :: keeps the existing setup wizard in a release build |
| B07 | AC4 | Release runtime refusal of the candidate page | FR-010 (feature-41) | first-run-landing.test.tsx :: does not widen release admission or replace the released admin route |
| B08 | AC4 | No tenant: refused | FR-009 (feature-41) | first-run-landing.test.tsx :: refuses a missing tenant without sending a read |
| B09 | AC4 | No school: refused | FR-009 (feature-41) | first-run-landing.test.tsx :: refuses missing scope without sending a read |
| B10 | AC4 | No person: refused | FR-009 (feature-41) | first-run-landing.test.tsx :: refuses a missing person without sending a read |
| B11 | AC3 | school_id is used when organization_id is absent | FR-009 (feature-41) | first-run-landing.test.tsx :: takes the school from school_id when the profile has no organization_id |
| B12 | AC4 | Not authorised for the admin dashboard: refused | FR-009 (feature-41) | first-run-landing.test.tsx :: respects capability refusal without sending a read |
| B13 | AC3 | Nothing is decided or read while access is being checked | docs/architecture/specs/UX_SPEC.md section 3 (Initial/unknown) | first-run-landing.test.tsx :: waits for loading before deciding access or reading anything |
| B14 | AC4 | Destinations are limited to the caller's access | FR-009 (feature-41) | first-run-landing.test.tsx :: offers only the destinations the caller may open, and says why for the rest |
| B15 | AC4 | A denied destination is text, never a link | FR-009 (feature-41) | FirstRunDashboard.test.tsx :: hides unavailable destinations while keeping authorized steps actionable |
| B16 | AC3 | A confirmed zero is a named empty sentence | FR-005 (feature-41); docs/architecture/specs/UX_SPEC.md section 3 (Empty) | first-run-criteria.test.tsx :: names the empty cause for staff and pending invitations instead of showing zero |
| B17 | AC3 | A confirmed count is shown | FR-005 (feature-41) | FirstRunDashboard.test.tsx :: data: accessible, truthful and keyboard-operable without blocking other work |
| B18 | AC3 | Each card offers its own next action | docs/architecture/specs/UX_SPEC.md section 3 (Empty: next authorized action) | first-run-criteria.test.tsx :: gives every card and checklist step its own next destination |
| B19 | AC3 | Each step offers its own next action | docs/architecture/specs/UX_SPEC.md section 3 (Empty: next authorized action) | first-run-criteria.test.tsx :: gives every card and checklist step its own next destination |
| B20 | AC3 | A load failure reads as a failure, not empty | FR-005 (feature-41) | first-run-criteria.test.tsx :: shows a server failure as a load failure, never as empty or unavailable |
| B21 | AC3 | A failed or refused read offers recovery | FR-005 (feature-41) | FirstRunDashboard.test.tsx :: error: accessible, truthful and keyboard-operable without blocking other work |
| B22 | AC3 | One failed read does not disturb the others | FR-015 (feature-41) | FirstRunDashboard.test.tsx :: keeps checklist and actions usable when the statistics read fails, and retries only that read |
| B23 | AC4 | RELEASE.AUTHORITY.UNAVAILABLE reads as not available yet | FR-006 (feature-41) | first-run-criteria.test.tsx :: says not available yet when the server answers RELEASE.AUTHORITY.UNAVAILABLE |
| B24 | AC4 | RELEASE.OPERATION.DISABLED reads as not available yet | FR-006 (feature-41) | first-run-criteria.test.tsx :: says not available yet when the server answers RELEASE.OPERATION.DISABLED |
| B25 | AC4 | RELEASE_AUTHORITY_UNAVAILABLE reads as not available yet | FR-006 (feature-41) | first-run-criteria.test.tsx :: says not available yet when the server answers RELEASE_AUTHORITY_UNAVAILABLE |
| B26 | AC4 | An unavailable read says so (includes the unconfigured approver read) | FR-006 (feature-41) | FirstRunDashboard.test.tsx :: refused: accessible, truthful and keyboard-operable without blocking other work |
| B27 | AC4 | 403 OPERATION.NOT_PERMITTED is an access refusal | FR-006 (feature-41); FR-015 (feature-41) | first-run-criteria.test.tsx :: reads a 403 OPERATION.NOT_PERMITTED as an access refusal of an operation that exists |
| B28 | AC4 | 403 ACCESS.AUTHORITY.DENIED is an access refusal | FR-006 (feature-41); FR-015 (feature-41) | first-run-criteria.test.tsx :: reads a 403 ACCESS.AUTHORITY.DENIED as an access refusal of an operation that exists |
| B29 | AC4 | AUTHORIZATION_DENIED is an access refusal | FR-006 (feature-41); FR-015 (feature-41) | first-run-criteria.test.tsx :: reads a 403 AUTHORIZATION_DENIED as an access refusal of an operation that exists |
| B30 | AC4 | 403 FORBIDDEN is an access refusal | FR-006 (feature-41); FR-015 (feature-41) | first-run-criteria.test.tsx :: reads a 403 FORBIDDEN as an access refusal of an operation that exists |
| B31 | AC4 | Access refusal is distinct from unavailable and from failure | FR-006 (feature-41); FR-015 (feature-41) | first-run-criteria.test.tsx :: reads a 403 OPERATION.NOT_PERMITTED as an access refusal of an operation that exists |
| B32 | AC3 | Refresh re-reads school records | docs/architecture/specs/UX_SPEC.md section 3 (Authorized data: freshness) | first-run-criteria.test.tsx :: refreshes school records and saved progress from the server on request |
| B33 | AC3 | Refresh re-reads saved progress | docs/architecture/specs/UX_SPEC.md section 3 (Authorized data: freshness) | first-run-criteria.test.tsx :: refreshes school records and saved progress from the server on request |
| B34 | AC3 | Unread progress is labelled unverified | FR-015 (feature-41) | first-run-criteria.test.tsx :: labels every step unverified while saved progress has not been read |
| B35 | AC3 | Saved progress is labelled as saved, not proven | FR-015 (feature-41) | FirstRunDashboard.test.tsx :: data: accessible, truthful and keyboard-operable without blocking other work |
| B36 | AC3 | Only known saved step identifiers count | FR-015 (feature-41) | first-run-port.test.ts :: uses persisted step identifiers, never tenant presence, completed_at or skipped work |
| B37 | AC5 | Another persona's row is not borrowed | FR-015 (feature-41) | first-run-port.test.ts :: does not borrow another persona’s saved steps |
| B38 | AC5 | Another tenant's row is not borrowed | FR-015 (feature-41) | first-run-port.test.ts :: does not borrow another tenant or person’s progress or mistake a truncated page for empty |
| B39 | AC5 | Another person's row is not borrowed | FR-015 (feature-41) | first-run-port.test.ts :: does not borrow another tenant or person’s progress or mistake a truncated page for empty |
| B40 | AC3 | A truncated page is an error, not empty | FR-005 (feature-41) | first-run-port.test.ts :: does not borrow another tenant or person’s progress or mistake a truncated page for empty |
| B41 | AC3 | Malformed counts are never shown as figures | FR-005 (feature-41) | first-run-port.test.ts :: accepts server-confirmed zero but rejects omitted, negative, fractional or fabricated counts |
| B42 | AC3 | No step, failed read or missing approver blocks another action | FR-015 (feature-41) | FirstRunDashboard.test.tsx :: loading: accessible, truthful and keyboard-operable without blocking other work |
| B43 | AC4 | No approver named: invite-and-name prompt | FR-015 (feature-41) | FirstRunDashboard.test.tsx :: approval-needed: accessible, truthful and keyboard-operable without blocking other work |
| B44 | AC4 | The subject is never their own approver | FR-015 (feature-41) | FirstRunDashboard.test.tsx :: never permits self-approval, including actor or subject equality; another person does not approve from this checklist |
| B45 | AC4 | The actor is never their own approver | FR-015 (feature-41) | FirstRunDashboard.test.tsx :: never permits self-approval, including actor or subject equality; another person does not approve from this checklist |
| B46 | AC3 | The checklist approves nothing | FR-015 (feature-41) | FirstRunDashboard.test.tsx :: never permits self-approval, including actor or subject equality; another person does not approve from this checklist |
| B47 | AC3 | A step needing no approval says so | FR-015 (feature-41) | first-run-criteria.test.tsx :: says when a step needs no approval and shows no invite prompt |
| B48 | AC4 | Unconfigured approver read refuses | FR-015 (feature-41) | first-run-port.test.ts :: refuses absent approver integration instead of granting the founder authority |
| B49 | AC3 | An unanswered read ends as a failure | FR-014 (feature-41) | FirstRunDashboard.test.tsx :: bounds an unresolved read and ignores its late success after timeout |
| B50 | AC3 | A reply after the bound is not shown | FR-014 (feature-41) | FirstRunDashboard.test.tsx :: bounds an unresolved read and ignores its late success after timeout |
| B51 | AC5 | A reply for the previous scope is not shown | FR-014 (feature-41) | FirstRunDashboard.test.tsx :: drops old tenant and principal replies during a scope transition without caching private values |
| B52 | AC5 | Tenant change hides previous figures at once | FR-014 (feature-41) | first-run-criteria.test.tsx :: hides the previous figures the moment only the tenantId changes |
| B53 | AC5 | School change hides previous figures at once | FR-014 (feature-41) | first-run-criteria.test.tsx :: hides the previous figures the moment only the schoolId changes |
| B54 | AC5 | Person change hides previous figures at once | FR-014 (feature-41) | first-run-criteria.test.tsx :: hides the previous figures the moment only the personId changes |
| B55 | AC3 | A newer attempt hides the previous result | FR-014 (feature-41) | first-run-criteria.test.tsx :: shows the retry as a fresh load, not the previous failure |
| B56 | AC3 | Outstanding reads are aborted on leaving | FR-014 (feature-41) | first-run-criteria.test.tsx :: aborts the outstanding reads when the view goes away |
| B57 | AC5 | The screens write nothing | FR-015 (feature-41) | first-run-criteria.test.tsx :: only ever reads: no write and no caller-chosen school leaves the browser |
| B58 | AC5 | No caller-chosen tenant or school is sent | FR-009 (feature-41) | first-run-criteria.test.tsx :: only ever reads: no write and no caller-chosen school leaves the browser |
| B59 | AC3 | Each state passes axe and keyboard checks | docs/architecture/specs/UX_SPEC.md section 3 (UX-STATE-AC-001) | FirstRunDashboard.test.tsx :: loading: accessible, truthful and keyboard-operable without blocking other work |

### Backend calls

- school record cards: GET /api/v1/analytics/dashboard/stats (AnalyticsController_getDashboardStats). 403 OPERATION.NOT_PERMITTED: access message; release refusal: not available yet
- checklist steps: GET /api/v1/onboarding/state?limit=100 (OnboardingController_getOnboardingState). same classification
- approver requirement: none. No operation says whether a set-up step needs an approval, so "approver requirements: not available yet" is true of that read. Ruled out: RoleGrantsController_list (lists a school's role grants, including finance_approver holders; names no set-up step or requirement), OrganizationInstitutionsController_operationAccess (institution-type gate for one operation), OrganizationInstitutionPolicyController_history (policy versions); the conduct sanction gate takes a named approver in its own request and publishes no requirement read.
- approver naming: RoleGrantsController_list, _candidates, _issue (/api/v1/access/role-grants). Left to /admin/role-grants. No screen calls them unavailable. The link appears only when a requirement is returned, which the default port never does (follow-up).
- checklist steps: OrganizationOnboardingController_getUserOnboardingState. Round 1 chose persisted state instead. Not described as unavailable.
- five destination links: none from these screens; the target pages own their calls. portalRouteInBuild is true for every path in a non-release build, so a hidden link means capability only; the text now says so.
- release build of the candidate page: none. Says first-school setup is not available in this release: it is not admitted there. The page is not routed in release.

### Defects found and repaired

- A role-guard 403 (OPERATION.NOT_PERMITTED, backend/src/auth/roles.guard.ts:56) showed "Could not verify ... Connect and retry".
- Other authority refusals showed "not available yet" for operations that exist.
- A denied destination said "not available yet for your current access".
- RELEASE.AUTHORITY.UNAVAILABLE (the registered dotted code) was not classified as a release refusal.
- Two landing assertions could not fail (read checked before the deferred read ran).

### Only the owner or counsel can decide (listed, not written)

- Which set-up is the minimum for a school to count as working (trace gap G22).
- Which set-up steps need an approval: a school-published policy (standing answer A1).
